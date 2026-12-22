#!/usr/bin/env python3
"""Fills the cards of the community section of the website with the people who help.

    python3 scripts/people.py            # shows the cards it would write
    python3 scripts/people.py --write    # writes them in BananaDeck/index.html

The "Website" workflow runs it with --write on its own copy, just before it publishes: the cards
are never committed. They go between the `<!--people:a-->` and `<!--people:b-->` marks of the page,
one person out of two in each line. Every source is optional and a source that fails is skipped
with a warning: the site is published anyway, with the cards it has.

Sources:
  GitHub                            the contributors of the plugin's repository (no bots, not the
                                    owner). The repository is public: CONTRIBUTORS_TOKEN is only
                                    there so GitHub does not turn a busy address away, and
                                    CONTRIBUTORS_REPOSITORY names another repository
  scripts/helpers.txt               the people who help in another way (tutorials, translations,
                                    testing...), kept by hand: `Name | Role | GitHub login`
  scripts/supporters.txt            the people who gave on Buy me a coffee: nicknames kept by hand,
                                    one per line (Buy me a coffee has no API to read them from)
  PATREON_TOKEN                     Patreon: the active patrons of the campaign, by pseudonym only,
                                    read only when the variable is set

One person, one card: someone found in several sources, or written on several lines, has a single
card that names all they bring. Two entries are the same person when they share a name or a GitHub
login, whatever the capitals.

`scripts/people-hidden.txt` lists the names and GitHub logins that must never be shown.
"""
import html
import json
import os
import re
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PAGE = ROOT / 'BananaDeck' / 'index.html'
PHOTOS = ROOT / 'BananaDeck' / 'assets' / 'people'
HIDDEN = Path(__file__).with_name('people-hidden.txt')
SUPPORTERS = Path(__file__).with_name('supporters.txt')
HELPERS = Path(__file__).with_name('helpers.txt')

GITHUB = os.environ.get('GITHUB_API_URL', 'https://api.github.com')
PATREON = os.environ.get('PATREON_API_URL', 'https://www.patreon.com/api/oauth2/v2')
AGENT = 'BananaDeck-site'
MOST = 60  # people per source: the lines of cards must stay readable

# What the cards say under the names: the words of the open places, already translated.
CODE, COFFEE, PATRON = 'Code', 'Coffee', 'Patreon'
# Donations are hidden on the websites for now (see [data-give] in BananaDeck/style.css): no card for the
# people who gave. Set it back to True when the donation links are shown again.
DONATIONS = False
PERSON = 'M12 4a4 4 0 1 0 0 8a4 4 0 1 0 0-8zM4 20a8 8 0 0 1 16 0'  # a role the page has no drawing for
LOGIN = r'[A-Za-z0-9-]+'
ICONS = {
    COFFEE: 'M5 9h12v6a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5zM17 10h1.5a2.5 2.5 0 0 1 0 5H17M9 5V3M13 5V3',
    PATRON: 'M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.500a4 4 0 0 1 7 2.500c0 5.500-7 10-7 10z',
}


def get(url, token=None, raw=False):
    headers = {'User-Agent': AGENT, 'Accept': 'application/json'}
    if token:
        headers['Authorization'] = f'Bearer {token}'
    with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=20) as answer:
        return (answer.read(), answer.headers.get_content_type()) if raw else json.load(answer)


def photo(login, url, token=None):
    """Copies the GitHub photo of someone next to the page, which loads nothing from elsewhere."""
    try:
        data, kind = get(url, token, raw=True)
        ext = {'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif'}[kind]
        PHOTOS.mkdir(parents=True, exist_ok=True)
        (PHOTOS / f'gh-{login}.{ext}').write_bytes(data)
        return f'assets/people/gh-{login}.{ext}'
    except Exception as error:  # the card comes without a photo
        print(f'warning: no photo for {login}: {error}', file=sys.stderr)


def contributors(write):
    token = os.environ.get('CONTRIBUTORS_TOKEN')
    repository = os.environ.get('CONTRIBUTORS_REPOSITORY') or 'JaiPasDBlaZz/BananaDeck'
    owner = repository.split('/')[0].lower()
    people = []
    for one in get(f'{GITHUB}/repos/{repository}/contributors?per_page=100', token):
        login = one.get('login', '')
        if one.get('type') != 'User' or login.lower() == owner or not re.fullmatch(LOGIN, login):
            continue
        person = {'name': login, 'role': CODE, 'login': login}
        if write and one.get('avatar_url'):
            person['photo'] = photo(login, one['avatar_url'] + ('&' if '?' in one['avatar_url'] else '?') + 's=96', token)
        people.append(person)
    return people


def lines(file):
    """The lines of a list kept by hand, without the empty ones and the # comments."""
    if not file.exists():
        return []
    return [line.strip() for line in file.read_text(encoding='utf-8').splitlines() if line.strip() and not line.lstrip().startswith('#')]


