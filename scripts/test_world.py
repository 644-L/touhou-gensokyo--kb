"""Playwright smoke checks for the pocket lake, from disk or a staged page."""
from argparse import ArgumentParser
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright


def visit(browser, url):
    page = browser.new_page(viewport={"width": 1280, "height": 800}, has_touch=True,
                            reduced_motion="reduce")
    errors, external = [], []
    page.set_default_timeout(12000)
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("request", lambda req: external.append(req.url)
            if urlsplit(req.url).netloc != urlsplit(url).netloc else None)
    page.goto(url)
    page.wait_for_selector("#hud")
    assert not errors, errors
    assert page.inner_text("#now") == "19:36"
    canvas = page.locator("#lake")
    start = canvas.screenshot()
    page.click('[data-hour="12"]')
    assert page.inner_text("#now") == "12:00"
    assert start != canvas.screenshot()
    page.click("#cycle")
    page.wait_for_function("document.querySelector('#now').textContent!=='12:00'")
    page.click("#cycle")
    page.locator("#hour").fill("0")
    assert page.inner_text("#now") == "00:00"
    for name in ("mist", "rain", "snow", "red", "clear"):
        page.click("#sky")
        page.click(f"[data-sky={name}]")
        assert page.get_attribute(f"[data-sky={name}]", "aria-pressed") == "true"
        assert not page.is_visible("#choices")
    page.click('[data-hour="22"]')
    page.wait_for_function("document.querySelector('#sound').ariaPressed === 'true'")
    for name, initial in (("sound", "true"), ("low", "false")):
        button = page.locator("#" + name)
        assert button.get_attribute("aria-pressed") == initial
        button.click()
        assert button.get_attribute("aria-pressed") == ("false" if initial == "true" else "true")
        button.click()
        assert button.get_attribute("aria-pressed") == initial
    page.click("#tour")
    page.mouse.move(648, 422)
    page.mouse.down()
    page.mouse.move(720, 463, steps=4)
    page.mouse.up()
    assert page.get_attribute("#tour", "aria-pressed") == "false"
    for view in ("castle", "pier", "home"):
        page.click("#" + view)
        page.wait_for_timeout(150)
    page.mouse.click(519, 441)
    assert page.is_visible("#hud"), "A lake tap should make a ripple and keep the UI"
    page.click("#hideUI")
    assert not page.is_visible("#hud")
    page.mouse.click(55, 155)
    assert page.is_visible("#hud")
    page.keyboard.press("h")
    page.keyboard.press("Escape")
    assert page.is_visible("#hud")
    page.set_viewport_size({"width": 390, "height": 844})
    page.wait_for_timeout(200)
    before = canvas.screenshot()
    session = page.context.new_cdp_session(page)
    for action, x in [("touchStart", 160), ("touchMove", 110), ("touchEnd", 0)]:
        session.send("Input.dispatchTouchEvent", {
            "type": action,
            "touchPoints": [{"x": n, "y": 430, "id": i}
                            for i, n in enumerate((x, 390-x))] if x else [],
        })
    assert page.is_visible("#hud")
    assert before != canvas.screenshot()
    for w, h in [(320, 568), (390, 844), (844, 390), (1024, 768)]:
        page.set_viewport_size({"width": w, "height": h})
        page.tap("#sky")
        page.tap("[data-sky=red]")
        page.tap("#pier")
        assert page.evaluate("""() => [...document.querySelectorAll('button,input')]
           .filter(b => b.getClientRects().length).every(b => {
              const r=b.getBoundingClientRect();
              return r.x>=0 && r.right<=innerWidth && r.y>=0 && r.bottom<=innerHeight &&
                b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
           })"""), (w, h)
        page.tap("#sky")
        page.tap("[data-sky=clear]")
        page.tap("#home")
    assert not errors and not external, (errors, external)
    page.close()
    fallback = browser.new_page()
    fallback.add_init_script("HTMLCanvasElement.prototype.getContext=()=>null")
    fallback.goto(url)
    fallback.wait_for_selector("#fallback")
    fallback.wait_for_function("document.querySelector('#fallback img').naturalWidth>0")
    fallback.close()
    print("OK: lake, time, weather, camera, touch, reduced motion, local assets, fallback")


if __name__ == "__main__":
    parser = ArgumentParser()
    parser.add_argument("--channel")
    parser.add_argument("--url", default=(Path(__file__).resolve().parents[1] /
                                        "world/index.html").as_uri())
    args = parser.parse_args()
    with sync_playwright() as p:
        browser = p.chromium.launch(channel=args.channel, args=["--mute-audio"])
        try:
            visit(browser, args.url)
        finally:
            browser.close()
