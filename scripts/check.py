#!/usr/bin/env python3
"""Checks the links and the HTML of the websites before they are published.

    python3 scripts/check.py                       # puts the sites together in a temporary folder and checks them
    python3 scripts/check.py --online              # also asks every outside address whether it answers
    python3 scripts/check.py _published --online   # checks a folder already put together (the workflow)

The "Website" workflow runs it on what it is about to publish: one error and nothing is published.

Errors, which stop the publication:
  - a page that is not sound HTML: no doctype, no <title>, no lang, a tag closed that was not
    open or left open, the same id twice, an <img> without alt;
  - a link, an image, a script, a style sheet or a `url()` of a style sheet that names a file
    the site does not have;
  - a link to an anchor (#name) that its page does not have;
  - a link to a file of this repository on GitHub that the repository does not have;
  - with --online, an outside address that answers "not found" (404 or 410).

Warnings, which stop nothing: with --online, an outside address that does not answer, or answers
anything else than a page (some sites turn robots away, and a site that is down for an hour must
not keep ours from being published).
"""
import re
import shutil
import sys
import tempfile
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITES = ('BananaDeck', 'BlueBerry')
AT_ROOT = tuple(sorted(file.name for file in (ROOT / 'root').iterdir()))  # the files of root/
ADDRESS = 'https://jaipasdblazz.github.io/'
# A link to a file of this repository on GitHub is looked for here: the push that publishes the
# page is also the one that brings the file, and before it GitHub would answer "not found".
REPOSITORY = re.compile(r'https://github\.com/JaiPasDBlaZz/jaipasdblazz\.github\.io/(?:tree|blob)/main/([^?#]+)')
AGENT = 'Mozilla/5.0 (compatible; BananaDeck-site-check)'

VOID = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'}
# Tags HTML closes by itself: when one of these opens, or when their parent closes.
IMPLIED = {'p', 'li', 'dt', 'dd', 'option', 'optgroup', 'tr', 'td', 'th', 'thead', 'tbody', 'tfoot', 'colgroup', 'caption'}
FOREIGN = {'svg', 'math'}  # inside, tags follow the rules of XML: `<path/>` closes itself
LINKS = {'href', 'src', 'poster', 'data-src'}


