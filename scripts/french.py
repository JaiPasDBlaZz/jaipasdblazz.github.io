#!/usr/bin/env python3
"""Writes the French copies of the BananaDeck pages, in BananaDeck/fr/.

    python3 scripts/french.py            # says whether the copies are up to date
    python3 scripts/french.py --write    # writes them

The pages are written in English and lang/fr.json holds their French words, which i18n.js used to
put in the page of the visitor. A search engine never saw them: French had no address. This writes
each page with its French words, at its own address, and the two languages name each other
(hreflang). i18n.js only sends the visitor to the page of their language, and still translates
what the scripts write.

The copies sit one folder down: `<base href="../">` keeps every file of the site at the same
address, and the links between the pages are written again to stay in French.

Run it after a change to a page or to lang/fr.json (and after scripts/gallery_html.py). The
"Website" workflow runs it too, last, just before it publishes.
"""
import html
import json
import re
import sys
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent / 'BananaDeck'
ADDRESS = 'https://jaipasdblazz.github.io/BananaDeck/'
PAGES = ['index.html', 'packs.html', 'pages.html', 'scripts.html']
PIECE = re.compile(r'(<!--.*?-->|<script\b.*?</script>|<style\b.*?</style>|<[^>]+>)', re.S)
SAID = ('aria-label', 'aria-roledescription', 'title')  # the attributes i18n.js translates


def address(page, french=False):
    return ADDRESS + ('fr/' if french else '') + page.removesuffix('index.html')


class Words:
    def __init__(self, words):
        self.words = words
        # "By %" also says "By JaiPasDBlaZz": the texts the scripts fill, written in the page by gallery_html.py.
        self.shapes = [(re.compile('^' + '(.+?)'.join(map(re.escape, key.split('%', 1))) + '$', re.S), value)
                       for key, value in words.items() if '%' in key]
        self.missing = set()

    def say(self, text):
        if text in self.words:
            return self.words[text]
        for shape, value in self.shapes:
            found = shape.match(text)
            if found:
                return value.replace('%', found[1], 1)
        if re.search(r'[^\W\d_]{3}', text):
            self.missing.add(text)
        return text


def french(page, words):
    source = (SITE / page).read_text(encoding='utf-8')
    here = 'fr/' + page.removesuffix('index.html')  # this page, from the base
    out, off = [], None  # off: the tag whose text stays as it is (data-i18n-off)
    for piece in PIECE.split(source):
        if not piece.startswith('<'):
            if off is None and re.search(r'[^\W\d_]', piece):
                before, text, after = re.match(r'^(\s*)(.*?)(\s*)$', piece, re.S).groups()
                piece = before + html.escape(words.say(html.unescape(text)), quote=False) + after
            out.append(piece)
            continue
        if piece.startswith(('<!', '<script', '<style')):
            out.append(piece)
            continue
        name = re.match(r'</?([\w-]+)', piece)[1].lower()
        if off is None and 'data-i18n-off' in piece and not piece.startswith('</'):
            off = name
        elif off == name and piece.startswith('</'):
            off = None
        for attribute in SAID:
            piece = re.sub(rf'(\s{attribute}=")([^"]*)(")', lambda m: m[1] + html.escape(words.say(html.unescape(m[2]))) + m[3], piece)
        # The links between the pages stay in French; an anchor stays on this page in spite of the base.
        piece = re.sub(r'(\shref=")#', lambda m: m[1] + here + '#', piece)
        piece = re.sub(r'(\shref=")\./(#[^"]*)?(")', lambda m: m[1] + 'fr/' + (m[2] or '') + m[3], piece)
        piece = re.sub(r'(\shref=")(packs|pages|scripts)\.html', lambda m: m[1] + 'fr/' + m[2] + '.html', piece)
        out.append(piece)
    text = ''.join(out)

    def swap(pattern, value, count=1):
        nonlocal text
        text, done = re.subn(pattern, value, text, count=count)
        if not done:
            raise SystemExit(f'french: {page} has nothing like {pattern}')

    swap(r'<html lang="en">', '<html lang="fr">')
    swap(r'(<meta charset="utf-8">)', r'\1\n<base href="../">')
    for said in ('name="description"', 'property="og:title"', 'property="og:description"', 'property="og:image:alt"'):
        swap(rf'(<meta {said} content=")([^"]*)(")', lambda m: m[1] + html.escape(words.say(html.unescape(m[2]))) + m[3], count=0)
    swap(r'(<link rel="canonical" href=")[^"]*', lambda m: m[1] + address(page, True))
    swap(r'(<meta property="og:url" content=")[^"]*', lambda m: m[1] + address(page, True))
    swap(r'(<meta property="og:type")', r'<meta property="og:locale" content="fr_FR">\n\1')
    # The data for search engines says the same thing in French.
    def data(found):
        block = json.loads(found[2])
        for key in ('name', 'description'):
            if key in block and block.get('@type') != 'WebSite':
                block[key] = words.say(block[key])
        if block.get('@type') in ('SoftwareApplication', 'WebSite'):
            block['inLanguage'] = 'fr'
        if block.get('@type') == 'WebSite':
            block['url'] = address('index.html', True)
        return found[1] + json.dumps(block, ensure_ascii=False).replace('</', '<\\/') + found[3]
    text = re.sub(r'(<script type="application/ld\+json">)(.*?)(</script>)', data, text, flags=re.S)
    return text


def main():
    words = Words(json.loads((SITE / 'lang' / 'fr.json').read_text(encoding='utf-8')))
    late = []
    for page in PAGES:
        english = (SITE / page).read_text(encoding='utf-8')
        if f'hreflang="fr" href="{address(page, True)}"' not in english:
            raise SystemExit(f'french: {page} does not name its French copy (link rel="alternate" hreflang="fr")')
        new, target = french(page, words), SITE / 'fr' / page
        if not target.is_file() or target.read_text(encoding='utf-8') != new:
            late.append(page)
            if '--write' in sys.argv:
                target.parent.mkdir(exist_ok=True)
                target.write_text(new, encoding='utf-8')
    if '--missing' in sys.argv:
        print('\n'.join(sorted(words.missing)))
    if late and '--write' not in sys.argv:
        raise SystemExit(f'french: fr/{", fr/".join(late)} must be written again: run it with --write')
    print('french:', 'written fr/' + ', fr/'.join(late) if late else 'the copies are up to date', f'({len(words.missing)} texts without French words)')


if __name__ == '__main__':
    main()
