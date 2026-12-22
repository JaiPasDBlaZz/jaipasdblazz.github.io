#!/usr/bin/env python3
"""Writes the cards of the galleries in the HTML of the Packs and Pages pages.

    python3 scripts/gallery_html.py            # says whether the pages are up to date
    python3 scripts/gallery_html.py --write    # writes the cards in the two pages

The cards are drawn by packs.js and pages.js from packs/packs.json and pages/pages.json. A search
engine, an assistant or a link preview that does not run scripts would see two empty lists: this
writes the same cards in the page, between the `<!--gallery:cards-->` marks, and their list for
search engines (schema.org ItemList) between the `<!--gallery:data-->` marks. The scripts replace
these cards with theirs, which also open the viewer and the choice of format.

Run it after `cargo run --manifest-path gallery/Cargo.toml`. The "Website" workflow runs it too,
just before it publishes, so the published cards always match the galleries.
"""
import html
import json
import re
import sys
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent / 'BananaDeck'
ADDRESS = 'https://jaipasdblazz.github.io/BananaDeck/'
SHOWN = 4  # pages of a large set drawn on its card, as in pages.js
KINDS = {'modeling': 'Object and Edit', 'sculpt-paint': 'Sculpt and paint', 'grease-pencil': 'Grease Pencil', 'nodes': 'Nodes',
         'animation': 'Animation', 'image-video': 'Image and video', 'editors': 'Other editors'}
ARROW = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>'

e = html.escape


def kb(size):
    return max(1, round(size / 1024))


def by(item):
    name = f'<span>By {e(item["author"])}</span>'
    if not item.get('photo'):
        return name
    return f'<span class="pack-by"><img src="{e(item["photo"])}" alt="" width="22" height="22" loading="lazy">{name}</span>'


def pack_card(pack):
    said = e(f'{pack["name"]} icon pack for Blender on a Stream Deck')  # the first picture says what it shows, for image search
    keys = ''.join(f'<img src="packs/{e(pack["id"])}/{n}.svg" alt="{said if n == 1 else ""}" width="144" height="144" loading="lazy">' for n in range(1, 7))
    inside = ' <span class="pack-inside" title="Already in BananaDeck: pick it in the plugin settings.">Already included</span>' if pack.get('included') else ''
    return (f'<li class="pack"><div class="pack-keys" role="img" aria-label="{e(pack["name"])}">{keys}</div>'
            f'<div class="pack-text"><h3>{e(pack["name"])}{inside}</h3><p>{e(pack["description"])}</p>'
            f'<p class="pack-facts">{by(pack)}<span>{pack["icons"]} icons</span><span>{e(pack["license"])}</span></p></div>'
            f'<div class="pack-get"><a class="btn primary" href="packs/{e(pack["file"])}" download="{e(pack["file"])}">'
            f'<span>Download</span><span class="pack-size"> <span>.zip, {kb(pack["size"])} KB</span></span></a></div></li>')


