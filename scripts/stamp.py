#!/usr/bin/env python3
"""Stamps the scripts and style sheets named by the published pages with a mark of their content.

    python3 scripts/stamp.py _published

`<script src="i18n.js">` becomes `<script src="i18n.js?v=1a2b3c4d">`. GitHub Pages lets a browser
keep every file for ten minutes: without the mark, a visitor could get a new page with the script
of the old one, and a button that no longer does what the page expects. The "Website" workflow
runs it on its own copy, last: the pages of the repository are never stamped.
"""
import hashlib
import re
import sys
from pathlib import Path

NAMED = re.compile(r'(<(?:script|link)\b[^>]*?\s(?:src|href)=")([^"?#:]+\.(?:js|css))(")')


def stamp(page, root):
    text = page.read_text(encoding='utf-8')
    based = re.search(r'<base href="([^"]*)"', text)
    folder = (page.parent / based[1]).resolve() if based else page.parent

    def mark(found):
        file = (root / found[2].lstrip('/')) if found[2].startswith('/') else folder / found[2]
        if not file.is_file():
            return found[0]
        return f'{found[1]}{found[2]}?v={hashlib.sha256(file.read_bytes()).hexdigest()[:8]}{found[3]}'

    new = NAMED.sub(mark, text)
    if new != text:
        page.write_text(new, encoding='utf-8')
    return new != text


if __name__ == '__main__':
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    root = Path(sys.argv[1]).resolve()
    done = [str(page.relative_to(root)) for page in sorted(root.rglob('*.html')) if stamp(page, root)]
    print('stamp:', ', '.join(done) or 'nothing to stamp')
