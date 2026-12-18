"""Headless browser check and preview capture for cards/ (百鬼绘卷)."""
from __future__ import annotations

import shutil
import subprocess
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SCRATCH = Path(sys.argv[1]) if len(sys.argv) > 1 else None


def make_webp(src: Path, dest: Path, width: int = 1280, quality: int = 84) -> None:
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        from imageio_ffmpeg import get_ffmpeg_exe
        ffmpeg = get_ffmpeg_exe()
    subprocess.run(
        [
            ffmpeg, "-y", "-loglevel", "error", "-i", str(src),
            "-vf", f"scale={width}:-2", "-frames:v", "1",
            "-c:v", "libwebp", "-quality", str(quality), str(dest),
        ],
        check=True,
    )


def main() -> int:
    url = (ROOT / "cards/index.html").as_uri()
    errors: list[str] = []

    with sync_playwright() as p:
        browser = p.chromium.launch(channel="msedge", headless=True)
        try:
            page = browser.new_page(viewport={"width": 1440, "height": 900}, device_scale_factor=1.5)
            page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
            page.on("console", lambda m: errors.append(f"console.{m.type}: {m.text}") if m.type == "error" else None)

            page.goto(url, wait_until="networkidle")
            page.wait_for_timeout(600)

            count_text = page.locator("#matchCount").inner_text()
            assert "165" in count_text, f"Expected 165 cards, got {count_text!r}"

            # 1. 扇面预览截图（用于 cards/preview.webp）
            if SCRATCH:
                SCRATCH.mkdir(parents=True, exist_ok=True)
                fan_png = SCRATCH / "cards_fan.png"
                page.screenshot(path=str(fan_png))
                make_webp(fan_png, ROOT / "cards/preview.webp")

            # 1.5 验证拖拽甩牌惯性（松手后应继续滑行多张并最终磁吸停稳）
            before_name = page.locator("#focusName").inner_text()
            page.mouse.move(960, 480)
            page.mouse.down()
            for step in range(1, 7):
                page.mouse.move(960 - step * 80, 480)
                page.wait_for_timeout(12)
            page.mouse.up()
            page.wait_for_timeout(120)
            mid_name = page.locator("#focusName").inner_text()
            page.wait_for_timeout(750)
            after_name = page.locator("#focusName").inner_text()
            assert after_name != before_name, f"Flick did not advance cards: {before_name!r}"
            assert after_name != mid_name, f"No inertial coast after release: mid={mid_name!r}, after={after_name!r}"

            # 2. 切换螺旋、星环、阵列，并在三种 3D 模式下直接点击居中卡面验证能抽出
            for layout in ("fan", "helix", "ring"):
                page.locator(f'#layoutSwitch button[data-layout="{layout}"]').click()
                page.wait_for_timeout(350)
                if SCRATCH and layout in ("helix", "ring"):
                    page.screenshot(path=str(SCRATCH / f"cards_{layout}.png"))
                page.locator(".scroll-card.is-focus").first.click()
                page.wait_for_timeout(350)
                assert page.locator("#inspectModal").is_visible(), f"Direct card click failed in {layout}"
                page.locator("#closeInspectBtn").click()
                page.wait_for_timeout(200)

            page.locator('#layoutSwitch button[data-layout="grid"]').click()
            page.wait_for_timeout(300)

            # 2.5 验证手感与音效设置浮窗（抽出演出 / 音效音色 / 阵列悬停 / 背景音乐）
            page.locator("#prefsBtn").click()
            page.wait_for_timeout(150)
            assert page.locator("#prefsMenu").is_visible(), "Prefs menu did not open"
            assert page.locator("#bgmTrackList .bgm-item").count() == 3, "Expected 3 built-in synth BGM tracks"
            page.locator("#bgmToggleBtn").click()
            page.wait_for_timeout(350)
            page.locator("#bgmToggleBtn").click()
            page.locator('#openAnimOpts button[data-open="flip3d"]').click()
            page.locator('#sndStyleOpts button[data-snd="marimba"]').click()
            page.locator('#hoverAnimOpts button[data-hover="lively"]').click()
            page.locator("#prefsBtn").click()
            page.wait_for_timeout(150)
            assert not page.locator("#prefsMenu").is_visible(), "Prefs menu did not close"

            # 2.8 验证 215 份全量条目、无图古籍文字卷筛选
            page.locator("#picOnlyToggle").uncheck()
            page.wait_for_timeout(200)
            all_count = page.locator("#matchCount").inner_text()
            assert "215" in all_count and "165" in all_count, f"Expected 215 total / 165 art, got {all_count!r}"
            page.locator("#kindFilter").select_option("组合与合集")
            page.wait_for_timeout(200)
            assert page.locator("#gridStage .scroll-card-monogram").count() >= 10, "Expected monogram text-scroll cards for groups"
            page.locator("#resetFilter").click()
            page.wait_for_timeout(200)

            # 回到扇面并直接点击居中卡面抽出，验证鼠标滑过倾斜后再点击翻面保持优雅慢翻（非 0.08s 闪翻）
            page.locator('#layoutSwitch button[data-layout="fan"]').click()
            page.wait_for_timeout(300)
            page.locator(".scroll-card.is-focus").first.click()
            page.wait_for_timeout(400)
            assert page.locator("#inspectModal").is_visible(), "Inspect modal did not open"

            # 盖印收藏
            page.locator("#collectBtn").click()
            page.wait_for_timeout(150)
            assert page.locator("#savedCount").inner_text() == "1", "Saved count should be 1"

            if SCRATCH:
                page.screenshot(path=str(SCRATCH / "cards_inspect_front.png"))

            # 先模拟鼠标划过卡面（触发倾斜），再直接点击卡面翻背面
            box = page.locator("#heroCardScene").bounding_box()
            assert box is not None
            page.mouse.move(box["x"] + box["width"] * 0.72, box["y"] + box["height"] * 0.35)
            page.wait_for_timeout(120)
            page.mouse.click(box["x"] + box["width"] * 0.72, box["y"] + box["height"] * 0.35)
            page.wait_for_timeout(80)
            cls_mid = page.locator("#heroCard").get_attribute("class") or ""
            assert "is-flipping" in cls_mid and "is-tilting" not in cls_mid, f"Unexpected classes during flip: {cls_mid}"
            page.wait_for_timeout(1550)
            assert "is-flipped" in (page.locator("#heroCard").get_attribute("class") or ""), "Card did not flip"

            # 验证背面完整档案：展开折叠符卡/登场记录不误触翻回正面，且点击关联人物可卡内跳转
            first_fold = page.locator("#backScroll details.back-fold summary").last
            if first_fold.count():
                first_fold.click()
                page.wait_for_timeout(150)
                assert "is-flipped" in (page.locator("#heroCard").get_attribute("class") or ""), "Clicking fold flipped card back"
            if SCRATCH:
                page.screenshot(path=str(SCRATCH / "cards_inspect_back.png"))

            rel_btn = page.locator("#backScroll .back-ref-link").first
            if rel_btn.count():
                target_rel = rel_btn.inner_text()
                rel_btn.click()
                page.wait_for_timeout(250)
                assert page.locator("#backName").inner_text() == target_rel, f"In-card jump failed: {target_rel!r}"

            page.locator("#closeInspectBtn").click()
            page.wait_for_timeout(200)

            # 验证旧 people/index.html#帕秋莉·诺蕾姬 自动带锚点跳转到 cards/ 并展示专属链接
            from urllib.parse import quote
            legacy_url = (ROOT / "people/index.html").as_uri() + "#" + quote("帕秋莉·诺蕾姬")
            page.goto(legacy_url, wait_until="networkidle")
            page.wait_for_timeout(600)
            assert "/cards/index.html" in page.url, f"Legacy people redirect failed: {page.url}"
            assert page.locator("#inspectModal").is_visible(), "Legacy hash did not open Patchouli card"
            assert page.locator("#inspectTitle").inner_text() == "帕秋莉·诺蕾姬", "Wrong char opened via legacy redirect"
            assert page.locator('#backLinks a.special-link[href*="workshop/index.html?photo=1"]').count() == 1, "Missing Patchouli workshop special link"
            page.locator("#closeInspectBtn").click()
            page.wait_for_timeout(200)

            # 今日缘分
            page.locator("#fortuneBtn").click()
            page.wait_for_timeout(450)
            assert page.locator("#fortuneModal").is_visible(), "Fortune modal did not open"
            if SCRATCH:
                page.screenshot(path=str(SCRATCH / "cards_fortune.png"))
            page.locator("#closeFortuneBtn").click()

            # 手机端冒烟测试
            page.set_viewport_size({"width": 390, "height": 844})
            page.wait_for_timeout(300)
            assert page.locator("#stage3d").is_visible(), "Stage not visible on mobile"
        finally:
            browser.close()

    if errors:
        print("ERRORS:", "\n".join(errors), file=sys.stderr)
        return 1
    print("CARDS CHECK PASSED (215 records + fan/helix/ring/grid + full back archive + legacy people redirect + fortune + mobile)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
