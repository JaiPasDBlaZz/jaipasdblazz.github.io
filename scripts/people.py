#!/usr/bin/env python3
"""Fills the cards of the community section of the website with the people who help.

    python3 scripts/people.py            # shows the cards it would write
    python3 scripts/people.py --write    # writes them in BananaDeck/index.html

The "Website" workflow runs it with --write on its own copy, just before it publishes: the cards
are never committed. They go between the `<!--people:a-->` and `<!--people:b-->` marks of the page,
one person out of two in each line. Every source is optional and a source that fails is skipped
with a warning: the site is published anyway, with the cards it has.

Sources:
  scripts/supporters.txt            the people who gave on Buy me a coffee: nicknames kept by hand,
                                    one per line (Buy me a coffee has no API to read them from)
  CONTRIBUTORS_TOKEN                the contributors of the plugin's repository (no bots, not the
                                    owner); CONTRIBUTORS_REPOSITORY names another repository
  PATREON_TOKEN                     Patreon: the active patrons of the campaign, by pseudonym only
The last two are read only when their variable is set.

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

GITHUB = os.environ.get('GITHUB_API_URL', 'https://api.github.com')
PATREON = os.environ.get('PATREON_API_URL', 'https://www.patreon.com/api/oauth2/v2')
AGENT = 'BananaDeck-site'
MOST = 60  # people per source: the lines of cards must stay readable

# What the cards say under the names: the words of the open places, already translated.
CODE, COFFEE, PATRON = 'Code', 'Coffee', 'Patreon'
# Donations are hidden on the websites for now (see [data-give] in BananaDeck/style.css): no card for the
# people who gave. Set it back to True when the donation links are shown again.
DONATIONS = False
ICONS = {
    COFFEE: 'M5 9h12v6a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5zM17 10h1.5a2.5 2.5 0 0 1 0 5H17M9 5V3M13 5V3',
    PATRON: 'M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.500a4 4 0 0 1 7 2.500c0 5.500-7 10-7 10z',
}


def get(url, token, raw=False):
    request = urllib.request.Request(url, headers={'Authorization': f'Bearer {token}', 'User-Agent': AGENT, 'Accept': 'application/json'})
    with urllib.request.urlopen(request, timeout=20) as answer:
        return (answer.read(), answer.headers.get_content_type()) if raw else json.load(answer)


def contributors(write):
    token = os.environ.get('CONTRIBUTORS_TOKEN')
    repository = os.environ.get('CONTRIBUTORS_REPOSITORY') or 'JaiPasDBlaZz/BananaDeck'
    if not token:
        return []
    owner = repository.split('/')[0].lower()
    people = []
    for one in get(f'{GITHUB}/repos/{repository}/contributors?per_page=100', token):
        login = one.get('login', '')
        if one.get('type') != 'User' or login.lower() == owner or not re.fullmatch(r'[A-Za-z0-9-]+', login):
            continue
        person = {'name': login, 'role': CODE, 'key': login}
        if write and one.get('avatar_url'):  # the photo is copied: the page loads nothing from elsewhere
            try:
                data, kind = get(one['avatar_url'] + ('&' if '?' in one['avatar_url'] else '?') + 's=96', token, raw=True)
                ext = {'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif'}[kind]
                (PHOTOS / f'gh-{login}.{ext}').write_bytes(data)
                person['photo'] = f'assets/people/gh-{login}.{ext}'
            except Exception as error:  # the card comes without a photo
                print(f'warning: no photo for {login}: {error}', file=sys.stderr)
        people.append(person)
    return people


def lines(file):
    """The lines of a list kept by hand, without the empty ones and the # comments."""
    if not file.exists():
        return []
    return [line.strip() for line in file.read_text(encoding='utf-8').splitlines() if line.strip() and not line.lstrip().startswith('#')]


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
    people, seen = [], set()
    for source in (contributors, coffees, patrons) if DONATIONS else (contributors,):
        try:
            found = source(write)
        except Exception as error:
            print(f'warning: {source.__name__} skipped: {error}', file=sys.stderr)
            continue
        for person in found[:MOST]:
            name = person['name'] = ' '.join(person['name'].split())[:40]
            key = name.lower()
            if not re.search(r'\w', name) or key in hidden or person.get('key', '').lower() in hidden or (key, person['role']) in seen:
                continue
            seen.add((key, person['role']))
            people.append(person)
    return people


def card(person):
    name, role = html.escape(person['name']), person['role']
    if 'photo' in person:
        picture = f'<img src="{person["photo"]}" alt="" width="44" height="44" loading="lazy">'
    elif role in ICONS:
        picture = f'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="{ICONS[role]}"/></svg>'
    else:
        picture = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"/></svg>'
    # The name is not a word to translate.
    return f'<li class="fan">{picture}<span><strong data-i18n-off>{name}</strong>{role}</span></li>'


def main():
    write = '--write' in sys.argv[1:]
    people = gather(write)
    rows = {'a': ''.join(card(p) for p in people[0::2]), 'b': ''.join(card(p) for p in people[1::2])}
    page = PAGE.read_text(encoding='utf-8')
    for mark, cards in rows.items():
        page, count = re.subn(f'(<!--people:{mark}-->).*?(<!--/people:{mark}-->)', lambda m: m[1] + cards + m[2], page, flags=re.S)
        if count != 1:
            sys.exit(f'error: the mark <!--people:{mark}--> is not once in {PAGE}')
    print(f'{len(people)} people: ' + ', '.join(f'{p["name"]} ({p["role"]})' for p in people))
    if write:
        PAGE.write_text(page, encoding='utf-8')
    else:
        print(rows['a'], rows['b'], sep='\n')


if __name__ == '__main__':
    main()
