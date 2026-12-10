"""Check bundled font assets without any network access."""
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
FONTS = ROOT / "src/assets/fonts"
catalog = json.loads((FONTS / "catalog.json").read_text())
sources = json.loads((FONTS / "sources.json").read_text())
css = (FONTS / "fonts.css").read_text()
assert len(catalog["fonts"]) == 50
assert len({font["family"] for font in catalog["fonts"]}) == 50
assert not re.search(r"(?:https?:)?//|@import", css), "External font stylesheet dependency"
paths = re.findall(r"url\(([^)]+)\)", css)
assert paths, "No font file references"
for path in paths:
    file = (FONTS / path.strip("\"'")).resolve()
    assert file.is_relative_to(FONTS.resolve()), "Font URL escapes asset directory"
    assert file.is_file(), f"Missing font file: {file}"
    assert file.read_bytes()[:4] == b"wOF2", f"Invalid WOFF2 file: {file}"
for font in catalog["fonts"]:
    family = font["family"]
    slug = family.lower().replace(" ", "-")
    assert re.search(r"font-family:\s*['\"]" + re.escape(family) + r"['\"]", css), family
    assert (FONTS / slug / "LICENSE").is_file(), f"Missing license for {family}"
    assert sources[slug]["version"] and sources[slug]["sha256"], f"Missing source pin for {family}"
for block in re.findall(r"@font-face\s*\{([^}]+)\}", css):
    assert "font-display: swap" in block and "unicode-range:" in block
index = (ROOT / "src/index.html").read_text()
assert 'href="assets/fonts/fonts.css"' in index
assert not re.search(r"fonts\.(googleapis|gstatic)\.com", index)
print(f"PASS: 50 families, {len(paths)} local WOFF2 faces, all licenses and source pins present; no external font requests.")