class Page(HTMLParser):
    """Reads one page: what is wrong with its HTML, the ids it has, the addresses it names."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.errors, self.ids, self.links = [], set(), []
        self.open, self.foreign = [], 0
        self.doctype = self.title = self.lang = False
        self.base = None

    def wrong(self, text):
        self.errors.append(f'line {self.getpos()[0]}: {text}')

    def handle_decl(self, decl):
        self.doctype = self.doctype or decl.lower().startswith('doctype html')

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'html':
            self.lang = bool(attrs.get('lang'))
        if tag == 'title' and not self.foreign:
            self.title = True
        if tag == 'base' and attrs.get('href'):
            self.base = attrs['href']
        if tag == 'img' and 'alt' not in attrs:
            self.wrong(f'<img src="{attrs.get("src", "")}"> has no alt')
        for name in ('id', 'name') if tag == 'a' else ('id',):
            one = attrs.get(name)
            if one and name == 'id' and one in self.ids:
                self.wrong(f'the id "{one}" is there twice')
            if one:
                self.ids.add(one)
        for name, value in attrs.items():
            if value and (name in LINKS or (name == 'content' and attrs.get('property') in ('og:image', 'og:url'))) and tag != 'base':
                self.links.append((self.getpos()[0], value.strip()))
            if value and name in ('srcset', 'imagesrcset'):
                self.links += [(self.getpos()[0], one.split()[0]) for one in value.split(',') if one.split()]
        if tag in VOID and not self.foreign:
            return
        if not self.foreign and tag in IMPLIED and self.open and self.open[-1] in IMPLIED:
            self.close_implied(tag)
        self.open.append(tag)
        self.foreign += tag in FOREIGN

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if self.foreign and tag not in FOREIGN:
            self.open.pop()

    def close_implied(self, tag):
        """`<li>` after `<li>`, `<td>` after `<td>`: the one before is closed."""
        rows = {'tr': {'td', 'th', 'tr'}, 'td': {'td', 'th'}, 'th': {'td', 'th'}, 'dt': {'dt', 'dd'}, 'dd': {'dt', 'dd'},
                'thead': {'caption', 'colgroup'}, 'tbody': {'thead', 'tr', 'td', 'th', 'caption', 'colgroup', 'tbody'},
                'tfoot': {'tbody', 'tr', 'td', 'th'}, 'optgroup': {'option', 'optgroup'}}
        closes = rows.get(tag, {tag})
        while self.open and self.open[-1] in closes:
            self.open.pop()

    def handle_endtag(self, tag):
        if tag in VOID and not self.foreign:
            return
        if tag not in self.open:
            self.wrong(f'</{tag}> closes a tag that is not open')
            return
        while self.open:
            last = self.open.pop()
            self.foreign -= last in FOREIGN
            if last == tag:
                return
            if last not in IMPLIED or self.foreign:
                self.wrong(f'<{last}> is still open when </{tag}> comes')

    def close(self):
        super().close()
        for tag in self.open:
            if tag not in IMPLIED and tag not in ('html', 'body'):
                self.errors.append(f'<{tag}> is never closed')
        for there, what in ((self.doctype, 'no <!DOCTYPE html>'), (self.title, 'no <title>'), (self.lang, 'no lang on <html>')):
            if not there:
                self.errors.append(what)


def put_together(folder):
    """The sites as the workflow lays them out, without what it writes at the last minute."""
    for site in SITES:
        shutil.copytree(ROOT / site, folder / site)
    for name in AT_ROOT:
        shutil.copy(ROOT / 'root' / name, folder / name)


def target(root, page, base, address):
    """The file an address of the site names, and its anchor."""
    parts = urllib.parse.urlsplit(address)
    path = urllib.parse.unquote(parts.path)
    if path.startswith('/'):
        file = root / path.lstrip('/')
    elif path:
        file = (page.parent / (base or '') / path)
    elif base and not parts.fragment:
        file = page.parent / base
    else:
        file = page  # "#name" and "?x=1" stay on the page (scripts/french.py writes the anchors in full)
    file = Path(*file.parts)
    try:
        file = file.resolve()
        file.relative_to(root)
    except ValueError:
        return None, parts.fragment
    if file.is_dir():
        file = file / 'index.html'
    return file, urllib.parse.unquote(parts.fragment)


def ask(address):
    """What an outside address answers: None when all is well, else (stops the publication, why)."""
    for method in ('HEAD', 'GET'):
        request = urllib.request.Request(address, method=method, headers={'User-Agent': AGENT, 'Accept': '*/*'})
        try:
            with urllib.request.urlopen(request, timeout=20):
                return None
        except urllib.error.HTTPError as error:
            if error.code in (404, 410) and method == 'GET':
                return True, f'answers {error.code}'
            why = f'answers {error.code}'
        except Exception as error:  # no network, no such host, too slow
            why = str(getattr(error, 'reason', error)) or type(error).__name__
    return False, why


def check(root, online):
    errors, warnings, outside, pages = [], [], {}, {}
    files = sorted(root.rglob('*.html'))
    for file in files:
        page = Page()
        page.feed(file.read_text(encoding='utf-8'))
        page.close()
        pages[file] = page
        errors += [f'{file.relative_to(root)}: {error}' for error in page.errors]

    def local(file, line, address, base=None):
        name = f'{file.relative_to(root)}: line {line}'
        if address.startswith(ADDRESS):  # the site names itself in full: canonical, og:url, hreflang
            address = '/' + address[len(ADDRESS):]
        ours = REPOSITORY.match(address)
        if ours:
            if not (ROOT / urllib.parse.unquote(ours[1])).exists():
                errors.append(f'{name}: "{address}" names a file that this repository does not have')
            return
        scheme = urllib.parse.urlsplit(address).scheme
        if scheme in ('http', 'https') or address.startswith('//'):
            outside.setdefault(address.split('#')[0], name)
            return
        if scheme:  # mailto:, data:, javascript:
            return
        found, anchor = target(root, file, base, address)
        if found is None:
            errors.append(f'{name}: "{address}" leaves the site')
        elif not found.is_file():
            errors.append(f'{name}: "{address}" names a file that does not exist')
        elif anchor and found in pages and anchor not in pages[found].ids:
            errors.append(f'{name}: "{address}" names an anchor that {found.relative_to(root)} does not have')

    for file, page in pages.items():
        for line, address in page.links:
            local(file, line, address, page.base)
    for sheet in sorted(root.rglob('*.css')):
        text = re.sub(r'/\*.*?\*/', lambda m: '\n' * m[0].count('\n'), sheet.read_text(encoding='utf-8'), flags=re.S)
        for found in re.finditer(r'url\(\s*["\']?([^"\')]+)["\']?\s*\)', text):
            local(sheet, text.count('\n', 0, found.start()) + 1, found[1].strip())

    if online:
        with ThreadPoolExecutor(8) as pool:
            for address, answer in zip(outside, pool.map(ask, outside)):
                if answer:
                    (errors if answer[0] else warnings).append(f'{outside[address]}: {address} {answer[1]}')
    return errors, warnings, len(files), len(outside)


def main():
    arguments = [one for one in sys.argv[1:] if not one.startswith('--')]
    online = '--online' in sys.argv[1:]
    if len(arguments) > 1 or set(sys.argv[1:]) - set(arguments) - {'--online'}:
        raise SystemExit(__doc__)
    with tempfile.TemporaryDirectory() as temporary:
        if arguments:
            root = Path(arguments[0]).resolve()
            if not root.is_dir():
                raise SystemExit(f'check: {arguments[0]} is not a folder')
        else:
            root = Path(temporary).resolve() / 'site'
            put_together(root)
        errors, warnings, pages, outside = check(root, online)
    for warning in warnings:
        print(f'warning: {warning}', file=sys.stderr)
    for error in errors:
        print(f'error: {error}', file=sys.stderr)
    asked = f'{outside} outside addresses ' + ('asked' if online else 'not asked (--online)')
    print(f'check: {pages} pages, {asked}, {len(errors)} errors, {len(warnings)} warnings')
    if errors:
        raise SystemExit(1)


if __name__ == '__main__':
    main()
