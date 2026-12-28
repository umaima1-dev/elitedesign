# AI Savvy Founders portfolio page

Replacement for the page at `/portfolio`. The live site loads `public/portfolio/index.html` in an iframe, so this is a one-file swap.

- `index.html`: the finished page. Images and icons are built in; only the fonts load from Google.
- `content.py`: all system, stack and process text. Add a testimonial by filling in `quote` and `quote_by`.
- `template.html`: layout and styling.
- `build.py`: run `python3 build.py` after any edit to rebuild `index.html`.

To publish: replace `public/portfolio/index.html` in the Lovable project with this `index.html`, then publish.

## GoHighLevel version

`python3 build_ghl.py` splits the page into seven standalone Custom Code blocks in `ghl/`. Open `ghl/copy-sections.html` for a copy button per block. Rebuild after any edit.
