"""Publish only the audited demo and numbered images. Also export one offline file."""
from pathlib import Path
import base64
import re
import shutil
import sys


def build_demo(source, target):
    html = (source / "index.html").read_text(encoding="utf-8")
    forbidden = r"(?i)(?:https?://|file:/{2}|\b[A-Z]:[\\/]|/users/|/home/|embeded:|assets/|Mvu\b|tavern|\.charx|\.dsh|getCurrentMessageId|eventOn\b|postMessage|localStorage|sessionStorage|indexedDB|document\.cookie|WebSocket|XMLHttpRequest|fetch\s*\(|sendBeacon|navigator\.|<iframe|<script [^>]*src=|github_pat_|ghp_|sk-[a-z0-9]{12}|@qq\.com|@gmail\.com)"
    if re.search(forbidden, html) or "connect-src 'none'" not in html:
        raise ValueError("Check demo privacy and host independence")
    images = set(re.findall(r"art/\d\d\.webp", html))
    if images != {f"art/{i:02}.webp" for i in range(87)}:
        raise ValueError("Image list changed. Review before publishing.")
    allowed = images | {"index.html", "README.md"}
    for entry in source.rglob("*"):
        if entry.is_symlink() or (entry.is_file() and entry.relative_to(source).as_posix() not in allowed):
            raise ValueError("Unexpected demo file. Review before publishing.")
    (target / "art").mkdir(parents=True, exist_ok=True)
    embedded = {}
    for path in sorted(images):
        raw = (source / path).read_bytes()
        if (raw[:4] != b"RIFF" or raw[8:12] != b"WEBP"
                or int.from_bytes(raw[4:8], "little") + 8 != len(raw)):
            raise ValueError(path)
        pos = 12
        while pos < len(raw):
            if raw[pos:pos+4] not in {b"VP8 ", b"VP8X", b"ALPH", b"VP8L"}:
                raise ValueError(f"Unexpected metadata in {path}")
            size = int.from_bytes(raw[pos+4:pos+8], "little")
            pos += 8 + size + size % 2
        if pos != len(raw):
            raise ValueError(path)
        shutil.copyfile(source / path, target / path)
        embedded[path] = "data:image/webp;base64," + base64.b64encode(raw).decode("ascii")
    online = html.replace('id="download" hidden', 'id="download"')
    (target / "index.html").write_text(online, encoding="utf-8")
    single = re.sub(r'<a id="(?:exit|download)"[^>]*>.*?</a>', "", html)
    single = single.replace("img-src 'self' data:", "img-src data:")
    single = re.sub(r"art/\d\d\.webp", lambda m: embedded[m[0]], single)
    if re.search(r'art/\d\d\.webp', single) or 'href="../' in single or "night.html" in single:
        raise ValueError("Offline build still depends on external paths")
    (target / "night.html").write_text(single, encoding="utf-8")


if __name__ == "__main__":
    build_demo(Path(__file__).resolve().parents[1] / "fusheng", Path(sys.argv[1]))
