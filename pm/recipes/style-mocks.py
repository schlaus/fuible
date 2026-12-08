"""Photograph the three 1950s mock pages to shots/mock-*.png at 390x844, device scale 2.

Fails, so that nothing is published, if a picture on the page did not load, a
declared font family has no loaded face (a fallback font would be shown), or the
page scrolls at that size.
"""

import sys
from pathlib import Path

from playwright.sync_api import TimeoutError as PlaywrightTimeout
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
MOCKS = ROOT / "pm" / "mocks" / "fifties"
SHOTS = ROOT / "shots"
NAMES = ("diner", "advert", "gadget")
VIEWPORT = {"width": 390, "height": 844}
SCALE = 2
WAIT_MS = 30_000

# Declared families: those asked for in the Google Fonts link (so a stylesheet
# that never arrived still counts) plus every face the page knows about.
MISSING_FONTS = """() => {
  const clean = (name) => name.replace(/^["']|["']$/g, '');
  const faces = [...document.fonts];
  const declared = new Set(faces.map((face) => clean(face.family)));
  for (const link of document.querySelectorAll('link[href*="fonts.googleapis.com"]')) {
    for (const family of new URL(link.href).searchParams.getAll('family')) {
      declared.add(family.split(':')[0]);
    }
  }
  if (declared.size === 0) return ['(no font families declared)'];
  return [...declared].filter(
    (family) => !faces.some((face) => clean(face.family) === family && face.status === 'loaded'),
  );
}"""

BROKEN_IMAGES = """() => [...document.images]
  .filter((img) => !img.complete || img.naturalWidth === 0)
  .map((img) => img.getAttribute('src'))"""

PAGE_SIZE = """() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight]"""


def shoot(browser, name):
    """Photograph one mock; return a list of problems (empty when the picture is good)."""
    page = browser.new_page(viewport=VIEWPORT, device_scale_factor=SCALE)
    try:
        page.goto((MOCKS / f"{name}.html").as_uri(), wait_until="load", timeout=WAIT_MS)
        page.evaluate("() => document.fonts.ready.then(() => true)")
        try:
            page.wait_for_function(f"() => ({MISSING_FONTS})().length === 0", timeout=WAIT_MS)
        except PlaywrightTimeout:
            return [f"fonts not loaded: {', '.join(page.evaluate(MISSING_FONTS))}"]
        broken = page.evaluate(BROKEN_IMAGES)
        if broken:
            return [f"pictures not loaded: {', '.join(broken)}"]
        width, height = page.evaluate(PAGE_SIZE)
        if width > VIEWPORT["width"] or height > VIEWPORT["height"]:
            return [f"page scrolls: {width}x{height} in {VIEWPORT['width']}x{VIEWPORT['height']}"]
        page.screenshot(path=str(SHOTS / f"mock-{name}.png"))
        return []
    finally:
        page.close()


def main():
    SHOTS.mkdir(exist_ok=True)
    problems = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--disable-gpu"])
        try:
            for name in NAMES:
                found = shoot(browser, name)
                problems += [f"{name}: {text}" for text in found]
                if not found:
                    print(f"wrote shots/mock-{name}.png")
        finally:
            browser.close()
    for text in problems:
        print(f"style-mocks: {text}", file=sys.stderr)
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
