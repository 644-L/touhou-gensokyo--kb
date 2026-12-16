"""Smoke-test the local workshop or its Pages build with Playwright."""
from argparse import ArgumentParser
from pathlib import Path
from urllib.parse import urlsplit, parse_qsl, urlencode

from playwright.sync_api import sync_playwright


def check(browser, url):
    page = browser.new_page(viewport={"width": 1280, "height": 800},
                            has_touch=True, offline=url.startswith("file:"))
    page.set_default_timeout(15000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("request", lambda r: errors.append(r.url)
            if urlsplit(r.url).netloc != urlsplit(url).netloc else None)
    page.on("response", lambda r: errors.append((r.url, r.status)) if r.status >= 400 else None)

    page.goto(url)
    page.locator("#trace").filter(has_text="雾灵").wait_for()
    page.locator("#addA").filter(has_text="月").click()
    page.locator("#trace").filter(has_text="霜晶").wait_for()
    page.click("#pause")
    page.click("#catalog")
    assert page.locator("#itemTitle").inner_text() == "霜晶"
    assert "雾灵" in page.locator("#lineage").inner_text()
    assert "/ 32" in page.locator("#totalFound").inner_text()
    page.click("#returnSky")
    page.click("#custom")
    assert page.locator("#grid select").count() == 21
    page.keyboard.press("Escape")
    page.click("#story")
    page.click("#return")
    assert page.locator("#pause").get_attribute("aria-pressed") == "true"
    print("Chain, atlas, pair settings and experiment return OK", flush=True)

    page.set_viewport_size({"width": 390, "height": 844})
    parts = urlsplit(url)
    params = dict(parse_qsl(parts.query), photo="1")
    page.goto(parts._replace(query=urlencode(params)).geturl())
    page.tap("#blue")
    page.tap("#red")
    assert "没有" in page.locator("#finding").inner_text()
    page.tap("#turn")
    page.tap("#wipe")
    page.tap("#turn")
    page.locator("#source").select_option("5")
    assert "燃素之雨" in page.locator("#finding").inner_text()
    page.tap("#snap")
    assert page.locator("#image").get_attribute("src").startswith("data:image/png")
    page.keyboard.press("Escape")
    page.tap("#return")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert not errors, errors
    print("Mobile photo, source lookup and capture OK", flush=True)
    page.close()

    fallback = browser.new_page(offline=url.startswith("file:"))
    fallback.add_init_script("HTMLCanvasElement.prototype.getContext = () => null")
    fallback.goto(url)
    fallback.wait_for_function("document.querySelector('#fallback img').naturalWidth > 0")
    assert fallback.locator("#fallback").is_visible()
    fallback.close()
    print("Static preview OK")


if __name__ == "__main__":
    parser = ArgumentParser()
    parser.add_argument("--channel")
    parser.add_argument("--url", default=(Path(__file__).resolve().parents[1] /
                                        "workshop/index.html").as_uri())
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel=args.channel, args=["--mute-audio"])
        try:
            check(browser, args.url)
        finally:
            browser.close()
