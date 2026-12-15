"""Headless Playwright check for the flower recital. Uses generated audio only."""
import argparse
import io
import math
from pathlib import Path
import struct
import wave

from playwright.sync_api import sync_playwright


def drum():
    output = io.BytesIO()
    with wave.open(output, "wb") as wav:
        wav.setparams((1, 2, 16000, 0, "NONE", ""))
        values = [int(18000 * math.sin(math.tau * 80 * i / 16000))
                  if i % 8000 < 1600 else 0 for i in range(64000)]
        wav.writeframes(struct.pack("<64000h", *values))
    return output.getvalue()


def check(page, url):
    errors, requests = [], []
    page.set_default_timeout(10000)
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(url)
    page.wait_for_selector("#demo")
    page.on("request", lambda request: requests.append(request.url))
    page.click("#demo")
    page.wait_for_function("music.active && playing && +track.value > .1")
    assert page.is_visible("#waveform")
    assert page.locator("#cues button").count() == 2
    page.locator("#cues button").first.click()
    page.wait_for_function("!playing && !dirty && +track.value === 16")
    assert page.evaluate("rhythm.bloom === 0 && rhythm.pulse > .1")
    page.click("#mark")
    page.wait_for_function("!dirty && rhythm.bloom === Infinity")
    page.click("#mark")
    page.wait_for_function("!dirty && rhythm.bloom === 0")

    def seek(at):
        page.evaluate("""at => {
            track.value = at;
            track.dispatchEvent(new Event('input'));
        }""", at)
        page.wait_for_function("!dirty && !playing")
        return page.evaluate("[rhythm.bloom, rhythm.energy, rhythm.pulse, cursor]")

    first = seek(16.8)
    assert 0.79 < first[0] < 0.81
    assert seek(23)[3] < first[3]
    assert seek(16.8) == first
    page.click("#replay")
    page.wait_for_function("playing && +track.value > .05 && +track.value < 2")
    page.click("#songName")
    page.click("#clearCues")
    assert not page.locator("#cues button").count()
    page.locator("#effects").press("ArrowRight")
    assert page.evaluate("BloomAudio.enabled")
    page.locator("#effects").press("Home")
    assert not page.evaluate("BloomAudio.enabled")
    page.set_input_files("#songFile", dict(name="broken.wav", mimeType="audio/wav", buffer=b"no"))
    page.wait_for_function("document.querySelector('#musicStatus').textContent.includes('无法')")
    assert page.evaluate("music.active && track.max === '32'")
    page.set_input_files("#songFile", dict(name="local.wav", mimeType="audio/wav", buffer=drum()))
    page.wait_for_function("track.max === '4' && playing && !document.querySelector('#recital').open")
    assert seek(1.04)[2] > .45
    assert seek(1.4)[2] < .15
    assert not [r for r in requests if r.startswith(('http:', 'https:'))], requests
    seek(3.88)
    page.click("#play")
    page.wait_for_function("!playing && +track.value === 4")
    page.click("#music")
    page.click("#exitSong")
    assert page.evaluate("!music.active && track.max === '24'")
    assert page.is_hidden("#waveform")
    page.click("#music")
    page.click("#demo")
    page.wait_for_function("music.active && playing")
    page.click("#next")
    page.wait_for_function("rift && !music.active && track.max === '24'")
    assert page.is_hidden("#music")
    assert not errors, errors


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--channel")
    parser.add_argument("--url", default=(Path(__file__).resolve().parents[1] /
                                         "bloom/index.html").as_uri() + "?scene=flower&music=1")
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel=args.channel, args=["--mute-audio"])
        try:
            check(browser.new_page(), args.url)
            print("Flower recital regression OK")
        finally:
            browser.close()
