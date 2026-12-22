#!/usr/bin/env python3
"""Builds the gallery of the Scripts page, in BananaDeck/scripts/.

    python3 scripts/scripts_gallery.py            # says whether the gallery is up to date
    python3 scripts/scripts_gallery.py --write    # writes it

Two kinds of scripts are shown:

- those the shared pages run: each `<name>-opendeck.zip` of BananaDeck/pages/ that holds a
  `bananadeck.json` names them, and they sit in its `scripts/` folder;
- those of the community, the `.py` files of community-scripts/.

community-scripts/scripts.json says what a visitor reads about each one: its name and what it
does, and for a script of the community its author, its Blender and its license. A script without
a line there stops the build: nothing goes on the page without a name and a description.

Each script is copied to BananaDeck/scripts/ (in a folder named after its pages, when it comes
from pages), and scripts.json lists them all with their code, for scripts.js. Run it after
`cargo run --manifest-path gallery/Cargo.toml`, then run scripts/gallery_html.py.
"""
import json
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / 'BananaDeck'
SOURCE = ROOT / 'community-scripts'
OUT = SITE / 'scripts'
LICENSE = 'CC BY 4.0'


def photo(author):
    """The picture the site already has for this author."""
    file = f'assets/people/{author.lower()}.webp'
    return file if (SITE / file).is_file() else ''


def entry(key, about, code, **facts):
    said = about.get(key)
    if not said or not said.get('name') or not said.get('description'):
        raise SystemExit(f'scripts_gallery: community-scripts/scripts.json has no name and description for "{key}"')
    text = code.decode('utf-8').replace('\r\n', '\n')
    author = facts.pop('author', None) or said.get('author')
    if not author:
        raise SystemExit(f'scripts_gallery: "{key}" has no author in community-scripts/scripts.json')
    return {
        'id': key.removesuffix('.py').replace('/', '-').lower(), 'file': key, 'name': said['name'], 'description': said['description'],
        'author': author, 'photo': photo(author), 'blender': facts.pop('blender', None) or said.get('blender', ''),
        'license': facts.pop('license', None) or said.get('license', LICENSE), 'alone': said.get('alone', True),
        **facts, 'lines': len(text.splitlines()), 'size': len(text.encode('utf-8')), 'code': text,
    }


def gallery():
    """The files of BananaDeck/scripts/: their path there -> their bytes."""
    about = json.loads((SOURCE / 'scripts.json').read_text(encoding='utf-8'))
    shared = json.loads((SITE / 'pages' / 'pages.json').read_text(encoding='utf-8'))
    files, entries = {}, []
    for pages in shared:
        if not pages.get('scripts'):
            continue
        with zipfile.ZipFile(SITE / 'pages' / pages['opendeck']['file']) as archive:
            for name in json.loads(archive.read('bananadeck.json'))['scripts']:
                if Path(name).name != name or not name.endswith('.py'):
                    raise SystemExit(f'scripts_gallery: {pages["id"]} names a script that is not a plain .py file: {name}')
                key, code = f'{pages["id"]}/{name}', archive.read(f'scripts/{name}')
                files[key] = code
                entries.append(entry(key, about, code, source='pages', pages=pages['name'], pages_id=pages['id'],
                                     author=pages['author'], blender=pages.get('blender'), license=pages.get('license')))
    for file in sorted(SOURCE.glob('*.py')):
        files[file.name] = file.read_bytes()
        entries.append(entry(file.name, about, files[file.name], source='community', pages='', pages_id=''))
    unknown = set(about) - set(files)
    if unknown:
        raise SystemExit(f'scripts_gallery: community-scripts/scripts.json names scripts that do not exist: {", ".join(sorted(unknown))}')
    files['scripts.json'] = (json.dumps(entries, indent=1, ensure_ascii=False) + '\n').encode('utf-8')
    return files


def main():
    files = gallery()
    now = {str(file.relative_to(OUT)): file.read_bytes() for file in OUT.rglob('*') if file.is_file()} if OUT.is_dir() else {}
    if now == files:
        print('scripts_gallery: the gallery is up to date')
        return
    if '--write' not in sys.argv:
        raise SystemExit('scripts_gallery: BananaDeck/scripts/ must be written again: run it with --write')
    for name in set(now) - set(files):
        (OUT / name).unlink()
    for name, content in files.items():
        (OUT / name).parent.mkdir(parents=True, exist_ok=True)
        (OUT / name).write_bytes(content)
    for folder in sorted((f for f in OUT.rglob('*') if f.is_dir()), reverse=True):
        if not any(folder.iterdir()):
            folder.rmdir()
    print(f'scripts_gallery: written {len(files) - 1} scripts')


if __name__ == '__main__':
    main()