def pages_card(item):
    pages = item['pages']
    width, height = item['columns'] * 152 + 8, item['rows'] * 152 + 8
    many = len(pages) >= SHOWN
    shown = sorted(sorted(pages, key=lambda p: -p['keys'])[:SHOWN], key=lambda p: p['number']) if many else pages[:1]
    said = e(f'{item["name"]}, Blender pages for Stream Deck {item["deck"]}')
    pictures = ''.join(f'<img src="pages/{e(item["id"])}/{p["number"]}.svg" alt="{"" if n else said}" width="{width}" height="{height}" loading="lazy">' for n, p in enumerate(shown))
    more = f'<span class="cover-more">See the {len(pages)} pages</span>' if len(pages) > 1 else '<span class="vh">See the page</span>'
    tags = f'<span>Stream Deck {e(item["deck"])}</span>'
    if item.get('profile'):
        tags += f'<span class="is-profile">Complete profile, {len(pages)} pages</span>'
    else:
        kinds = dict.fromkeys(p['kind'] for p in pages)
        tags += ''.join(f'<span>{KINDS[k]}</span>' for k in kinds if k in KINDS)
    facts = by(item)
    if item.get('blender'):
        facts += f'<span>Blender {e(item["blender"])}</span>'
    scripts = item.get('scripts')
    facts += f'<span class="has-scripts">Runs {scripts} Python scripts: read them before you install</span>' if scripts else '<span>No script</span>'
    download = (f'<a class="btn primary" href="pages/{e(item["file"])}" download="{e(item["file"])}">'
                f'<span>Download</span><span class="pack-size">for the Elgato app</span></a>')
    if item.get('opendeck'):
        other = item['opendeck']
        # Without the script, the menu is a plain second link.
        get = (f'<div class="get-split">{download}</div><p class="fine"><a href="pages/{e(other["file"])}" download="{e(other["file"])}">'
               f'Download for OpenDeck</a> (Linux, .zip, {kb(other["size"])} KB)</p>')
    else:
        get = download + '<p class="fine">Only for the addon: it shows you the scripts before it installs them.</p>'
    return (f'<li class="pack"><div class="{"page-cover is-many" if many else "page-cover"}">{pictures}{more}</div>'
            f'<div class="pack-text"><p class="pack-tags">{tags}</p><h3>{e(item["name"])}</h3><p>{e(item["description"])}</p>'
            f'<p class="pack-facts">{facts}</p></div><div class="pack-get">{get}</div></li>')


def item_list(name, page, items, picture):
    """The list of a gallery for search engines."""
    elements = [{'@type': 'ListItem', 'position': n, 'item': {
        '@type': 'CreativeWork', 'name': item['name'], 'description': item['description'],
        'image': ADDRESS + picture(item), 'url': f'{ADDRESS}{page}', 'license': 'https://creativecommons.org/licenses/by/4.0/',
        'author': {'@type': 'Person', 'name': item['author']}, 'isAccessibleForFree': True}} for n, item in enumerate(items, 1)]
    data = {'@context': 'https://schema.org', '@type': 'ItemList', 'name': name, 'numberOfItems': len(items), 'itemListElement': elements}
    return '<script type="application/ld+json">' + json.dumps(data, ensure_ascii=False).replace('</', '<\\/') + '</script>'


def fill(text, mark, content):
    pattern = re.compile(rf'(<!--gallery:{mark}-->).*?(<!--/gallery:{mark}-->)', re.S)
    if not pattern.search(text):
        raise SystemExit(f'gallery_html: the <!--gallery:{mark}--> marks are missing')
    return pattern.sub(lambda m: m[1] + content + m[2], text)


def main():
    packs = json.loads((SITE / 'packs' / 'packs.json').read_text(encoding='utf-8'))
    shared = json.loads((SITE / 'pages' / 'pages.json').read_text(encoding='utf-8'))
    first = lambda item: f'pages/{item["id"]}/{item["pages"][0]["number"]}.svg'
    jobs = [
        (SITE / 'packs.html', ''.join(map(pack_card, packs)),
         item_list('Blender icon packs for Stream Deck', 'packs.html', packs, lambda p: f'packs/{p["id"]}/1.svg')),
        (SITE / 'pages.html', ''.join(map(pages_card, shared)),
         item_list('Stream Deck profiles and pages for Blender', 'pages.html', shared, first)),
    ]
    late = []
    for page, cards, data in jobs:
        now = page.read_text(encoding='utf-8')
        new = fill(fill(now, 'cards', cards), 'data', data)
        if new != now:
            late.append(page.name)
            if '--write' in sys.argv:
                page.write_text(new, encoding='utf-8')
    if late and '--write' not in sys.argv:
        raise SystemExit(f'gallery_html: {", ".join(late)} must be written again: run it with --write')
    print('gallery_html:', 'written ' + ', '.join(late) if late else 'the pages are up to date')


if __name__ == '__main__':
    main()
