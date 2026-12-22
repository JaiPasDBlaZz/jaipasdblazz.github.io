# Community pages

Each `.streamDeckProfile` file here, or `.zip` of OpenDeck pages, is a set of pages shown on the
[Pages](https://jaipasdblazz.github.io/BananaDeck/pages.html) page of the website, with a picture
of its keys. Visitors find them by words, by Stream Deck model and by kind of work (modeling,
sculpt and paint, Grease Pencil, nodes, animation, image and video, other editors): the kind comes
from the number of each page, which is the mode or the editor it is shown for.

A file with five pages or more is shown as a **complete profile**: visitors can ask for those only,
or for single pages only.

## Sharing your pages

You do not need Git, and you do not need to code.

1. In Blender, open **Edit ▸ Preferences ▸ Add-ons ▸ BananaDeck**.
2. Click **Share pages with the community** and pick the profile.
3. Choose the pages, give them a name, your name and a short description. **Format** is the kind
   of file: for the Stream Deck app (`.streamDeckProfile`) or for OpenDeck (`.zip`). Both are
   accepted here, and the website offers your pages for both apps. Then save the file.
4. Post the file on the [BananaDeck Discord](https://discord.gg/JpmWuTXefY).

The window tells you what leaves your computer:

- the Python files run by your **Run custom script** keys go in the file, and everyone can read
  them;
- the path of those files does not, so your user name stays with you;
- a key that still holds a path of your computer, or uses an asset of your own library, is counted,
  so you can change it first.

By proposing pages, you say that you made them and share them under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/): anyone can use and change them, and must
name you.

## Installing pages

The website offers each file twice: the `.streamDeckProfile` itself, and a `.zip` for OpenDeck that
holds the pages as OpenDeck keeps them, to unzip in `profiles/<your Stream Deck>/` of its folder
while it is closed. Visitors on Linux get the OpenDeck one first. Pages that run scripts are for
the add-on in both formats: their `.zip` also holds `bananadeck.json` and the scripts.

The add-on installs both files in both apps: download one, then in the add-on preferences click **Install pages someone
shared**. You see who made the pages and what their keys do, and you choose the pages and where
they go. If they run scripts, Blender shows their code first and installs them only if you check
**I have read these scripts: install them**.

## What we check before pages go on the website

- The file was made with **Share pages with the community**, in either format: it has an author
  and the CC BY 4.0 license. A zip of OpenDeck pages made another way has none and is refused.
- Its keys only use BananaDeck (`cargo run --manifest-path gallery/Cargo.toml` stops otherwise).
- Every script is read, line by line. A script that does more than what its key says, reaches the
  network, or touches files outside Blender is refused.
- The keys do what their names say, with the default Blender keymap unless the description says
  otherwise.

## Adding them (maintainers)

1. Put the file in `pages/`, named in lower case with `-` between words.
2. Run `cargo run --manifest-path gallery/Cargo.toml`: it writes the copy, the same pages for OpenDeck
   (`<name>-opendeck.zip`, with the scripts if they run some), the pictures and `pages.json` in `BananaDeck/pages/`.
   For a zip of OpenDeck pages (`<name>.zip` or `<name>-opendeck.zip`), the `.streamDeckProfile` is
   made from it.
3. Add the French words of the description to `BananaDeck/lang/fr.json`: the English text, then
   its translation. If the pages run scripts, give each one its line in
   `community-scripts/scripts.json` (see [its README](../community-scripts/README.md)) and run
   `python3 scripts/scripts_gallery.py --write`.
4. Run `python3 scripts/gallery_html.py --write`: it stops if the French words are missing, or if
   the pages are not there for both apps (`.streamDeckProfile` and OpenDeck `.zip`). Then
   `python3 scripts/french.py --write`.
5. Run `cargo test --manifest-path gallery/Cargo.toml`, look at the page, and commit `pages/` and `BananaDeck/` together.

## Removing pages

The author can ask for it at any time, on Discord. Delete the file, run
`cargo run --manifest-path gallery/Cargo.toml` again and commit.
