"""Headless Playwright check for the six-act recital. Uses generated audio only."""
import argparse
import io
import json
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
    assert page.evaluate("BloomAudio.enabled && +document.querySelector('#effects').value > 0")
    assert int(page.locator("#volume").input_value()) > 0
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
    page.wait_for_function("+track.value > .3")
    page.click("#next")
    page.wait_for_function("rift && music.active && playing && track.max === '32'")
    seek(0)
    assert page.evaluate("currentAct === 'flower'")
    seek(3)
    assert page.evaluate("currentAct === 'rift'")
    page.click("#music")
    page.click("#concert")
    page.wait_for_function("currentAct === 'flower' && playing && +track.value < 2")
    for sec, act in [(27, "mirror"), (6, "rift"), (11, "collapse"), (16, "glass"),
                     (21, "butterfly"), (1, "flower")]:
        assert seek(sec)[0] == 0
        assert page.evaluate("currentAct") == act
    # All five transitions work in either seek direction, independent of
    # any previously visited frame. The recording uses this same canvas.
    def bridge(at, remember=False):
        seek(at)
        return page.evaluate("""remember => {
            const layer = document.querySelector('#passage');
            if (layer.hidden) return null;
            // Reading the live canvas repeatedly can switch its rendering
            // backend mid-test. Sample a copy to keep the renderer stable.
            const copy = document.createElement('canvas');
            copy.width = layer.width;
            copy.height = layer.height;
            const ctx = copy.getContext('2d', {willReadFrequently:true});
            ctx.drawImage(layer, 0, 0);
            const pixels = ctx.getImageData(0, 0, copy.width, copy.height).data;
            if (remember) window.reference = pixels;
            let error = 0, lit = 0;
            for(let i=0;i<pixels.length;i+=4){
                if(pixels[i+1]>95) lit++;
                for(let j=i;j<i+4;j++) error += Math.abs(pixels[j]-window.reference[j]);
            }
            return [rhythm.bridge.from, rhythm.bridge.to, rhythm.bridge.u,
                    error/pixels.length, lit];
        }""", remember)

    order = ["flower", "rift", "collapse", "glass", "butterfly", "mirror"]
    cuts = [4, 9, 14, 19, 25]
    for i, cut in enumerate(cuts):
        incoming = bridge(cut - .25, True)
        outgoing = bridge(cut + .25)
        assert incoming[:2] == outgoing[:2] == order[i:i+2]
        assert incoming[2] < .5 < outgoing[2]
        assert incoming[4] > 100 and outgoing[4] > 100 and outgoing[3] > .1
        # Small canvas antialiasing differences are possible on readback.
        back = bridge(cut - .25)
        assert back[:3] == incoming[:3] and back[3] < .01
    assert bridge(12) is None
    seek(8.2)
    assert page.evaluate("rift && t > 16")
    seek(10.5)
    assert page.evaluate("collapse && t > 10 && t < 14")
    seek(11)
    assert page.evaluate("collapse && t === 14 && cursor < buffer.length && lineCursor < lines.length")
    seek(20.95)
    assert page.evaluate("butterfly && rhythm.gather > .95")
    seek(27)
    assert page.evaluate("mirror && rhythm.recital && document.querySelector('#undo').disabled")

    # Freeze the hands before the cue, but advance the crack web on song time.
    def glass_frame(at):
        seek(at)
        return page.evaluate("""() => [rhythm.freeze, rhythm.motion, t,
            document.querySelector('#glass').toDataURL()]""")

    assert glass_frame(14.49)[0] is None
    early = glass_frame(14.5)
    late = glass_frame(15.75)
    assert early[0] == 0 and .83 < late[0] < .84
    assert early[1:3] == late[1:3] and early[3] != late[3]
    assert page.evaluate("rhythm.freeze !== undefined && !playing")
    assert glass_frame(16)[2] == 8
    assert page.evaluate("rhythm.stoppedAt") == early[1]
    assert glass_frame(16.25)[2] > 8
    assert glass_frame(15.75) == late
    seek(8.5)
    page.select_option("#acts", "mirror")
    page.wait_for_function("mirror && !dirty")
    page.click("#program")
    assert page.locator(".cut").count() == 7
    page.click("#undoEdit")
    assert page.locator(".cut").count() == 6
    row = page.locator(".cut").nth(1)
    row.locator("input").fill("3.25")
    row.locator("input").press("Tab")
    row.locator("select").select_option("glass")
    with page.expect_download() as saved:
        page.click("#exportPlan")
    raw = saved.value.path().read_bytes()
    plan = json.loads(raw)
    assert set(plan) == {"version", "duration", "cuts", "accents", "offset"}
    assert plan["cuts"][1] == {"act":"glass", "at":3.25}
    page.click("#autoArrange")
    for payload in [b"{}", raw.replace(b'glass', b'invalid')]:
        page.set_input_files("#planFile", dict(name="bad.json", mimeType="application/json", buffer=payload))
        page.wait_for_function("document.querySelector('#planStatus').textContent.includes('无法')")
        assert row.locator("select").input_value() == "rift"
    page.set_input_files("#planFile", dict(name="ok.json", mimeType="application/json", buffer=raw))
    page.wait_for_function("document.querySelector('#planStatus').textContent.includes('已载入')")
    row.locator("button").first.click()
    page.wait_for_function("glass && !playing && +track.value === 3.25")
    page.click("#program")
    page.click("#previewProgram")
    page.wait_for_function("playing && +track.value < 1 && currentAct === 'flower'")
    assert not [r for r in requests if r.startswith(('http:', 'https:'))], requests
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
            print("Six-act recital regression OK")
        finally:
            browser.close()