def helpers(write):
    people = []
    for line in lines(HELPERS):
        name, role, login = ([part.strip() for part in line.split('|')] + ['', ''])[:3]
        if not name or not role or (login and not re.fullmatch(LOGIN, login)):
            print(f'warning: scripts/helpers.txt: "{line}" is not `Name | Role` or `Name | Role | GitHub login`', file=sys.stderr)
            continue
        person = {'name': name, 'role': ' '.join(role.split())[:40], 'by_hand': True}
        if login:
            person['login'] = login
            if write:
                person['photo'] = photo(login, f'https://github.com/{login}.png?size=96')
        people.append(person)
    return people


def coffees(_write):
    return [{'name': name, 'role': COFFEE} for name in lines(SUPPORTERS)]


def patrons(_write):
    token = os.environ.get('PATREON_TOKEN')
    if not token:
        return []
    people = []
    for campaign in get(f'{PATREON}/campaigns', token).get('data', []):
        # Never the full name: only the pseudonym a patron chose for their own Patreon page. Without one, no card.
        url = f'{PATREON}/campaigns/{campaign["id"]}/members?include=user&fields%5Bmember%5D=patron_status&fields%5Buser%5D=vanity&page%5Bcount%5D=200'
        while url and len(people) < MOST:
            page = get(url, token)
            names = {user.get('id'): (user.get('attributes') or {}).get('vanity') for user in page.get('included', []) if user.get('type') == 'user'}
            for one in page.get('data', []):
                user = ((one.get('relationships') or {}).get('user') or {}).get('data') or {}
                if (one.get('attributes') or {}).get('patron_status') == 'active_patron':
                    people.append({'name': names.get(user.get('id')) or '', 'role': PATRON})
            url = page.get('links', {}).get('next')
    return people


def gather(write):
    hidden = {line.lower() for line in lines(HIDDEN)}
    people, known = [], {}  # known: a name or a login, in small letters -> the card of that person
    for source in (contributors, helpers, coffees, patrons) if DONATIONS else (contributors, helpers):
        try:
            found = source(write)
        except Exception as error:
            print(f'warning: {source.__name__} skipped: {error}', file=sys.stderr)
            continue
        for person in found[:MOST]:
            name = ' '.join(person['name'].split())[:40]
            keys = {key.lower() for key in (name, person.get('login')) if key}
            if not re.search(r'\w', name) or keys & hidden:
                continue
            same = next((known[key] for key in keys if key in known), None)
            if same is None:
                same = {'name': name, 'roles': []}
                people.append(same)
            elif person.get('by_hand'):  # the name written by hand is the one the person chose
                same['name'] = name
            if person['role'] not in same['roles']:
                same['roles'].append(person['role'])
            if person.get('photo') and 'photo' not in same:
                same['photo'] = person['photo']
            for key in keys:
                known[key] = same
    return people


def drawings(page):
    """The drawing of each role, taken from the open places of the page ("You? Tutorials")."""
    return {role: path for path, role in re.findall(r'<li class="open"[^>]*><svg[^>]*><path d="([^"]+)"/></svg><span><strong>You\?</strong>([^<]+)</span>', page)}


def card(person, drawn):
    name, roles = html.escape(person['name']), person['roles']
    if 'photo' in person:
        picture = f'<img src="{person["photo"]}" alt="" width="44" height="44" loading="lazy">'
    else:
        picture = f'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="{ICONS.get(roles[0]) or drawn.get(roles[0]) or PERSON}"/></svg>'
    # Each role is a text of its own, so the French page finds its word. The name is not a word to translate.
    said = html.escape(roles[0]) if len(roles) == 1 else ', '.join(f'<span>{html.escape(role)}</span>' for role in roles)
    return f'<li class="fan">{picture}<span><strong data-i18n-off>{name}</strong>{said}</span></li>'


def main():
    write = '--write' in sys.argv[1:]
    people = gather(write)
    page = PAGE.read_text(encoding='utf-8')
    drawn = drawings(page)
    rows = {'a': ''.join(card(p, drawn) for p in people[0::2]), 'b': ''.join(card(p, drawn) for p in people[1::2])}
    for mark, cards in rows.items():
        page, count = re.subn(f'(<!--people:{mark}-->).*?(<!--/people:{mark}-->)', lambda m: m[1] + cards + m[2], page, flags=re.S)
        if count != 1:
            sys.exit(f'error: the mark <!--people:{mark}--> is not once in {PAGE}')
    print(f'{len(people)} people: ' + ', '.join(f'{p["name"]} ({", ".join(p["roles"])})' for p in people))
    if write:
        PAGE.write_text(page, encoding='utf-8')
    else:
        print(rows['a'], rows['b'], sep='\n')


if __name__ == '__main__':
    main()
