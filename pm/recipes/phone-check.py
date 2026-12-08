"""Run site/ in Chromium with a fake camera at phone sizes, then check the live page.

Pictures go to shots/ in the checkout root. Every problem prints one line and the
run carries on; the exit status is non-zero if there was any problem.
"""

import sys
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
SITE = ROOT / "site"
SHOTS = ROOT / "shots"
LIVE_URL = "https://schlaus.github.io/fuible/"
SIZES = [(360, 640), (360, 740), (390, 844)]
LIVE_SIZE = (390, 844)
WAIT_MS = 15_000
BROWSER_ARGS = [
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
    "--disable-gpu",
]

# Remembers the page's timers so the longest name is not overwritten.
RECORD_INTERVALS = """
window.__intervals = [];
const original = window.setInterval.bind(window);
window.setInterval = (...args) => {
  const id = original(...args);
  window.__intervals.push(id);
  return id;
};
"""

# Longest name, widest RGB values, longest not-sure hint and the flashlight offer,
# all at once.
SET_LONGEST_TEXTS = """
async () => {
  const { PALETTE } = await import('./js/palette.js');
  const { CONFIG } = await import('./js/config.js');
  const { writeLettering } = await import('./js/lettering.js');
  const longestOf = (texts) => texts.reduce((a, b) => (b.length > a.length ? b : a));
  window.__intervals.forEach((id) => clearInterval(id));
  writeLettering(document.querySelector('#reading'), "It's " + longestOf(PALETTE[3].map((entry) => entry.name)));
  document.querySelector('#rgb').textContent = "RGB 255, 255, 255";
  const hint = document.querySelector('#hint');
  hint.textContent = longestOf(Object.values(CONFIG.hint.texts));
  hint.hidden = false;
  document.querySelector('#offer').hidden = false;
  document.querySelector('#calibrate').hidden = false;
  return window.__intervals.length;
}
"""

# The flashlight off/on comparison running: the waiting name, the measuring text in
# the hint line, no offers (buttons may be disabled; their size still counts).
SET_MEASURING = """
async () => {
  const { CONFIG } = await import('./js/config.js');
  const { writeLettering } = await import('./js/lettering.js');
  writeLettering(document.querySelector('#reading'), "It's \\u2026");
  document.querySelector('#rgb').textContent = "";
  const hint = document.querySelector('#hint');
  hint.textContent = CONFIG.flashlight.measuringText;
  hint.hidden = false;
  for (const id of ['offer', 'calibrate', 'use-reference', 'cancel-calibration', 'calibrated', 'clear-calibration']) {
    document.querySelector('#' + id).hidden = true;
  }
  for (const id of ['torch', 'flip']) document.querySelector('#' + id).disabled = true;
}
"""

# Undo the disabled buttons of the measuring state, and put the longest name back.
END_MEASURING = """
async () => {
  const { PALETTE } = await import('./js/palette.js');
  const { writeLettering } = await import('./js/lettering.js');
  const longestOf = (texts) => texts.reduce((a, b) => (b.length > a.length ? b : a));
  writeLettering(document.querySelector('#reading'), "It's " + longestOf(PALETTE[3].map((entry) => entry.name)));
  document.querySelector('#rgb').textContent = "RGB 255, 255, 255";
  for (const id of ['torch', 'flip']) document.querySelector('#' + id).disabled = false;
}
"""

# The calibration steps with their longest text (step or refusal) in the hint line.
SET_CALIBRATING = """
async () => {
  const { CONFIG } = await import('./js/config.js');
  const page = CONFIG.calibrationPage;
  const longestOf = (texts) => texts.reduce((a, b) => (b.length > a.length ? b : a));
  document.querySelector('#hint').textContent = longestOf([page.step, ...Object.values(page.refused)]);
  for (const id of ['offer', 'calibrate']) document.querySelector('#' + id).hidden = true;
  for (const id of ['use-reference', 'cancel-calibration']) document.querySelector('#' + id).hidden = false;
}
"""

