# Community icon packs

Each folder here is an icon pack shown on the
[Icon packs page](https://jaipasdblazz.github.io/BananaDeck/packs.html) of the website. The page is
built from these folders and from the packs that come with the plugin.

To make a pack, see [ICON_PACKS.md](../ICON_PACKS.md).

## Proposing a pack

You do not need Git. Make the `.zip` with **Plugin settings ▸ Icon pack ▸ Share this pack**, then
post it on the [BananaDeck Discord](https://discord.gg/JpmWuTXefY).

If you use Git, a pull request that adds `packs/<your-pack>/` works too.

By proposing a pack, you say that:

- you drew its images, or their license lets you share them under CC BY 4.0;
- the pack is shared under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/): anyone can use
  and change it, and must name you. `pack.json` holds your name and this license.

## What we check before a pack goes on the page

- It loads without a file left out (`cargo run --manifest-path gallery/Cargo.toml` stops otherwise).
- `pack.json` has a name, an author and `"license": "CC BY 4.0"`.
- The icons can be read on a real key, and say what the key does.
- Nothing in it is a logo or a drawing owned by someone else, and nothing is offensive.

A pack is only images: the plugin never runs anything from it, and keeps only the drawing parts of
an SVG.

## Adding it (maintainers)

1. Unzip the pack in `packs/<id>/`, the folder named like the `.zip`.
2. Run `cargo run --manifest-path gallery/Cargo.toml`: it writes the `.zip`, the six preview keys and
   `packs.json` in `BananaDeck/packs/`.
3. Run `cargo test --manifest-path gallery/Cargo.toml`, look at the page, and commit `packs/` and `BananaDeck/packs/` together.

## Removing a pack

The author can ask for it at any time, on Discord. Delete its folder, run
`cargo run --manifest-path gallery/Cargo.toml` again and commit.
