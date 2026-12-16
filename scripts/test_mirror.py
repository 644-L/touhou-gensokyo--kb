"""Optional browser regression for the mirror studio.

Requires Python Playwright with Chromium installed. Pass --channel msedge
to use a local Edge installation. No server or audio output is required.
"""
import argparse
from pathlib import Path

from playwright.sync_api import sync_playwright


def check(page, url):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.set_default_timeout(8000)
    page.goto(url)
    page.wait_for_selector("#studio")
    page.wait_for_function("mirror && !dirty")
    page.click("#plain")

    def snapshot():
        page.wait_for_function("!dirty")
        return page.evaluate("document.querySelector('#mirrors').toDataURL()")

    def draw():
        page.mouse.move(480, 300)
        page.mouse.down()
        page.mouse.move(605, 355, steps=9)
        page.mouse.up()

    # Compare the same frame without relying on platform-specific golden pixels.
    empty = snapshot()
    seen = set()
    for kind in ("ribbon", "stars", "bolt", "petal", "fire"):
        page.select_option("#brush", kind)
        draw()
        image = snapshot()
        assert image != empty and image not in seen, kind
        seen.add(image)
        page.click("#undo")
        assert snapshot() == empty, kind

    page.click("#pin")
    page.click("#autoInk")
    assert snapshot() != empty
    page.click("#undo")
    assert snapshot() == empty
    draw()
    first = snapshot()
    page.select_option("#brush", "bolt")
    draw()
    assert snapshot() != first
    page.keyboard.press("Control+z")
    assert snapshot() == first
    old = page.inner_text("#dive")
    page.click("#shuffle")
    assert page.inner_text("#dive") != old
    assert not page.is_disabled("#undo")
    page.click("#reset")
    assert page.is_disabled("#undo")

    # Interrupt an animated extension. It must never repopulate a cleared canvas.
    page.emulate_media(reduced_motion="no-preference")
    page.reload()
    page.wait_for_function("mirror && playing")
    page.click("#autoInk")
    page.wait_for_function("!document.querySelector('#undo').disabled")
    page.click("#undo")
    page.wait_for_timeout(400)
    assert page.is_disabled("#undo")
    draw()
    page.click("#reset")
    page.wait_for_timeout(400)
    assert page.is_disabled("#undo")
    # Offline links load a new document. Wait for its scripts before reading stage state.
    page.click("#prev")
    page.wait_for_function("typeof butterfly !== 'undefined' && butterfly && !mirror")
    assert page.is_hidden("#studio")
    page.click("#next")
    page.wait_for_function("typeof mirror !== 'undefined' && mirror && !dirty")
    assert page.is_visible("#studio")
    assert not errors, errors


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--channel")
    parser.add_argument("--url", default=(Path(__file__).resolve().parents[1] /
                                         "bloom/index.html").as_uri() + "?scene=mirror")
    options = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel=options.channel, args=["--mute-audio"])
        try:
            check(browser.new_page(viewport={"width": 900, "height": 650},
                                   reduced_motion="reduce"), options.url)
            print("Mirror studio regression OK")
        finally:
            browser.close()
