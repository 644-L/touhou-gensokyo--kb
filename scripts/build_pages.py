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

# Generate full-size lossless copies only in the Pages staging directory.
# Keep PNG links for downloads and older browsers. Never replace the originals.
full_images = {}
atlas_target = target / "locations/atlas"
atlas_target.mkdir(parents=True)
for original in sorted(atlas.glob("*.png")):
    dest = atlas_target / original.name
    shutil.copyfile(original, dest)
    preview(original, dest.with_suffix(".webp"), 540, 76)
    # WebP cannot preserve 16-bit samples. Only convert 8-bit truecolor PNGs.
    with original.open("rb") as stream:
        rgb8 = stream.read(26)[24:26] == bytes((8, 2))
    if not original.with_suffix(".html").exists() or not rgb8:
        continue
    full = dest.with_suffix(".full.webp")
    subprocess.run([ffmpeg, "-loglevel", "error", "-i", str(original),
                    "-pix_fmt", "bgra", "-c:v", "libwebp", "-lossless", "1",
                    "-compression_level", "3", str(full)], check=True)
    if full.stat().st_size < original.stat().st_size:
        full_images[original.name] = full.name
    else:
        full.unlink()

for path in [root / "constellation/index.html", root / "locations/network/index.html",
             *atlas.glob("*.html")]:
    dest = target / path.relative_to(root)
    dest.parent.mkdir(parents=True, exist_ok=True)
    page = path.read_text(encoding="utf-8")
    if dest.parent == network:
        page = page.replace('href="README.md"', 'href="https://github.com/644-L/touhou-gensokyo--kb/blob/main/locations/network/README.md"')
        for relative in ("../atlas/SOURCES.md", "../../makai/02_魔界地理与地图关系.md"):
            repo_path = (path.parent / relative).resolve().relative_to(root).as_posix()
            page = page.replace(relative, "https://github.com/644-L/touhou-gensokyo--kb/blob/main/" + repo_path)
    if path.name in ("gallery.html", "makai.html"):
        page = re.sub(r'(<img\b[^>]*\bsrc="[^"]+)\.png"', r'\1.webp"', page)
    elif path.parent == atlas and (name := path.with_suffix(".png").name) in full_images:
        source = f'<source type="image/webp" srcset="{full_images[name]}">'
        page, count = re.subn(r'<img src="' + re.escape(name) + r'"[^>]*>',
                              lambda m: f"<picture>{source}{m[0]}</picture>", page)
        if count != 1:
            raise ValueError(f"Expected one full-size painting in {path.name}")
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
(target / "cards").mkdir()
for asset in ("index.html", "cards.css", "audio.js", "bgm.js", "cards.js", "preview.webp"):
    shutil.copyfile(root / "cards" / asset, target / "cards" / asset)
(target / "bloom").mkdir()
for asset in ("index.html", "bloom.css", "audio.js", "nocturne.js", "score.js", "arrange.js", "passage.js", "record.js", "music.js", "bloom.js", "rift.js", "collapse.js", "glass.js", "butterfly.js", "mirror.js", "preview.png"):
    shutil.copyfile(root / "bloom" / asset, target / "bloom" / asset)
people = target / "people"
people.mkdir()
shutil.copyfile(root / "people" / "index.html", people / "index.html")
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
