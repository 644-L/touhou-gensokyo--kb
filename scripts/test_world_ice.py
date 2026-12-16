"""Offline or deployed lake check. Requires Playwright and a Chromium browser."""
from argparse import ArgumentParser
from math import hypot
from base64 import b64encode
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright


def check(browser, url, shots):
    page = browser.new_page(viewport={"width": 1250, "height": 750}, has_touch=True,
                            offline=url.startswith("file:"))
    page.set_default_timeout(14000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text[:260]) if m.type == "error" else None)
    page.on("request", lambda req: errors.append(req.url)
            if urlsplit(req.url).netloc != urlsplit(url).netloc else None)
    mouse = page.mouse

    def show(name):
        if shots:
            shots.mkdir(exist_ok=True, parents=True)
            page.screenshot(path=str(shots / (name + ".png")))

    def check_crystals():
        # A visible DOM card does not mean the 3D camera still sees the spike field.
        png = b64encode(page.locator("#lake").screenshot()).decode()
        count = page.evaluate("""async png=>{
            const image=new Image();
            image.src='data:image/png;base64,'+png;
            await image.decode();
            const c=document.createElement('canvas');
            c.width=400;c.height=240;
            const ctx=c.getContext('2d');
            ctx.drawImage(image,0,0,400,240);
            const pixels=ctx.getImageData(32,42,194,105).data;
            let blue=0;
            for(let i=0;i<pixels.length;i+=4){
              if(pixels[i]<110 && pixels[i+1]>156 && pixels[i+2]>232)blue++;
            }
            return blue;
        }""", png)
        print("Crystal pixels",count,flush=True)
        assert count > 95, "No ice crystals in the expected part of the lake"

    def load(query):
        page.goto(url + query)
        page.wait_for_selector("#hud")

    def floe():
        page.wait_for_selector("#icePrompt")
        rect = page.locator("#icePrompt").bounding_box()
        return rect["x"] + rect["width"] / 2, rect["y"] + rect["height"] + 13

    def close():
        page.locator("#iceBack").click()
        page.wait_for_selector("#trail")
        assert not page.is_visible("#iceCard")

    load("?visit=ice")
    assert page.locator("#now").inner_text() == "12:00"
    a = floe()
    page.wait_for_timeout(690)
    b = floe()
    assert hypot(a[0]-b[0], a[1]-b[1]) > .3
    show("noon")
    mouse.click(*floe())
    page.wait_for_selector("#iceName")
    page.wait_for_function("document.querySelector('#iceArt').naturalWidth > 0")
    assert page.locator("#iceName").inner_text() == "琪露诺"
    assert page.locator("#icePower").inner_text() == "操纵冷气"
    assert page.locator("#iceTime").inner_text() == "12:00"
    assert page.locator("#iceArt").get_attribute("src").endswith("p008.webp")
    show("card")
    page.keyboard.press("h")
    assert not page.is_visible("#iceCard")
    show("crystals")
    check_crystals()
    page.keyboard.press("h")
    assert page.is_visible("#iceCard")
    for link,selector,value in [
        ("翻开档案","#record[open]","琪露诺"),
        ("星图定位","#drawer.open","琪露诺"),
        ("从湖畔出发","#start","L01"),
    ]:
        with page.expect_popup() as popup:
            page.locator(".frostLinks a").filter(has_text=link).click()
        tab=popup.value
        tab.set_default_timeout(13000)
        try:
            tab.wait_for_load_state('domcontentloaded')
            tab.wait_for_selector(selector,state='attached')
            if selector=="#start":
                assert tab.locator(selector).input_value()==value
            else:
                assert value in tab.locator(selector).inner_text()
        finally:
            tab.close()
        assert page.is_visible("#iceName")
    print("Profile, star chart and travel origin OK",flush=True)
    close()
    assert page.locator("#now").inner_text() == "12:00"
    print("Drift, still profile, crystal reveal and return OK", flush=True)
    page.emulate_media(reduced_motion="reduce")
    load("?hour=11.99")
    assert not page.is_visible("#icePrompt")
    page.click("#trail")
    page.click("#iceTab")
    show("clues")
    page.click("#followClue")
    x, y = floe()
    assert not page.is_visible("#iceCard")
    before = page.locator("#lake").screenshot()
    mouse.move(x,y)
    mouse.down()
    mouse.move(x+48,y+9,steps=5)
    mouse.up()
    page.wait_for_timeout(240)
    assert not page.is_visible("#icePanel")
    assert before != page.locator("#lake").screenshot()
    page.click("#home")
    mouse.click(510,423)
    assert page.is_visible("#hud") and not page.is_visible("#iceBack")
    page.locator("#hour").fill("779")
    x,y = floe()
    mouse.click(x,y)
    page.wait_for_selector("#iceName")
    assert page.locator("#iceTime").inner_text() == "12:59"
    page.keyboard.press("Escape")
    page.wait_for_selector("#trail")
    assert page.locator("#now").inner_text() == "12:59"
    page.locator("#hour").fill("780")
    page.wait_for_selector("#icePrompt",state="hidden")
    print("Hints, drag exclusion, open water and noon boundaries OK",flush=True)
    page.set_viewport_size({"width":390,"height":844})
    load("?hour=12&sky=rain")
    page.touchscreen.tap(*floe())
    page.wait_for_selector("#iceName")
    show("phone")
    check_crystals()
    for width,height in [(320,568),(390,844),(844,390),(1024,768)]:
        page.set_viewport_size({"width":width,"height":height})
        assert page.evaluate("""() => {
          const a=document.querySelector('#iceCard'),b=document.querySelector('#iceBack');
          return a.scrollWidth<=a.clientWidth+1 && [a,b].every(el=>{
            const r=el.getBoundingClientRect();
            return r.left>=0 && r.right<=innerWidth && r.top>=0 && r.bottom<=innerHeight &&
              el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
          });
        }"""),(width,height)
    page.tap("#iceBack")
    page.wait_for_selector("#trail")
    assert page.locator("[data-sky=rain]").get_attribute("aria-pressed") == "true"
    # Simulate a gallery without a portrait. The text and close button must remain usable.
    def no_art(route):
        route.fulfill(content_type="application/javascript",body='const records=[];')
    page.route("**/people/data.js",no_art)
    load("?visit=ice")
    page.touchscreen.tap(*floe())
    page.wait_for_selector("#iceName")
    assert not page.is_visible("#iceArt")
    assert page.is_visible("#iceBack") and page.locator("#iceRace").inner_text()=="妖精"
    assert not errors,errors
    print("Mobile tap, weather and four viewport sizes OK")
    page.close()


if __name__ == "__main__":
    parser=ArgumentParser()
    parser.add_argument("--channel")
    parser.add_argument("--url",default=(Path(__file__).resolve().parents[1]/"world/index.html").as_uri())
    parser.add_argument("--shots",type=Path)
    args=parser.parse_args()
    with sync_playwright() as p:
        b=p.chromium.launch(channel=args.channel,headless=True,args=["--mute-audio"])
        try:
            check(b,args.url,args.shots)
        finally:
            b.close()
