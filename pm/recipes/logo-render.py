"""Render site/svg/fuible-logo.svg on white, about 1000 pixels wide, to shots/logo.png."""

import base64
import re
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
LOGO = ROOT / "site" / "svg" / "fuible-logo.svg"
OUT = ROOT / "shots" / "logo.png"
WIDTH = 1000
PADDING = 0
WAIT_MS = 15_000


def logo_height(svg_text):
    """Height for WIDTH from the viewBox; None lets the browser decide."""
    match = re.search(r'viewBox="\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)\s*"', svg_text)
    if not match:
        return None
    w, h = float(match.group(1)), float(match.group(2))
    return round(WIDTH * h / w) if w > 0 else None


def main():
    svg_text = LOGO.read_text(encoding="utf-8")
    height = logo_height(svg_text)
    data = base64.b64encode(svg_text.encode("utf-8")).decode("ascii")
    size = f"width:{WIDTH}px;height:{height}px" if height else f"width:{WIDTH}px;height:auto"
    html = (
        "<!doctype html><html><body style='margin:0;background:#fff'>"
        f"<div id='frame' style='display:inline-block;background:#fff;padding:{PADDING}px;line-height:0'>"
        f"<img id='logo' style='display:block;{size}' src='data:image/svg+xml;base64,{data}'>"
        "</div></body></html>"
    )
    OUT.parent.mkdir(exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--disable-gpu"])
        try:
            page = browser.new_page(viewport={"width": WIDTH + 2 * PADDING, "height": 800})
            page.set_content(html)
            page.wait_for_function(
                "() => { const i = document.querySelector('#logo'); return i.complete && i.naturalWidth > 0; }",
                timeout=WAIT_MS,
            )
            page.locator("#frame").screenshot(path=str(OUT))
            box = page.locator("#frame").bounding_box()
        finally:
            browser.close()
    print(f"wrote {OUT.relative_to(ROOT)} ({box['width']:.0f}x{box['height']:.0f})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
