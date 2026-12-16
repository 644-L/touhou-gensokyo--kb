"""Check default audio, manual mute and re-enabling without playing through speakers."""
from argparse import ArgumentParser
from pathlib import Path
from urllib.parse import urljoin

from playwright.sync_api import sync_playwright


# Read the signal just before the Web Audio destination, independently of OS volume.
METER = """
const meters = [];
const original = AudioNode.prototype.connect;
AudioNode.prototype.connect = function(destination, ...args) {
    if (destination === this.context.destination) {
        const meter = this.context.createAnalyser();
        original.call(this, meter);
        meters.push(meter);
    }
    return original.call(this, destination, ...args);
};
window.signal = () => meters.some(meter => {
    const samples = new Float32Array(meter.fftSize);
    meter.getFloatTimeDomainData(samples);
    return samples.some(sample => Math.abs(sample) > 0.00002);
});
"""


def check(browser, url, trigger):
    page = browser.new_page(viewport={"width": 360, "height": 780}, has_touch=True,
                            offline=url.startswith("file:"))
    page.set_default_timeout(9000)
    page.add_init_script(METER)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    try:
        page.goto(url)
        sound = page.locator("#sound")
        sound.wait_for()
        assert sound.get_attribute("aria-pressed") == "true"
        page.tap(trigger)
        page.wait_for_function("signal()")

        sound.tap()
        assert sound.get_attribute("aria-pressed") == "false"
        page.tap(trigger)
        page.wait_for_function("!signal()")
        assert sound.get_attribute("aria-pressed") == "false"

        sound.tap()
        page.tap(trigger)
        page.wait_for_function("signal()")
        assert sound.get_attribute("aria-pressed") == "true"
        assert not errors, errors
        print("Sound OK", url, flush=True)
    finally:
        page.close()


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--url", default=Path(__file__).resolve().parents[1].as_uri() + "/")
    parser.add_argument("--channel")
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel=args.channel, args=["--mute-audio"])
        try:
            for path, trigger in [
                ("world/index.html?v=7", "#sky"),
                ("workshop/index.html?v=2", "#pen1"),
                ("workshop/index.html?photo=1&v=2", "#blue"),
                ("bloom/index.html?v=20", "#tour"),
            ]:
                check(browser, urljoin(args.url, path), trigger)
        finally:
            browser.close()
