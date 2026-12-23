# BananaDeck and BlueBerry websites

The websites of [BananaDeck](https://github.com/JaiPasDBlaZz/BananaDeck), the Stream Deck plugin for
Blender, and of [BlueBerry](https://github.com/JaiPasDBlaZz/BlueBerry), the add-on it talks
to, with everything that exists only for them. Their repositories hold the plugin and the add-on
alone.

| Path | Role |
|---|---|
| `BananaDeck/` | the BananaDeck website, published as it is at <https://jaipasdblazz.github.io/BananaDeck/> |
| `BananaDeck/downloads/` | the files of version 0.1.0, kept for the links of that time; the pages link to the GitHub releases |
| `BananaDeck/packs/`, `BananaDeck/pages/` | galleries of icon packs and of shared pages, written by `gallery/` |
| `BlueBerry/` | the BlueBerry website, published as it is at <https://jaipasdblazz.github.io/BlueBerry/> |
| `packs/` | icon packs of the community, see [packs/README.md](packs/README.md) |
| `pages/` | pages shared by the community, see [pages/README.md](pages/README.md) |
| `community-scripts/` | Python scripts shared by the community, and the words shown for every script, see [community-scripts/README.md](community-scripts/README.md) |
| `BananaDeck/scripts/` | gallery of the scripts, those of the shared pages and those of the community, written by `scripts/scripts_gallery.py` |
| `gallery/` | builds the galleries from `packs/`, `pages/` and the packs that come with the plugin |
| `scripts/people.py` | writes the contributors and the supporters on the community cards of BananaDeck |
| `scripts/scripts_gallery.py` | builds the gallery of the Scripts page from the shared pages and `community-scripts/` |
| `scripts/gallery_html.py` | writes the cards of the galleries in `packs.html`, `pages.html` and `scripts.html`, for search engines and visitors without scripts |
| `scripts/french.py` | writes the French copies of the BananaDeck pages in `BananaDeck/fr/`, from `BananaDeck/lang/fr.json` |
| `scripts/stamp.py` | marks the scripts and style sheets of the published pages with their content, so a browser never pairs a new page with an old script |
| `scripts/sitemap.py` | writes the sitemap of both sites when they are published |
| `scripts/search_data.py` | writes in the published pages the data search engines read from their text: the questions (FAQPage) and the breadcrumb |
| `scripts/check.py` | checks the links and the HTML of both sites; the workflow publishes nothing when it finds an error |
| `root/` | the files at the root of the address: the page that sends the visitor to BananaDeck, `robots.txt`, `llms.txt` (the sites summed up for assistants) and the IndexNow key (`<key>.txt`) |
| `.github/workflows/site.yml` | publishes both sites on GitHub Pages |

## Changing a site

The pages are static: edit the files of its folder. The BananaDeck pages are in English and
`BananaDeck/lang/fr.json` holds their French words: when you change a text, change its line there
too. Then run `python3 scripts/french.py --write`: it writes the French pages of `BananaDeck/fr/`,
which have their own address (the workflow runs it too before it publishes). The BlueBerry pages sum up the `.md` files of the `docs/` folder of its repository, which
stay the reference: change them together. To look at a site:

```bash
python3 -m http.server --directory BananaDeck 8000
```

## Publishing

GitHub takes the address of a site from the name of its repository: this one is named
`jaipasdblazz.github.io`, which serves the root of that address, so each folder is a site.

`.github/workflows/site.yml` publishes on a push to `main` that changes a site, and by hand from
the Actions tab. Nothing else starts it: new contributors show up at the next publication. Pages must be set to “GitHub Actions” in the settings of
the repository. Just before, `scripts/people.py` writes the cards of the people who help in its own
copy of the page: they are never committed. The people who gave on Buy me a
coffee are kept by hand, one nickname per line, in `scripts/supporters.txt`: add a line, push, and
the card is on the site. The people who help in another way (tutorials, translations, testing…)
are kept by hand too, in `scripts/helpers.txt`: `Name | Role`, and a GitHub login after a third
`|` for the photo of the profile. One person has one card: someone who is in several lists, or on
several lines, gets a single card that names all they bring. `scripts/people-hidden.txt` lists the
people who asked not to be shown.

The contributors of the plugin are read from its public repository, with the token of the run. Its
secrets are optional:

- `CONTRIBUTORS_TOKEN`: another token to read the contributors with, when the one of the run is not enough;
- `PATREON_TOKEN`: Patreon, whose people are left out without it.

Last, `scripts/check.py` reads every page that is about to be published: a link, an image or an
anchor that names something the site does not have, or a page that is not sound HTML, and nothing
is published. An outside address that answers “not found” stops it too; one that does not answer
is only a warning. Run it before a push:

```bash
python3 scripts/check.py --online
```

## Galleries

The keys of the galleries are drawn by the code of the plugin, so its repository must be checked
out next to this one (`../BananaDeck`). After adding or removing a pack or shared pages:

```bash
cargo run --manifest-path gallery/Cargo.toml    # writes BananaDeck/packs/ and BananaDeck/pages/
cargo test --manifest-path gallery/Cargo.toml   # the galleries match their sources
python3 scripts/scripts_gallery.py --write      # the scripts of the pages and of the community, in BananaDeck/scripts/
python3 scripts/gallery_html.py --write         # the cards in the HTML of the three pages
```

Run both again when the built-in icons of the plugin change.

`gallery_html.py` stops, here and in the workflow that publishes, when a pack, shared pages or a
script has a description without French words in `BananaDeck/lang/fr.json`, or when shared pages
lack their file for one of the two apps (the Elgato one and OpenDeck).

## Downloads

The download links of the pages point to the latest GitHub release of each repository:

- `https://github.com/JaiPasDBlaZz/BananaDeck/releases/latest/download/BananaDeck-addon.zip`
- `https://github.com/JaiPasDBlaZz/BlueBerry/releases/latest/download/BlueBerry.zip`
- `https://github.com/JaiPasDBlaZz/BananaDeck/releases/latest/download/jaipasdblazz.banana-deck.streamDeckPlugin`

A new release is served at once, with nothing to copy or publish here. That is why the pages name
no version and give round sizes. The files in `BananaDeck/downloads/` and `BlueBerry/downloads/`
are those of 0.1.0, kept for the links written before.

## License of the images and models

The images and the 3D models made for the two websites are by JaiPasDBlaZz.

The logos, the images of the pages and the 3D models belong to JaiPasDBlaZz and are not free: all
rights reserved, see [LICENSE-ARTWORK.txt](LICENSE-ARTWORK.txt).

- **Logos**: `BananaDeck/favicon.svg`, `BananaDeck/assets/icon-180.png`, `BananaDeck/blueberry.svg`,
  `BlueBerry/favicon.svg` and `BlueBerry/bananadeck.svg`.
- **Images of the pages**: `BananaDeck/assets/share.png`, `BlueBerry/share.png` and
  `BananaDeck/assets/poster.webp`.
- **3D models**: `BananaDeck/assets/banana.glb` and `BananaDeck/assets/desk.glb`.

**The Bold icon pack**, `packs/bold/`, is in the public domain: CC0 1.0 Universal, see
[LICENSE-CC0.txt](LICENSE-CC0.txt). Its `pack.json` says CC BY 4.0, the license every pack of the
gallery carries: CC0 comes on top of it.

Everything else stays under the [LICENSE](LICENSE) of the repository, or under the license written
next to it: fonts, libraries, and the packs and pages shared by other people (CC BY 4.0). The
pictures of people in `BananaDeck/assets/people/` belong to them.
