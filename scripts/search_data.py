#!/usr/bin/env python3
"""Writes, in the published pages, the data search engines read from what the pages already say.

    python3 scripts/search_data.py _published

- The questions of a page (`<details name="faq">`) become a FAQPage: the answers a search engine
  or an assistant can quote, in the language of the page.
- A page that is not the home page of its site gets a BreadcrumbList: the site, then the page.

Nothing is written by hand: the data follows the text of the page, French copies included. The
"Website" workflow runs it on its own copy, after scripts/french.py: the pages of the repository
never hold this data. Running it twice changes nothing.
"""
import html
import json
import re
import sys
from pathlib import Path

ADDRESS = 'https://jaipasdblazz.github.io/'
SITES = ('BananaDeck', 'BlueBerry')
MARK = '<!--search:data-->'
QUESTION = re.compile(r'<details name="faq"><summary>(.*?)</summary>(.*?)</details>', re.S)
# What an answer shows but does not say: the buttons, and the words kept for screen readers.
UNSAID = re.compile(r'<a class="btn"[^>]*>.*?</a>|<span class="vh">.*?</span>', re.S)


def said(markup):
    """The text of a piece of HTML, on one line."""
    text = re.sub(r'</(?:p|li|h\d|div)>|<br\s*/?>', ' ', UNSAID.sub('', markup))
    return re.sub(r'[ \t\r\n]+', ' ', html.unescape(re.sub(r'<[^>]+>', '', text))).strip()


def questions(text):
    asked = [(said(question), said(answer)) for question, answer in QUESTION.findall(text)]
    if not asked:
        return None
    return {'@context': 'https://schema.org', '@type': 'FAQPage', 'mainEntity': [
        {'@type': 'Question', 'name': question, 'acceptedAnswer': {'@type': 'Answer', 'text': answer}}
        for question, answer in asked if question and answer]}


def breadcrumb(text, page, site):
    """The site, then the page: the name of the page is the one its menu shows, else its title."""
    if page.name == 'index.html':
        return None
    here = re.search(r'<link rel="canonical" href="([^"]+)"', text)
    if not here:
        return None
    link = re.search(rf'<a href="(?:fr/)?{re.escape(page.name)}"[^>]*>([^<]+)</a>', text)
    title = re.search(r'<h1[^>]*>(.*?)</h1>', text, re.S)
    name = said(link[1]) if link else said(title[1]) if title else page.stem
    home = here[1].rsplit('/', 1)[0] + '/'
    return {'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [
        {'@type': 'ListItem', 'position': 1, 'name': site, 'item': home},
        {'@type': 'ListItem', 'position': 2, 'name': name, 'item': here[1]}]}


def write(page, site):
    text = page.read_text(encoding='utf-8')
    if MARK in text or '<meta name="robots" content="noindex">' in text:
        return False
    blocks = [block for block in (questions(text), breadcrumb(text, page, site)) if block]
    if not blocks:
        return False
    data = MARK + ''.join('<script type="application/ld+json">' + json.dumps(block, ensure_ascii=False).replace('</', '<\\/') + '</script>'
                          for block in blocks)
    page.write_text(text.replace('</head>', data + '\n</head>', 1), encoding='utf-8')
    return True


if __name__ == '__main__':
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    root = Path(sys.argv[1]).resolve()
    done = [str(page.relative_to(root)) for site in SITES for page in sorted((root / site).rglob('*.html')) if write(page, site)]
    print('search_data:', ', '.join(done) or 'nothing to write')
