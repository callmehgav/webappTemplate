# Nexus font library

These 50 families are bundled with the template. The site reads `fonts.css` and
WOFF2 files from its own origin: no Google Fonts, CDN, API key, or runtime font
service is needed. The browser downloads only the faces needed by visible text;
the admin picker renders eight previews per page. Font declarations use `swap`
so text remains visible during loading.

The library includes Latin and Latin Extended subsets where supplied by the
font family, with regular, semibold, bold, and italic variants where available.
Other characters use the category's fallback fonts. The 17 legacy system font
choices remain available and depend on fonts installed on the visitor's device.
Custom uploads continue to use the existing media endpoints.

`catalog.json` is shared by Angular and the backend's embedded font catalog.
`sources.json` records the exact Fontsource package versions and archive checksums.
Each family directory includes its original license notice. Keep those notices
when distributing the template or font assets.

The font files are checked into the repository. Normal builds and deployments
do not run a font downloader or require font-service access. To intentionally
refresh the assets during development, run `python webapp/scripts/vendor-fonts.py`
from the repository root. This maintenance operation requires network access
and uses pinned versions from `sources.json`. To regenerate from a local archive
cache, add `--offline --cache /path/to/nexus-font-archives`.

Run `python webapp/scripts/verify-fonts.py` to verify local references, licenses,
WOFF2 signatures, and the absence of external font dependencies.
