# Community scripts

The [Scripts](https://jaipasdblazz.github.io/BananaDeck/scripts.html) page of the website shows
Python scripts for Blender, with their code: visitors read them, copy them or download them. They
run from a **Run custom script** key of BananaDeck, or on their own from the Text Editor of
Blender.

Two kinds of scripts are shown:

- the scripts the [shared pages](../pages/README.md) run, taken from their files: nothing to add
  here but their words (see below);
- the scripts of the community: each `.py` file of this folder.

## Sharing your script

You do not need Git.

1. Write one `.py` file that does one thing. Start it with a comment that says what.
2. Try it from a **Run custom script** key, in the mode it is made for.
3. Post the file on the [BananaDeck Discord](https://discord.gg/JpmWuTXefY), with the name you
   want on its card and a sentence that says what it does.

By proposing a script, you say that you wrote it and share it under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/): anyone can use and change it, and must
name you.

## What we check before a script goes on the website

- It is read, line by line.
- It does what its name and its description say, and nothing more.
- It does not reach the network, and does not touch files outside Blender.
- It runs on the Blender version its card names.

## Adding one (maintainers)

1. Put the file in this folder, named in lower case with `_` between words.
2. Add its line to `scripts.json`. The key is the name of the file:

   ```json
   "origin_to_bottom.py": {
    "name": "Origin to bottom",
    "description": "Moves the origin of each selected mesh to the bottom of its bounding box.",
    "author": "Their name",
    "blender": "5.3"
   }
   ```

   `license` is CC BY 4.0 unless the line says otherwise. `"alone": false` marks a script that
   only works from a BananaDeck key.
3. Add the French words of its name and its description to `BananaDeck/lang/fr.json`.
4. Run `python3 scripts/scripts_gallery.py --write`, then `python3 scripts/gallery_html.py --write`
   and `python3 scripts/french.py --write`, look at the page, and commit this folder and
   `BananaDeck/` together.

## Scripts of shared pages

When shared pages run scripts, `scripts_gallery.py` stops until each one has a line in
`scripts.json`, under `<name of the pages>/<file>`, with a `name` and a `description`: the author,
the Blender version and the license are those of the pages.

## Removing a script

The author can ask for it at any time, on Discord. Delete the file and its line, run the three
commands again and commit.