# Calibrated, still unsure: the longest hint with "Calibrated" and Clear.
SET_CALIBRATED = """
async () => {
  const { CONFIG } = await import('./js/config.js');
  const longestOf = (texts) => texts.reduce((a, b) => (b.length > a.length ? b : a));
  document.querySelector('#hint').textContent = longestOf(Object.values(CONFIG.hint.texts));
  for (const id of ['use-reference', 'cancel-calibration']) document.querySelector('#' + id).hidden = true;
  for (const id of ['calibrated', 'clear-calibration']) document.querySelector('#' + id).hidden = false;
}
"""

FIT_SELECTORS = ["#logo", "#reading", "#rgb", "#torch", "#flip", "#fewer", "#more",
                 "#about-open", "#github"]

# The About popover: whether it is open, and its box and its close button's.
ABOUT_STATE = """
() => {
  const about = document.querySelector('#about');
  const box = (el) => {
    const r = el.getBoundingClientRect();
    return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
  };
  return { open: about.matches(':popover-open'),
           display: getComputedStyle(about).display,
           about: box(about), close: box(document.querySelector('#about-close')) };
}
"""

# The logo once it has finished loading: a broken image has natural width 0.
LOGO_COMPLETE = "() => document.querySelector('#logo').complete"
LOGO_STATE = """
() => {
  const img = document.querySelector('#logo');
  const r = img.getBoundingClientRect();
  return { naturalWidth: img.naturalWidth, width: r.width, height: r.height,
           bottom: r.bottom,
           viewTop: document.querySelector('#view').getBoundingClientRect().top,
           boxTop: document.querySelector('#box').getBoundingClientRect().top,
           rootFontSize: parseFloat(getComputedStyle(document.documentElement).fontSize) };
}
"""
LOGO_MIN_HEIGHT_REM = 5
LOGO_MAX_OVERLAP_REM = 1.5
LOGO_RATIO = 1344 / 855
# Only shown in the longest state: hidden elements have no size.
LONGEST_SELECTORS = FIT_SELECTORS + ["#hint", "#offer", "#calibrate"]
MEASURING_SELECTORS = FIT_SELECTORS + ["#hint"]
CALIBRATING_SELECTORS = FIT_SELECTORS + ["#hint", "#use-reference", "#cancel-calibration"]
CALIBRATED_SELECTORS = FIT_SELECTORS + ["#hint", "#calibrated", "#clear-calibration"]

MEASURE = """
(selectors) => ({
  scrollWidth: document.documentElement.scrollWidth,
  scrollHeight: document.documentElement.scrollHeight,
  boxes: selectors.map((selector) => {
    const r = document.querySelector(selector).getBoundingClientRect();
    return { selector, left: r.left, top: r.top, right: r.right, bottom: r.bottom };
  }),
})
"""

problems = []


def problem(where, text):
    lines = str(text).strip().splitlines()
    line = f"FAIL {where}: {lines[0][:300] if lines else 'unknown error'}"
    problems.append(line)
    print(line, flush=True)


def attempt(where, step, action):
    """Run one step; record a failure instead of stopping."""
    try:
        action()
    except Exception as error:
        problem(where, f"{step}: {error}")


class QuietHandler(SimpleHTTPRequestHandler):
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".html": "text/html",
        ".css": "text/css",
        ".js": "text/javascript",
        ".svg": "image/svg+xml",
    }

    def log_message(self, format, *args):
        pass


def new_page(browser, where, width, height):
    context = browser.new_context(
        viewport={"width": width, "height": height},
        device_scale_factor=2,
        is_mobile=True,
        has_touch=True,
        permissions=["camera"],
    )
    context.set_default_timeout(WAIT_MS)
    page = context.new_page()

    def on_response(response):
        if response.status >= 400 and not urlsplit(response.url).path.endswith("/favicon.ico"):
            problem(where, f"HTTP {response.status} for {response.url}")

    page.on("pageerror", lambda error: problem(where, f"page error: {error}"))
    page.on("response", on_response)
    return context, page


