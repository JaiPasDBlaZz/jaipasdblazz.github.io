#!/usr/bin/env python3
"""Writes the sitemap of the two websites: one entry per page, dated by its last commit.

    python3 scripts/sitemap.py _published/sitemap.xml

The file goes to the root of the address, where robots.txt names it. A page without a commit
(or a copy without the history) takes the date of the day. A page that exists in English and in
French names both, as its own <link rel="alternate" hreflang> do.
"""
import datetime
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ADDRESS = 'https://jaipasdblazz.github.io/'
# The pages a visitor can land on, the most useful first. An index.html is the address of its folder.
PAGES = [
    'BananaDeck/index.html', 'BananaDeck/packs.html', 'BananaDeck/pages.html', 'BananaDeck/scripts.html',
    'BananaDeck/fr/index.html', 'BananaDeck/fr/packs.html', 'BananaDeck/fr/pages.html', 'BananaDeck/fr/scripts.html',
    'BlueBerry/index.html', 'BlueBerry/docs.html', 'BlueBerry/api.html',
    'BlueBerry/commands.html', 'BlueBerry/architecture.html',
]


def changed(page):
    """The day of the last commit that touched the page."""
    try:
        day = subprocess.run(['git', 'log', '-1', '--format=%cs', '--', page], cwd=ROOT, capture_output=True, text=True, check=True).stdout.strip()
    except (OSError, subprocess.CalledProcessError):
        day = ''
    return day or datetime.date.today().isoformat()


def languages(page):
    """The addresses of a page per language, when it has a French copy."""
    site, _, name = page.partition('/')
    english = name.removeprefix('fr/')
    if not (ROOT / site / 'fr' / english).is_file():
        return ''
    there = {'en': f'{site}/{english}', 'fr': f'{site}/fr/{english}', 'x-default': f'{site}/{english}'}
    return ''.join(f'<xhtml:link rel="alternate" hreflang="{language}" href="{ADDRESS + file.removesuffix("index.html")}"/>'
                   for language, file in there.items())


def sitemap():
    lines = ['<?xml version="1.0" encoding="UTF-8"?>',
             '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">']
    for page in PAGES:
        if not (ROOT / page).is_file():
            raise SystemExit(f'sitemap: {page} does not exist')
        address = ADDRESS + page.removesuffix('index.html')
        lines.append(f'\t<url><loc>{address}</loc><lastmod>{changed(page)}</lastmod>{languages(page)}</url>')
    return '\n'.join(lines + ['</urlset>', ''])


if __name__ == '__main__':
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    Path(sys.argv[1]).write_text(sitemap(), encoding='utf-8')
