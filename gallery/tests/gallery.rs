//! The gallery of icon packs of the website (`BananaDeck/packs/`) must match its sources:
//! `cargo run --manifest-path gallery/Cargo.toml` writes it.

use std::path::Path;

use banana_deck::packs;

/// The repository: this crate is in its `gallery/` folder.
const ROOT: &str = concat!(env!("CARGO_MANIFEST_DIR"), "/..");

#[test]
fn every_pack_of_the_gallery_can_be_installed() {
	let gallery = Path::new(ROOT).join("BananaDeck/packs");
	let list = std::fs::read_to_string(gallery.join("packs.json")).expect("BananaDeck/packs/packs.json");
	let list: Vec<serde_json::Value> = serde_json::from_str(&list).unwrap();
	assert!(!list.is_empty());
	for entry in &list {
		let id = entry["id"].as_str().unwrap();
		let file = gallery.join(entry["file"].as_str().unwrap());
		let pack = packs::load(&file).unwrap_or_else(|error| panic!("{id}: {error:#}"));
		assert!(pack.problems.is_empty(), "{id}: {:?}", pack.problems);
		assert_eq!(pack.count() as u64, entry["icons"].as_u64().unwrap(), "{id}");
		assert_eq!(pack.name, entry["name"].as_str().unwrap(), "{id}");
		assert!(!pack.author.is_empty(), "{id}: no author");
		assert_eq!(pack.license, "CC BY 4.0", "{id}");
		assert_eq!(
			std::fs::metadata(&file).unwrap().len(),
			entry["size"].as_u64().unwrap(),
			"{id}"
		);
		for n in 1..=6 {
			let key = std::fs::read_to_string(gallery.join(id).join(format!("{n}.svg"))).unwrap_or_default();
			assert!(key.starts_with("<svg"), "{id}: preview {n} missing");
		}
	}
}