def wait_for(page, where, step, expression):
    attempt(where, step, lambda: page.wait_for_function(expression, timeout=WAIT_MS))


def wait_for_video(page, where):
    wait_for(page, where, "waiting for video",
             "() => document.querySelector('#video').videoWidth > 0")


def save(page, where, name, full_page=False):
    attempt(where, f"screenshot {name}",
            lambda: page.screenshot(path=str(SHOTS / name), full_page=full_page))


def check_fit(page, where, state, width, height, selectors=FIT_SELECTORS):
    page.evaluate("() => window.scrollTo(0, 0)")
    measured = page.evaluate(MEASURE, selectors)
    if measured["scrollWidth"] > width or measured["scrollHeight"] > height:
        problem(where, f"{state}: document is {measured['scrollWidth']}x{measured['scrollHeight']}, "
                       f"viewport {width}x{height}")
    for box in measured["boxes"]:
        left, top, right, bottom = (box[k] for k in ("left", "top", "right", "bottom"))
        empty = right <= left or bottom <= top
        # Half a pixel of slack for fractional layout.
        outside = left < -0.5 or top < -0.5 or right > width + 0.5 or bottom > height + 0.5
        if empty or outside:
            problem(where, f"{state}: {box['selector']} {'has no size' if empty else 'is outside'}: "
                           f"left {left:.1f} top {top:.1f} right {right:.1f} bottom {bottom:.1f}, "
                           f"viewport {width}x{height}")


def check_logo(page, where):
    """The local page's logo loaded, is at least 5rem tall, keeps its proportions,
    overlaps the top of the view a little and stays clear of the centre box."""
    page.wait_for_function(LOGO_COMPLETE, timeout=WAIT_MS)
    state = page.evaluate(LOGO_STATE)
    if state["naturalWidth"] == 0:
        problem(where, "logo did not load (natural width 0)")
        return
    min_height = LOGO_MIN_HEIGHT_REM * state["rootFontSize"]
    if state["height"] < min_height - 0.5:
        problem(where, f"logo is {state['height']:.1f}px tall, expected at least {min_height:.0f}px")
    if state["height"] > 0 and abs(state["width"] / state["height"] - LOGO_RATIO) > 0.02:
        problem(where, f"logo is {state['width']:.1f}x{state['height']:.1f}, "
                       f"proportions differ from {LOGO_RATIO:.3f}")
    max_overlap = LOGO_MAX_OVERLAP_REM * state["rootFontSize"]
    if state["bottom"] <= state["viewTop"]:
        problem(where, f"logo bottom {state['bottom']:.1f} does not reach below the view top {state['viewTop']:.1f}")
    elif state["bottom"] - state["viewTop"] > max_overlap:
        problem(where, f"logo reaches {state['bottom'] - state['viewTop']:.1f}px into the view, "
                       f"more than {max_overlap:.0f}px")
    if state["bottom"] >= state["boxTop"]:
        problem(where, f"logo bottom {state['bottom']:.1f} touches the centre box (top {state['boxTop']:.1f})")


def check_about_closed(page, where, how):
    state = page.evaluate(ABOUT_STATE)
    if state["open"] or state["display"] != "none" or not page.is_hidden("#about"):
        problem(where, f"About popover is visible {how} (display {state['display']})")


