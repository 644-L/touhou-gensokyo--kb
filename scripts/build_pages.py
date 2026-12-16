"""Stage only the public viewers and artwork, leaving offline files intact."""
from pathlib import Path
import re
import shutil
import subprocess
import tempfile

from build_demo import build_demo
from build_people import build as people_data

root = Path(__file__).resolve().parents[1]
target = Path(tempfile.mkdtemp(prefix="gensokyo-"))
ffmpeg = shutil.which("ffmpeg")
if not ffmpeg:
    from imageio_ffmpeg import get_ffmpeg_exe
    ffmpeg = get_ffmpeg_exe()


def preview(src, dest, width, quality):
    subprocess.run([ffmpeg, "-loglevel", "error", "-i", str(src),
                    "-vf", f"scale={width}:-2", "-frames:v", "1",
                    "-c:v", "libwebp", "-quality", str(quality), str(dest)], check=True)


shutil.copyfile(root / "index.html", target / "index.html")
atlas = root / "locations/atlas"
preview(atlas / "landscape-v2.png", target / "cover.webp", 1774, 87)
network = target / "locations/network"
network.mkdir(parents=True)
for asset in ("travel.css", "route.js", "travel.js"):
    shutil.copyfile(root / "locations/network" / asset, network / asset)

for path in [root / "constellation/index.html", root / "locations/network/index.html",
             *atlas.glob("*.html"), *atlas.glob("*.png")]:
    dest = target / path.relative_to(root)
    dest.parent.mkdir(parents=True, exist_ok=True)
    if path.suffix == ".png":
        shutil.copyfile(path, dest)
        preview(path, dest.with_suffix(".webp"), 540, 76)
        continue
    page = path.read_text(encoding="utf-8")
    if dest.parent == network:
        page = page.replace('href="README.md"', 'href="https://github.com/644-L/touhou-gensokyo--kb/blob/main/locations/network/README.md"')
    if path.name in ("gallery.html", "makai.html"):
        page = re.sub(r'(<img\b[^>]*\bsrc="[^"]+)\.png"', r'\1.webp"', page)
    dest.write_text(page, encoding="utf-8")

build_demo(root / "fusheng", target / "fusheng")
(target / "world").mkdir()
for asset in ("index.html", "world.css", "world.js", "scene.js", "island.js", "light.js",
              "manor.js", "clockwork.js", "watch.js", "ice.js",
              "three.min.js", "three-LICENSE.txt", "preview.webp"):
    shutil.copyfile(root / "world" / asset, target / "world" / asset)
(target / "workshop").mkdir()
for asset in ("index.html", "workshop.css", "workshop.js", "preview.webp"):
    shutil.copyfile(root / "workshop" / asset, target / "workshop" / asset)
(target / "bloom").mkdir()
for asset in ("index.html", "bloom.css", "audio.js", "nocturne.js", "score.js", "arrange.js", "passage.js", "record.js", "music.js", "bloom.js", "rift.js", "collapse.js", "glass.js", "butterfly.js", "mirror.js", "preview.png"):
    shutil.copyfile(root / "bloom" / asset, target / "bloom" / asset)
people = target / "people"
people.mkdir()
for asset in ("index.html", "gallery.css", "gallery.js"):
    shutil.copyfile(root / "people" / asset, people / asset)
for folder in ("art", "thumb"):
    (people / folder).mkdir()
    for image in (root / "people" / folder).glob("p[0-9][0-9][0-9].webp"):
        shutil.copyfile(image, people / folder / image.name)
(people / "data.js").write_text(people_data(), encoding="utf-8")
for page in target.rglob("*.html"):
    if page.name == "night.html":
        continue
    for ref in re.findall(r'(?:href|src)="([^"?#]+)', page.read_text(encoding="utf-8")):
        if not ref.startswith("'") and ":" not in ref and not any(x in ref for x in "{}$") and not (page.parent / ref).exists():
            raise ValueError(f"Broken link in {page.name}: {ref}")
print(target)