#[test]
fn every_shared_file_of_the_gallery_is_the_one_proposed() {
	let root = Path::new(ROOT);
	let gallery = root.join("BananaDeck/pages");
	let list = std::fs::read_to_string(gallery.join("pages.json")).expect("BananaDeck/pages/pages.json");
	let list: Vec<serde_json::Value> = serde_json::from_str(&list).unwrap();
	let sources: Vec<_> = std::fs::read_dir(root.join("pages"))
		.unwrap()
		.flatten()
		.map(|entry| entry.path())
		.filter(|path| path.extension().is_some_and(|e| e == "streamDeckProfile" || e == "zip"))
		.collect();
	assert_eq!(sources.len(), list.len(), "run `cargo run --example build_gallery`");
	for entry in &list {
		let id = entry["id"].as_str().unwrap();
		let file = entry["file"].as_str().unwrap();
		let copy = std::fs::read(gallery.join(file)).expect("build the gallery again");
		match std::fs::read(root.join("pages").join(file)) {
			Ok(source) => assert_eq!(source, copy, "{id}: build the gallery again"),
			// Shared as a zip of OpenDeck pages: the file of the gallery is made from it.
			Err(_) => {
				let made_from = [format!("{id}.zip"), format!("{id}-opendeck.zip")];
				assert!(
					made_from.iter().any(|name| root.join("pages").join(name).is_file()),
					"{id}: no source in pages/"
				);
				let mut profile = zip::ZipArchive::new(std::io::Cursor::new(copy)).unwrap();
				assert!(
					profile.by_name("bananadeck.json").is_ok(),
					"{id}: build the gallery again"
				);
			}
		}
		assert!(!entry["author"].as_str().unwrap().is_empty(), "{id}: no author");
		assert_eq!(entry["license"], "CC BY 4.0", "{id}");
		let pages = entry["pages"].as_array().unwrap();
		assert!(!pages.is_empty(), "{id}");
		// What the website filters by.
		let decks = ["XL", "Standard", "Plus", "Neo", "Mini"];
		assert!(
			decks.contains(&entry["deck"].as_str().unwrap()),
			"{id}: {}",
			entry["deck"]
		);
		// The same pages for OpenDeck. Those that run scripts come with them, for the add-on.
		{
			let scripts = entry["scripts"].as_u64().unwrap() as usize;
			let archive = gallery.join(entry["opendeck"]["file"].as_str().expect("build the gallery again"));
			let mut zip = zip::ZipArchive::new(std::fs::File::open(archive).unwrap()).unwrap();
			let with = if scripts > 0 { scripts + 1 } else { 0 };
			assert_eq!(zip.len(), pages.len() + with, "{id}: one file per page");
			let folder = entry["opendeck"]["folder"].as_str().unwrap();
			let names: Vec<String> = (0..zip.len())
				.map(|index| zip.by_index(index).unwrap().name().unwrap().into_owned())
				.collect();
			if scripts > 0 {
				assert!(
					zip.by_name("bananadeck.json").is_ok(),
					"{id}: no bananadeck.json for OpenDeck"
				);
				let sources = names.iter().filter(|name| name.starts_with("scripts/")).count();
				assert_eq!(sources, scripts, "{id}: scripts missing for OpenDeck");
			}
			for page in pages {
				let start = format!("{folder}/{}", page["number"]);
				let name = names
					.iter()
					.find(|name| {
						name.strip_prefix(&start)
							.is_some_and(|rest| rest.starts_with([' ', '.']))
					})
					.unwrap_or_else(|| panic!("{id}: page {} missing for OpenDeck", page["number"]));
				let content: serde_json::Value = serde_json::from_reader(zip.by_name(name).unwrap()).unwrap();
				let placed = ["keys", "sliders"]
					.iter()
					.flat_map(|kind| content[kind].as_array().unwrap())
					.filter(|key| !key.is_null())
					.count() as u64;
				assert_eq!(placed, page["keys"].as_u64().unwrap(), "{id}: {name}");
			}
		}
		for page in pages {
			assert!(
				page["kind"].as_str().is_some_and(|kind| !kind.is_empty()),
				"{id}: build the gallery again"
			);
			let picture = gallery.join(id).join(format!("{}.svg", page["number"]));
			let picture = std::fs::read_to_string(picture).unwrap_or_default();
			assert!(
				picture.starts_with("<svg"),
				"{id}: picture of page {} missing",
				page["number"]
			);
			assert_eq!(
				picture.matches("<svg x=").count() as u64,
				page["keys"].as_u64().unwrap(),
				"{id}"
			);
		}
	}
}

#[test]
fn the_gallery_shows_every_source_pack() {
	let root = Path::new(ROOT);
	let plugin = root
		.join("../BananaDeck/plugin")
		.join(format!("{}.sdPlugin", banana_deck::ids::PLUGIN));
	let list = std::fs::read_to_string(root.join("BananaDeck/packs/packs.json")).unwrap();
	let list: Vec<serde_json::Value> = serde_json::from_str(&list).unwrap();
	let mut sources = Vec::new();
	for (folder, included) in [(plugin.join("icon-packs"), true), (root.join("packs"), false)] {
		for entry in std::fs::read_dir(folder)
			.unwrap()
			.flatten()
			.filter(|e| e.path().is_dir())
		{
			sources.push((packs::load(&entry.path()).unwrap(), included));
		}
	}
	assert_eq!(sources.len(), list.len(), "run `cargo run --example build_gallery`");
	for (source, included) in sources {
		let entry = list.iter().find(|e| e["id"] == source.id.as_str());
		let entry = entry.unwrap_or_else(|| panic!("{}: run `cargo run --example build_gallery`", source.id));
		assert_eq!(entry["included"], included);
		// What the page offers is what the source holds.
		let shared = packs::load(&root.join("BananaDeck/packs").join(entry["file"].as_str().unwrap())).unwrap();
		for (name, _) in banana_deck::icons::PATHS {
			assert_eq!(
				shared.icon(name),
				source.icon(name),
				"{}: {name} changed, build the gallery again",
				source.id
			);
		}
	}
}