def check_about(page, where, width, height):
    """The About popover: hidden while closed, inside the screen when open, and
    closed by its button, Escape and a tap outside it."""
    check_about_closed(page, where, "before opening")

    def open_about(how):
        page.click("#about-open")
        page.wait_for_function("() => document.querySelector('#about').matches(':popover-open')",
                               timeout=WAIT_MS)
        state = page.evaluate(ABOUT_STATE)
        if not page.is_visible("#about"):
            problem(where, f"About popover is not visible once opened ({how})")
        for name in ("about", "close"):
            r = state[name]
            empty = r["right"] <= r["left"] or r["bottom"] <= r["top"]
            outside = (r["left"] < -0.5 or r["top"] < -0.5
                       or r["right"] > width + 0.5 or r["bottom"] > height + 0.5)
            if empty or outside:
                problem(where, f"About popover {name} {'has no size' if empty else 'is outside'}: "
                               f"left {r['left']:.1f} top {r['top']:.1f} right {r['right']:.1f} "
                               f"bottom {r['bottom']:.1f}, viewport {width}x{height}")

    open_about("first")
    save(page, where, f"about-{width}x{height}.png")
    page.click("#about-close")
    check_about_closed(page, where, "after its Close button")

    open_about("for Escape")
    page.keyboard.press("Escape")
    check_about_closed(page, where, "after Escape")

    open_about("for a tap outside")
    # Top-left corner: body padding, outside the centred popover and every control.
    page.mouse.click(2, 2)
    check_about_closed(page, where, "after a tap outside it")


def check_message_hidden(page, where):
    if not page.is_hidden("#message"):
        problem(where, f"#message is showing: {page.text_content('#message')}")


def check_shade_buttons(page, where):
    page.click("#more")
    page.click("#more")
    if not page.is_disabled("#more"):
        problem(where, "#more is not disabled after two clicks")
    if not page.is_enabled("#fewer"):
        problem(where, "#fewer is not enabled after two clicks on #more")


def set_longest_texts(page, where):
    if page.evaluate(SET_LONGEST_TEXTS) == 0:
        problem(where, "no sampling timer was recorded")


def check_size(browser, url, width, height):
    size = f"{width}x{height}"
    context, page = new_page(browser, size, width, height)
    try:
        page.add_init_script(RECORD_INTERVALS)
        attempt(size, "loading", lambda: page.goto(url))
        wait_for_video(page, size)
        wait_for(page, size, "waiting for a colour name",
                 "() => document.querySelector('#reading').textContent.trim() !== \"It's \\u2026\"")
        wait_for(page, size, "waiting for the box colour",
                 "() => document.querySelector('#box').style.backgroundColor !== ''")
        attempt(size, "message check", lambda: check_message_hidden(page, size))
        attempt(size, "logo check", lambda: check_logo(page, size))
        attempt(size, "home fit", lambda: check_fit(page, size, "home", width, height))
        save(page, size, f"home-{size}.png")
        attempt(size, "about popover", lambda: check_about(page, size, width, height))

        attempt(size, "shade buttons", lambda: check_shade_buttons(page, size))
        attempt(size, "scrolling", lambda: page.evaluate("() => window.scrollTo(0, 0)"))
        save(page, size, f"shades-{size}.png")

        attempt(size, "setting the longest texts", lambda: set_longest_texts(page, size))
        attempt(size, "longest fit",
                lambda: check_fit(page, size, "longest", width, height, LONGEST_SELECTORS))
        save(page, size, f"longest-{size}.png")

        attempt(size, "setting the measuring state", lambda: page.evaluate(SET_MEASURING))
        attempt(size, "measuring fit",
                lambda: check_fit(page, size, "measuring", width, height, MEASURING_SELECTORS))
        save(page, size, f"measuring-{size}.png")
        attempt(size, "ending the measuring state", lambda: page.evaluate(END_MEASURING))

        attempt(size, "setting the calibration steps", lambda: page.evaluate(SET_CALIBRATING))
        attempt(size, "calibrating fit",
                lambda: check_fit(page, size, "calibrating", width, height, CALIBRATING_SELECTORS))
        save(page, size, f"calibrating-{size}.png")

        attempt(size, "setting the calibrated state", lambda: page.evaluate(SET_CALIBRATED))
        attempt(size, "calibrated fit",
                lambda: check_fit(page, size, "calibrated", width, height, CALIBRATED_SELECTORS))
        save(page, size, f"calibrated-{size}.png")
    finally:
        context.close()


