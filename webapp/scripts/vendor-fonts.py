"""Refresh vendored fonts at development time. The application never runs this script.

Downloads Fontsource npm archives, keeps Latin/Latin Extended WOFF2 assets and
their original license notices, and generates the shared catalogue and local CSS.
Run from any directory: python webapp/scripts/vendor-fonts.py
"""
import hashlib
import argparse
import io
import json
from pathlib import Path
import re
import tarfile
import tempfile
import urllib.request
from concurrent.futures import ThreadPoolExecutor

ROOT = Path(__file__).resolve().parents[1]
DESTINATION = ROOT / "src/assets/fonts"
FONTS = {
    "Sans serif": ["Inter", "Roboto", "Open Sans", "Lato", "Montserrat", "Poppins", "Nunito Sans", "Raleway", "Work Sans", "DM Sans", "Manrope", "Outfit", "Quicksand", "Josefin Sans", "Space Grotesk", "Barlow"],
    "Serif": ["Playfair Display", "Lora", "Merriweather", "Libre Baskerville", "DM Serif Display", "Cormorant Garamond", "Crimson Pro", "Spectral", "Bodoni Moda", "Fraunces"],
    "Handwritten": ["Caveat", "Dancing Script", "Pacifico", "Sacramento", "Great Vibes", "Allura", "Satisfy", "Kalam", "Patrick Hand", "Shadows Into Light"],
    "Display": ["Bebas Neue", "Oswald", "Anton", "Righteous", "Abril Fatface", "Lobster", "Fredoka", "Comfortaa", "Alfa Slab One", "Special Elite"],
    "Monospace": ["JetBrains Mono", "Space Mono", "IBM Plex Mono", "Fira Code"],
}
SYSTEM_FONTS = ["Georgia", "Times New Roman", "Trebuchet MS", "Arial", "Verdana", "system-ui", "Tahoma", "Segoe UI", "Calibri", "Cambria", "Garamond", "Palatino Linotype", "Book Antiqua", "Courier New", "Lucida Console", "Impact", "Century Gothic"]


def fetch(url):
    request = urllib.request.Request(url, headers={"User-Agent": "Nexus-font-vendor/1.0"})
    with urllib.request.urlopen(request, timeout=60) as response:
        return response.read()


def vendor(entry):
    family, category = entry
    slug = family.lower().replace(" ", "-")
    lock = LOCK.get(slug)
    cache = ARGS.cache
    if not ARGS.offline:
        cache.mkdir(parents=True, exist_ok=True)
    metadata_path = cache / f"{slug}.json"
    if ARGS.offline and not metadata_path.exists():
        raise ValueError(f"No cached metadata for {family}")
    metadata = json.loads(metadata_path.read_text()) if metadata_path.exists() else None
    if metadata is None or (lock and metadata['version'] != lock['version']):
        if ARGS.offline:
            raise ValueError(f"Cached metadata does not match the pinned version for {family}")
        metadata = json.loads(fetch(f"https://registry.npmjs.org/@fontsource%2F{slug}/{lock['version'] if lock else 'latest'}"))
        metadata_path.write_text(json.dumps(metadata))
    archive_path = cache / f"{slug}-{metadata['version']}.tgz"
    if ARGS.offline and not archive_path.exists():
        raise ValueError(f"No cached archive for {family}")
    archive = archive_path.read_bytes() if archive_path.exists() else fetch(metadata["dist"]["tarball"])
    if not archive_path.exists():
        archive_path.write_bytes(archive)
    digest = hashlib.sha256(archive).hexdigest()
    if lock and lock["sha256"] != digest:
        raise ValueError(f"Archive checksum mismatch for {family}")
    target = DESTINATION / slug
    target.mkdir(parents=True, exist_ok=True)
    rules = []
    weights = set()
    with tarfile.open(fileobj=io.BytesIO(archive), mode="r:gz") as package:
        members = {member.name: member for member in package.getmembers() if member.isfile()}
        unicode_ranges = json.loads(package.extractfile(members["package/unicode.json"]).read())
        licenses = [name for name in members if re.fullmatch(r"package/(LICENSE|OFL|LICENCE)(\..*)?", name, re.I)]
        if not licenses:
            raise ValueError(f"Missing license for {family}")
        for name in licenses:
            (target / Path(name).name).write_bytes(package.extractfile(members[name]).read())
        for subset in ["latin", "latin-ext"]:
            for weight, style in [(400, "normal"), (600, "normal"), (700, "normal"), (400, "italic"), (700, "italic")]:
                css_name = f"package/{subset}-{weight}-{style}.css"
                if css_name not in members and style == "normal":
                    css_name = f"package/{subset}-{weight}.css"
                if css_name not in members:
                    continue
                css = package.extractfile(members[css_name]).read().decode()
                files = re.findall(r"\./files/([^)'\"]+\.woff2)", css)
                if not files:
                    raise ValueError(f"Missing WOFF2 in {css_name}")
                for file in files:
                    (target / file).write_bytes(package.extractfile(members[f"package/files/{file}"]).read())
                css = css.replace("./files/", f"./{slug}/")
                # Ship WOFF2 only; remove legacy WOFF URLs instead of leaving missing fallbacks.
                css = re.sub(r",\s*url\([^)]*\.woff\)\s*format\(['\"]woff['\"]\)", "", css)
                # Subset-specific Fontsource stylesheets omit unicode ranges by default.
                css = css.replace("}", f"  unicode-range: {unicode_ranges[subset]};\n}}")
                rules.append(css)
                weights.add(weight)
    if not rules:
        raise ValueError(f"No usable font faces for {family}: {[name for name in members if name.endswith('.css')][:20]}")
    print(f"Vendored {family}", flush=True)
    return ({"family": family, "category": category, "weights": sorted(weights)}, "\n".join(rules),
            {"package": f"@fontsource/{slug}", "version": metadata["version"], "sha256": digest, "license": metadata.get("license", "See bundled notice")})


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=Path(tempfile.gettempdir()) / "nexus-font-archives")
    parser.add_argument("--offline", action="store_true")
    ARGS = parser.parse_args()
    DESTINATION.mkdir(parents=True, exist_ok=True)
    lock_path = DESTINATION / "sources.json"
    LOCK = json.loads(lock_path.read_text()) if lock_path.exists() else {}
    entries = [(family, category) for category, families in FONTS.items() for family in families]
    with ThreadPoolExecutor(max_workers=6) as pool:
        results = list(pool.map(vendor, entries))
    catalog = {"fonts": [result[0] for result in results], "systemFonts": SYSTEM_FONTS}
    (DESTINATION / "catalog.json").write_text(json.dumps(catalog, indent=2) + "\n", encoding="utf-8")
    (DESTINATION / "fonts.css").write_text("/* Vendored Fontsource fonts. See each family directory for its license. */\n" + "\n".join(result[1] for result in results), encoding="utf-8")
    lock_path.write_text(json.dumps({entry[0].lower().replace(" ", "-"): result[2] for entry, result in zip(entries, results)}, indent=2) + "\n", encoding="utf-8")
    print(f"Ready: {len(results)} bundled families, no runtime font API calls.")