# Check mode (?check, site/js/check.js): its controls, which may scroll below the
# first screen but must not be wider than it.
CHECK_SELECTORS = ["#check-count", "#check-record", "#check-delete", "#check-clear", "#check-copy"]
CHECK_MEASURE = """
(selectors) => ({
  scrollWidth: document.documentElement.scrollWidth,
  boxes: selectors.map((selector) => {
    const el = document.querySelector(selector);
    if (!el) return { selector, missing: true };
    const r = el.getBoundingClientRect();
    return { selector, left: r.left, right: r.right, width: r.width, height: r.height };
  }),
})
"""


def check_check_mode_fit(page, where, width):
    measured = page.evaluate(CHECK_MEASURE, CHECK_SELECTORS)
    if measured["scrollWidth"] > width:
        problem(where, f"check mode: document is {measured['scrollWidth']} wide, viewport {width}")
    for box in measured["boxes"]:
        if box.get("missing"):
            problem(where, f"check mode: {box['selector']} is missing")
        elif box["width"] <= 0 or box["height"] <= 0:
            problem(where, f"check mode: {box['selector']} has no size")
        elif box["left"] < -0.5 or box["right"] > width + 0.5:
            problem(where, f"check mode: {box['selector']} is outside: "
                           f"left {box['left']:.1f} right {box['right']:.1f}, viewport {width}")


def check_check_mode(browser, url, width, height):
    """The page opened with ?check, one result saved (White, "paper"): a full-page
    picture. Nothing is copied: the clipboard is not used here."""
    where = f"check {width}x{height}"
    context, page = new_page(browser, where, width, height)
    try:
        attempt(where, "loading", lambda: page.goto(url + "?check"))
        wait_for_video(page, where)
        wait_for(page, where, "waiting for Record",
                 "() => { const b = document.querySelector('#check-record'); return b && !b.disabled; }")
        attempt(where, "Record", lambda: page.click("#check-record"))
        attempt(where, "thing name", lambda: page.fill("#check-thing", "paper"))
        attempt(where, "true colour",
                lambda: page.click(".check-colour >> text=White"))
        wait_for(page, where, "waiting for the saved result",
                 "() => document.querySelector('#check-count').textContent.includes('1 saved')")
        attempt(where, "check mode fit", lambda: check_check_mode_fit(page, where, width))
        attempt(where, "scrolling", lambda: page.evaluate("() => window.scrollTo(0, 0)"))
        save(page, where, f"check-{width}x{height}.png", full_page=True)
    finally:
        context.close()


def check_live(browser):
    width, height = LIVE_SIZE
    context, page = new_page(browser, "live", width, height)

    def load():
        response = page.goto(LIVE_URL)
        status = response.status if response else None
        if status != 200:
            problem("live", f"status {status}, expected 200")
        title = page.title()
        if title != "Fuible":
            problem("live", f"title {title!r}, expected 'Fuible'")

    try:
        attempt("live", "loading", load)
        wait_for_video(page, "live")
        save(page, "live", f"live-{width}x{height}.png")
    finally:
        context.close()


def run_checked(where, check):
    before = len(problems)
    attempt(where, "check", check)
    if len(problems) == before:
        print(f"ok {where}", flush=True)


def main():
    # Browser messages may hold characters the console cannot encode.
    sys.stdout.reconfigure(errors="replace")
    SHOTS.mkdir(exist_ok=True)
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(SITE)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{server.server_address[1]}/"
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(args=BROWSER_ARGS)
            try:
                for width, height in SIZES:
                    run_checked(f"{width}x{height}",
                                partial(check_size, browser, url, width, height))
                for width, height in SIZES:
                    run_checked(f"check {width}x{height}",
                                partial(check_check_mode, browser, url, width, height))
                run_checked("live", partial(check_live, browser))
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()
    if problems:
        print(f"{len(problems)} problem(s)")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
