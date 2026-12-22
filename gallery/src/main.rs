//! Builds the galleries of the website: `cargo run --manifest-path gallery/Cargo.toml`.
//!
//! The keys are drawn by the code of the plugin, and the packs that come with it are read from its
//! folder: the BananaDeck repository must be checked out next to this one.
//!
//! - `BananaDeck/packs/`: the icon packs that come with the plugin and the ones of the community in
//!   `packs/`. For each pack: its `.zip`, six keys drawn with it, and its line in `packs.json`.
//! - `BananaDeck/pages/`: the pages shared in `pages/*.streamDeckProfile` or `pages/*.zip` (made
//!   with “Share pages with the community” in the add-on, in the Stream Deck or the OpenDeck
//!   format). For each file: a `.streamDeckProfile` for the Elgato app (the file itself, or the
//!   OpenDeck pages converted), the same pages as OpenDeck keeps them (`<id>-opendeck.zip`), a
//!   picture of each page drawn like the plugin draws its keys, and its line in `pages.json`.
//!
//! A pack or a file that cannot be used, or without an author or the CC BY 4.0 license, stops
//! the build.

use std::collections::BTreeMap;
use std::io::Read;
use std::path::{Path, PathBuf};

use banana_deck::actions::{brush, dial, editor, mode, operator, radial, script, shortcut, slot};
use banana_deck::bridge::Values;
use banana_deck::store::{KeyLogic, View};

use banana_deck::icons::{Icon, KEY, OPERATOR};
use banana_deck::packs::{self, Pack};
use banana_deck::render::{BG, BORDER, Key, MUTED, ON_ACCENT, TEXT};
use base64::Engine;
use serde_json::{Value, json};

const SCULPT: &str = "#F08A66";

/// Keys that show a pack: every kind of color an icon can get.
fn keys(pack: &Pack) -> Vec<String> {
	let key = |icon: &'static str, color: &'static str, big: &'static str, label: Option<&'static str>, lit: bool| {
		let art = Icon::path_named(icon, if lit { ON_ACCENT } else { color });
		Key {
			bg: if lit { color } else { BG },
			border: if lit { color } else { BORDER },
			fg: if lit {
				ON_ACCENT
			} else if color == OPERATOR {
				OPERATOR
			} else {
				TEXT
			},
			art: art.as_ref(),
			big: Some(big),
			label,
			label_color: Some(if lit { "#2E2A24" } else { MUTED }),
			opacity: 1.0,
			..Default::default()
		}
		.svg_in(pack)
	};
	vec![
		key("save", KEY, "Save", Some("Ctrl S"), false),
		key("bevel", OPERATOR, "Bevel", None, false),
		key("clay", SCULPT, "Clay Strips", Some("Sculpt"), false),
		key("mode-sculpt", SCULPT, "Sculpt", Some("Toggle mode"), true),
		key("undo", KEY, "Undo", Some("Ctrl Z"), false),
		key("cube", OPERATOR, "Add cube", None, false),
	]
}

/// The picture of an author who has one in the website (`assets/people/<name in lowercase>.webp`),
/// shown next to the name on the cards.
fn photo(root: &Path, author: &str) -> Value {
	let name = format!("{}.webp", author.to_lowercase());
	let known = !name.contains(['/', '\\']) && root.join("BananaDeck/assets/people").join(&name).is_file();
	if known {
		json!(format!("assets/people/{name}"))
	} else {
		Value::Null
	}
}

fn sources(root: &Path) -> Vec<(PathBuf, bool)> {
	let folders = |dir: PathBuf, bundled: bool| {
		let mut found: Vec<(PathBuf, bool)> = std::fs::read_dir(dir)
			.into_iter()
			.flatten()
			.flatten()
			.map(|entry| (entry.path(), bundled))
			.filter(|(path, _)| path.is_dir())
			.collect();
		found.sort();
		found
	};
	let plugin = root
		.join("../BananaDeck/plugin")
		.join(format!("{}.sdPlugin", banana_deck::ids::PLUGIN));
	let mut all = folders(plugin.join("icon-packs"), true);
	all.extend(folders(root.join("packs"), false));
	all
}

// --- Shared pages ----------------------------------------------------------------------

/// Columns and rows of a Stream Deck, from the model id of the Elgato app.
fn grid(model: &str) -> (u32, u32) {
	match model.get(..5).unwrap_or_default() {
		"20GBA" | "20GAA" => (5, 3),
		"20GAI" => (3, 2),
		"20GBD" | "20GBJ" => (4, 2),
		_ => (8, 4),
	}
}

/// From this number of pages, a shared file is shown as a complete profile.
const PROFILE_PAGES: usize = 5;

/// Name of the Stream Deck model, as the website filters by it.
fn deck(model: &str) -> &'static str {
	match model.get(..5).unwrap_or_default() {
		"20GBA" | "20GAA" => "Standard",
		"20GAI" => "Mini",
		"20GBD" => "Plus",
		"20GBJ" => "Neo",
		_ => "XL",
	}
}

/// Kind of work a page number is for (the plugin shows page N for one mode or editor, see
/// the README): what the website filters by.
fn kind(page: usize) -> &'static str {
	match page {
		0 | 1 | 3 | 12 => "modeling",
		2 | 4..=6 => "sculpt-paint",
		7..=11 => "grease-pencil",
		13..=16 => "nodes",
		17..=20 => "image-video",
		21..=25 | 35..=39 => "animation",
		26..=34 => "editors",
		_ => "other",
	}
}

/// Words written on a key, for the search of the website.
fn words(settings: &Value) -> impl Iterator<Item = String> + '_ {
	["label", "name", "idname", "key", "mode", "control"]
		.into_iter()
		.filter_map(|field| settings[field].as_str())
		.filter(|text| !text.is_empty() && text.len() < 60)
		.map(str::to_lowercase)
}

/// What the plugin would draw for this key, with Blender in Object mode.
fn drawn(uuid: &str, settings: &Value) -> Option<String> {
	fn read<T: serde::de::DeserializeOwned + Default>(settings: &Value) -> T {
		serde_json::from_value(settings.clone()).unwrap_or_default()
	}
	let logic: Box<dyn KeyLogic> = match uuid.rsplit('.').next()? {
		"mode" => Box::new(mode::ModeKey::new(&read(settings))),
		"brush" => Box::new(brush::BrushKey::new(read(settings))),
		"operator" => Box::new(operator::OperatorKey::new(read(settings))),
		"radial" => Box::new(radial::RadialKey::new(read(settings), None)),
		"script" => Box::new(script::ScriptKey::new(read(settings))),
		"shortcut" => Box::new(shortcut::ShortcutKey::new(read(settings), false)),
		"slot" => Box::new(slot::SlotKey::new(&read(settings))),
		"dial" => Box::new(dial::DialKey::new(read(settings), None)),
		"editor" => Box::new(editor::EditorKey::new()),
		_ => return None,
	};
	let mut values = Values::new();
	values.insert("mode".into(), Value::from("OBJECT"));
	values.insert(
		banana_deck::pages::PATH_EDITOR.into(),
		Value::from(banana_deck::pages::VIEW_3D),
	);
	values.insert("active_object.type".into(), Value::from("MESH"));
	let image = logic
		.render(&View {
			values: &values,
			online: true,
		})
		.image?;
	let svg = base64::engine::general_purpose::STANDARD
		.decode(image.split_once(',')?.1)
		.ok()?;
	String::from_utf8(svg).ok()
}

/// Picture of a page: its keys in place, empty places as dark keys.
fn page_picture(keys: &BTreeMap<(u32, u32), String>, columns: u32, rows: u32) -> String {
	const STEP: u32 = 152;
	let (width, height) = (columns * STEP + 8, rows * STEP + 8);
	let mut body = String::new();
	for row in 0..rows {
		for column in 0..columns {
			let (x, y) = (8 + column * STEP, 8 + row * STEP);
			match keys.get(&(column, row)) {
				Some(svg) => {
					let inner = svg.replacen(
						r#"<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144""#,
						&format!(r#"<svg x="{x}" y="{y}" width="144" height="144""#),
						1,
					);
					body += &inner;
				}
				None => {
					body += &format!(
						r##"<rect x="{}" y="{}" width="138" height="138" rx="26" fill="#17181C" stroke="#22242A" stroke-width="5"/>"##,
						x + 3,
						y + 3
					);
				}
			}
		}
	}
	format!(
		r##"<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {width} {height}"><rect width="{width}" height="{height}" rx="34" fill="#0E0F12"/>{body}</svg>"##
	)
}

// --- Shared pages, for OpenDeck --------------------------------------------------------

/// Dials of a Stream Deck, from the model id of the Elgato app.
fn dial_count(model: &str) -> usize {
	if model.starts_with("20GBD") { 4 } else { 0 }
}

/// Name usable as a file, and as an OpenDeck profile (`/` separates its folders).
fn file_name(name: &str) -> String {
	let clean: String = name
		.chars()
		.map(|c| {
			if c.is_control() || r#"/\:*?"<>|"#.contains(c) {
				' '
			} else {
				c
			}
		})
		.collect();
	let words: Vec<&str> = clean.split_whitespace().collect();
	words.join(" ").trim_matches('.').chars().take(80).collect()
}

/// The actions of the plugin as OpenDeck saves them in a key, by lower case id: what OpenDeck
/// builds from the manifest when the key is dropped on the deck.
fn opendeck_actions(plugin: &Path) -> anyhow::Result<BTreeMap<String, Value>> {
	let folder = plugin.file_name().unwrap_or_default().to_string_lossy().into_owned();
	let manifest: Value = serde_json::from_slice(&std::fs::read(plugin.join("manifest.json"))?)?;
	// Same order as OpenDeck (`convert_icon`).
	let icon = |path: &str| {
		let suffix = [".svg", "@2x.png"]
			.into_iter()
			.find(|suffix| plugin.join(format!("{path}{suffix}")).is_file())
			.unwrap_or(".png");
		format!("plugins/{folder}/{path}{suffix}")
	};
	let mut actions = BTreeMap::new();
	for action in manifest["Actions"].as_array().into_iter().flatten() {
		let Some(uuid) = action["UUID"].as_str() else { continue };
		let inspector = action["PropertyInspectorPath"]
			.as_str()
			.or(manifest["PropertyInspectorPath"].as_str());
		let action_icon = icon(action["Icon"].as_str().unwrap_or_default());
		let states: Vec<Value> = action["States"]
			.as_array()
			.into_iter()
			.flatten()
			.map(|state| {
				json!({
					"alignment": state["TitleAlignment"].as_str().unwrap_or("middle"),
					"background_colour": "#000000",
					"colour": state["TitleColor"].as_str().unwrap_or("#FFFFFF"),
					"family": "Liberation Sans",
					"image": state["Image"].as_str().map_or(action_icon.clone(), icon),
					"image_override": null,
					"image_scale": 100,
					"name": state["Name"].as_str().unwrap_or_default(),
					"show": state["ShowTitle"] != false,
					"size": 16,
					"stroke_colour": "#000000",
					"stroke_size": 3,
					"style": "Regular",
					"text": state["Title"].as_str().unwrap_or_default(),
					"text_override": null,
					"underline": false,
				})
			})
			.collect();
		let saved = json!({
			"controllers": if action["Controllers"].is_array() { action["Controllers"].clone() } else { json!(["Keypad"]) },
			"disable_automatic_states": action["DisableAutomaticStates"] == true,
			"encoder": null, // OpenDeck fills it from the plugin
			"icon": action_icon,
			"name": action["Name"],
			"plugin": folder,
			"property_inspector": inspector.map(|path| format!("plugins/{folder}/{path}")).unwrap_or_default(),
			"states": states,
			"supported_in_multi_actions": action["SupportedInMultiActions"] != false,
			"tooltip": action["Tooltip"].as_str().unwrap_or_default(),
			"uuid": uuid,
			"visible_in_action_list": action["VisibleInActionsList"] != false,
		});
		actions.insert(uuid.to_lowercase(), saved);
	}
	Ok(actions)
}

/// A key of a `.streamDeckProfile` as OpenDeck saves it. `image` reads an icon chosen by the
/// author: it goes in the page itself, as a data: URL that OpenDeck turns into a file.
fn opendeck_key(raw: &Value, action: &Value, context: String, image: impl Fn(&str) -> Option<String>) -> Value {
	let mut states = action["states"].as_array().cloned().unwrap_or_default();
	for (state, look) in states.iter_mut().zip(raw["States"].as_array().into_iter().flatten()) {
		state["show"] = json!(look["ShowTitle"] != false);
		if let Some(title) = look["Title"].as_str().filter(|title| !title.is_empty()) {
			state["text_override"] = json!(title);
		}
		if let Some(alignment @ ("top" | "middle" | "bottom")) = look["TitleAlignment"].as_str() {
			state["alignment"] = json!(alignment);
		}
		if let Some(colour) = look["TitleColor"].as_str()
			&& colour.len() == 7
			&& colour.starts_with('#')
			&& colour[1..].chars().all(|c| c.is_ascii_hexdigit())
		{
			state["colour"] = json!(colour);
		}
		if let Some(chosen) = look["Image"].as_str().and_then(&image) {
			state["image_override"] = json!(chosen);
		}
	}
	let current = raw["State"].as_u64().filter(|state| (*state as usize) < states.len());
	json!({
		"action": action,
		"children": null,
		"context": context,
		"current_state": current.unwrap_or(0),
		"settings": if raw["Settings"].is_object() { raw["Settings"].clone() } else { json!({}) },
		"states": states,
	})
}

/// An image of a shared file as a data: URL.
fn data_url(name: &str, content: &[u8]) -> Option<String> {
	let kind = match name.rsplit_once('.')?.1.to_lowercase().as_str() {
		"png" => "png",
		"svg" => "svg+xml",
		"jpg" | "jpeg" => "jpeg",
		"gif" => "gif",
		"webp" => "webp",
		"bmp" => "bmp",
		_ => return None,
	};
	let content = base64::engine::general_purpose::STANDARD.encode(content);
	Some(format!("data:image/{kind};base64,{content}"))
}

/// The pages as OpenDeck keeps them, one `<number> <name>.json` each, in a folder to unzip in
/// `profiles/<device>/` of OpenDeck's folder. `kept` are the files that go with pages that run
/// scripts (`bananadeck.json`, `scripts/`), for the add-on. The same bytes at every build.
fn opendeck_zip(
	target: &Path,
	folder: &str,
	pages: &[(String, Value)],
	kept: &[&(String, Vec<u8>)],
) -> anyhow::Result<()> {
	use std::io::Write;
	let mut zip = zip::ZipWriter::new(std::fs::File::create(target)?);
	let options = zip::write::SimpleFileOptions::default().last_modified_time(zip::DateTime::default());
	for (name, content) in pages {
		zip.start_file(format!("{folder}/{name}.json"), options)?;
		zip.write_all(serde_json::to_string_pretty(content)?.as_bytes())?;
	}
	for (name, content) in kept {
		zip.start_file(name.as_str(), options)?;
		zip.write_all(content)?;
	}
	zip.finish()?;
	Ok(())
}

// --- Shared pages, from OpenDeck -------------------------------------------------------

/// Model id of the Elgato app for the Stream Deck with this many keys and dials: a zip of
/// OpenDeck pages does not name its Stream Deck.
fn model_with(keys: usize, dials: usize) -> Option<&'static str> {
	Some(match (keys, dials) {
		(32, 0) => "20GAT9901",
		(15, 0) => "20GBA9901",
		(6, 0) => "20GAI9901",
		(8, 4) => "20GBD9901",
		(8, 0) => "20GBJ9901",
		_ => return None,
	})
}

/// An icon chosen by the author, kept in an OpenDeck page as a data: URL: extension, content.
fn image_of(url: &str) -> Option<(&'static str, Vec<u8>)> {
	let (head, data) = url.strip_prefix("data:image/")?.split_once(";base64,")?;
	let extension = match head {
		"png" => "png",
		"svg+xml" => "svg",
		"jpeg" => "jpg",
		"gif" => "gif",
		"webp" => "webp",
		"bmp" => "bmp",
		_ => return None,
	};
	let content = base64::engine::general_purpose::STANDARD.decode(data).ok()?;
	Some((extension, content))
}

/// The Elgato action of an OpenDeck key, and the icons its states use: (file name, content).
fn elgato_action(key: &Value, plugin: &Value, page: u32, slot: usize) -> (Value, Vec<(String, Vec<u8>)>) {
	let mut images = Vec::new();
	let states: Vec<Value> = key["states"]
		.as_array()
		.into_iter()
		.flatten()
		.enumerate()
		.map(|(index, look)| {
			let mut state = json!({
				"FontFamily": "", "FontSize": 12, "FontStyle": "", "FontUnderline": false,
				"OutlineThickness": 2,
				"ShowTitle": look["show"] != false,
				"TitleAlignment": look["alignment"].as_str().unwrap_or("bottom"),
				"TitleColor": look["colour"].as_str().unwrap_or("#ffffff").to_lowercase(),
			});
			if let Some(title) = look["text_override"].as_str().filter(|title| !title.is_empty()) {
				state["Title"] = json!(title);
			}
			if let Some((extension, content)) = look["image_override"].as_str().and_then(image_of) {
				let name = format!("K{slot:03}S{index}.{extension}");
				state["Image"] = json!(format!("Images/{name}"));
				images.push((name, content));
			}
			state
		})
		.collect();
	let action = json!({
		"ActionID": banana_deck::elgato_profile::uuid(2, page * 100 + slot as u32).to_lowercase(),
		"LinkedTitle": true,
		"Name": key["action"]["name"].as_str().unwrap_or_default(),
		"Plugin": {"Name": plugin["Name"], "UUID": banana_deck::ids::PLUGIN, "Version": plugin["Version"]},
		"Resources": null,
		"Settings": if key["settings"].is_object() { key["settings"].clone() } else { json!({}) },
		"State": key["current_state"].as_u64().unwrap_or(0),
		"States": states,
		"UUID": key["action"]["uuid"],
	});
	(action, images)
}

/// The files of a `.streamDeckProfile` for a zip of OpenDeck pages made with “Share pages with
/// the community”: `<name>/<number> <page name>.json`, `bananadeck.json` and the scripts, which
/// are kept as they are. Page N stays page N: the numbers in between are empty pages. The same
/// files at every build.
fn elgato_files(id: &str, entries: &[(String, Vec<u8>)], plugin: &Value) -> anyhow::Result<Vec<(String, Vec<u8>)>> {
	use banana_deck::elgato_profile::uuid;
	let mut pages: BTreeMap<u32, (String, Value)> = BTreeMap::new();
	let mut kept = Vec::new();
	for (name, content) in entries {
		if name == "bananadeck.json" || name.starts_with("scripts/") {
			kept.push((name.clone(), content.clone()));
			continue;
		}
		let Some(stem) = name.rsplit('/').next().and_then(|file| file.strip_suffix(".json")) else {
			continue;
		};
		let (number, title) = stem.split_once(' ').unwrap_or((stem, ""));
		let number: u32 = number
			.parse()
			.map_err(|_| anyhow::anyhow!("{id}: {name} is not a numbered page"))?;
		anyhow::ensure!(number < 500, "{id}: page number too high in {name}");
		let page: Value = serde_json::from_slice(content)?;
		anyhow::ensure!(page["keys"].is_array(), "{id}: {name} is not an OpenDeck page");
		let twice = pages.insert(number, (title.to_owned(), page)).is_some();
		anyhow::ensure!(!twice, "{id}: two pages numbered {number}");
	}
	let size = |kind: &str| {
		pages
			.values()
			.map(|(_, page)| page[kind].as_array().map_or(0, Vec::len))
			.max()
	};
	let (keys, dials) = (size("keys").unwrap_or(0), size("sliders").unwrap_or(0));
	let model = model_with(keys, dials)
		.ok_or_else(|| anyhow::anyhow!("{id}: no Stream Deck model has {keys} keys and {dials} dials"))?;
	let columns = grid(model).0 as usize;
	let info: Value = kept
		.iter()
		.find(|(name, _)| name == "bananadeck.json")
		.map(|(_, content)| serde_json::from_slice(content))
		.transpose()?
		.unwrap_or_default();
	let profile = format!("Profiles/{}.sdProfile", uuid(0, 0));
	let default_page = uuid(3, 0);
	let last = pages.keys().next_back().copied().unwrap_or(0);
	let text = |value: Value| value.to_string().into_bytes();
	let mut files = vec![
		(
			"package.json".to_owned(),
			text(json!({
				"AppVersion": "6.5.0", "DeviceModel": model, "DeviceSettings": null,
				"FormatVersion": 1, "OSType": "Windows", "OSVersion": "10.0",
				"RequiredPlugins": [banana_deck::ids::PLUGIN],
			})),
		),
		(
			format!("{profile}/manifest.json"),
			text(json!({
				"Device": {"Model": model},
				"Name": info["name"].as_str().unwrap_or(id),
				"Pages": {
					"Current": "00000000-0000-0000-0000-000000000000",
					"Default": default_page.to_lowercase(),
					"Pages": (0..=last).map(|n| uuid(1, n).to_lowercase()).collect::<Vec<_>>(),
				},
				"Version": "3.0",
			})),
		),
		(
			format!("{profile}/Profiles/{default_page}/manifest.json"),
			text(json!({"Controllers": [{"Actions": null, "Type": "Keypad"}], "Icon": "", "Name": ""})),
		),
	];
	for number in 0..=last {
		let folder = format!("{profile}/Profiles/{}", uuid(1, number));
		let mut controllers = Vec::new();
		let mut name = "";
		if let Some((title, page)) = pages.get(&number) {
			name = title;
			for (kind, list, offset) in [("Encoder", "sliders", keys), ("Keypad", "keys", 0)] {
				let mut actions = serde_json::Map::new();
				for (index, key) in page[list].as_array().into_iter().flatten().enumerate() {
					if !key["action"]["uuid"].is_string() {
						continue;
					}
					let (action, images) = elgato_action(key, plugin, number, offset + index);
					let at = match kind {
						"Keypad" => format!("{},{}", index % columns, index / columns),
						_ => format!("{index},0"),
					};
					actions.insert(at, action);
					files.extend(
						images
							.into_iter()
							.map(|(image, content)| (format!("{folder}/Images/{image}"), content)),
					);
				}
				if kind == "Keypad" || !actions.is_empty() {
					let actions = if actions.is_empty() {
						Value::Null
					} else {
						Value::Object(actions)
					};
					controllers.push(json!({"Actions": actions, "Type": kind}));
				}
			}
		} else {
			controllers.push(json!({"Actions": null, "Type": "Keypad"}));
		}
		files.push((
			format!("{folder}/manifest.json"),
			text(json!({"Controllers": controllers, "Icon": "", "Name": name})),
		));
	}
	files.extend(kept);
	Ok(files)
}

/// Write a `.streamDeckProfile`. The same bytes at every build.
fn write_profile(target: &Path, files: &[(String, Vec<u8>)]) -> anyhow::Result<()> {
	use std::io::Write;
	let mut zip = zip::ZipWriter::new(std::fs::File::create(target)?);
	let options = zip::write::SimpleFileOptions::default().last_modified_time(zip::DateTime::default());
	for (name, content) in files {
		zip.start_file(name.as_str(), options)?;
		zip.write_all(content)?;
	}
	zip.finish()?;
	Ok(())
}

/// The file of `pages/` a shared file comes from is a zip of OpenDeck pages.
fn from_opendeck(file: &Path) -> bool {
	file.extension().is_some_and(|e| e == "zip")
}

/// Name of a shared file in the website: the name of its file, without what says its format.
fn shared_id(file: &Path) -> String {
	let stem = file.file_stem().unwrap_or_default().to_string_lossy().into_owned();
	match stem.strip_suffix("-opendeck") {
		Some(id) if from_opendeck(file) => id.to_owned(),
		_ => stem,
	}
}

/// One shared file: its line for `pages.json`; its copy and its pictures are written in `out`.
/// `plugin` is the manifest of the plugin.
fn shared_pages(
	site: &Path,
	file: &Path,
	out: &Path,
	actions: &BTreeMap<String, Value>,
	plugin: &Value,
) -> anyhow::Result<Value> {
	let id = shared_id(file);
	let mut zip = zip::ZipArchive::new(std::fs::File::open(file)?)?;
	let mut entries: Vec<(String, Vec<u8>)> = Vec::new();
	for index in 0..zip.len() {
		let mut entry = zip.by_index(index)?;
		let name = entry.name()?.replace('\\', "/");
		if entry.is_dir() {
			continue;
		}
		let mut content = Vec::new();
		entry.read_to_end(&mut content)?;
		entries.push((name, content));
	}
	if from_opendeck(file) {
		entries = elgato_files(&id, &entries, plugin)?;
	}
	// Lower case: the app writes page ids in one case and their folders in the other.
	let files: BTreeMap<String, Vec<u8>> = entries
		.iter()
		.map(|(name, content)| (name.to_lowercase(), content.clone()))
		.collect();
	let json_of = |name: &str| -> anyhow::Result<Value> {
		let content = files.get(name).ok_or_else(|| anyhow::anyhow!("{id}: {name} missing"))?;
		Ok(serde_json::from_slice(content)?)
	};
	let info = json_of("bananadeck.json")?;
	let text = |key: &str| info[key].as_str().unwrap_or_default().trim().to_owned();
	anyhow::ensure!(!text("author").is_empty(), "{id}: no author");
	anyhow::ensure!(text("license") == "CC BY 4.0", "{id}: the license must be CC BY 4.0");
	let root = files
		.keys()
		.find(|name| name.ends_with(".sdprofile/manifest.json"))
		.ok_or_else(|| anyhow::anyhow!("{id}: not a Stream Deck profile"))?
		.trim_end_matches("manifest.json")
		.to_owned();
	let manifest = json_of(&format!("{root}manifest.json"))?;
	let model = manifest["Device"]["Model"].as_str().unwrap_or_default();
	let (columns, rows) = grid(model);
	let pictures = out.join(&id);
	std::fs::create_dir_all(&pictures)?;
	let mut pages = Vec::new();
	let mut opendeck = Vec::new();
	let listed = manifest["Pages"]["Pages"].as_array().cloned().unwrap_or_default();
	for (number, page_id) in listed.iter().enumerate() {
		let folder = format!(
			"{root}profiles/{}/",
			page_id.as_str().unwrap_or_default().to_lowercase()
		);
		let page = json_of(&format!("{folder}manifest.json"))?;
		let mut keys = BTreeMap::new();
		let mut dials = 0;
		let mut written = std::collections::BTreeSet::new();
		let mut slots = [
			vec![Value::Null; (columns * rows) as usize],
			vec![Value::Null; dial_count(model)],
		];
		let image = |path: &str| {
			let name = path.replace('\\', "/").rsplit('/').next()?.to_lowercase();
			data_url(&name, files.get(&format!("{folder}images/{name}"))?)
		};
		for controller in page["Controllers"].as_array().into_iter().flatten() {
			for (at, action) in controller["Actions"].as_object().into_iter().flatten() {
				let uuid = action["UUID"].as_str().unwrap_or_default();
				anyhow::ensure!(
					uuid.starts_with(banana_deck::ids::PLUGIN),
					"{id}: page {number} uses another plugin ({uuid})"
				);
				written.extend(words(&action["Settings"]));
				let place: Option<(u32, u32)> = at
					.split_once(',')
					.and_then(|(c, r)| Some((c.parse().ok()?, r.parse().ok()?)));
				let keypad = controller["Type"] == "Keypad";
				let slot = place.and_then(|(column, row)| match keypad {
					true if column < columns && row < rows => Some((0, (row * columns + column) as usize)),
					false if controller["Type"] == "Encoder" => Some((1, column as usize)),
					_ => None,
				});
				if let (Some((kind, index)), Some(saved)) = (slot, actions.get(&uuid.to_lowercase()))
					&& index < slots[kind].len()
				{
					let context = format!("{}.{index}.0", ["Keypad", "Encoder"][kind]);
					slots[kind][index] = opendeck_key(action, saved, context, image);
				}
				if !keypad {
					dials += 1;
					continue;
				}
				if let (Some(place), Some(svg)) = (place, drawn(uuid, &action["Settings"])) {
					keys.insert(place, svg);
				}
			}
		}
		if keys.is_empty() && dials == 0 {
			continue;
		}
		std::fs::write(
			pictures.join(format!("{number}.svg")),
			page_picture(&keys, columns, rows),
		)?;
		let [keypad, encoders] = slots;
		let title = file_name(page["Name"].as_str().unwrap_or_default());
		opendeck.push((
			format!("{number} {title}").trim().to_owned(),
			json!({ "infobars": [], "keys": keypad, "sliders": encoders }),
		));
		pages.push(json!({
			"number": number,
			"name": page["Name"],
			"keys": keys.len() + dials,
			"kind": kind(number),
			"words": written.into_iter().collect::<Vec<_>>().join(" "),
		}));
	}
	anyhow::ensure!(!pages.is_empty(), "{id}: no page with keys");
	let scripts = info["scripts"].as_array().map_or(0, Vec::len);
	// What the Elgato app and the add-on open: the file itself, or the OpenDeck pages converted.
	let name = format!("{id}.streamDeckProfile");
	let copy = out.join(&name);
	if from_opendeck(file) {
		write_profile(&copy, &entries)?;
	} else {
		std::fs::copy(file, &copy)?;
	}
	// Scripts are installed by the add-on only, after their code was shown: the pages that run
	// some come with them and with `bananadeck.json`, as the add-on shares them for OpenDeck,
	// and the website says to install that zip with the add-on.
	let kept: Vec<&(String, Vec<u8>)> = entries
		.iter()
		.filter(|(name, _)| scripts > 0 && (name == "bananadeck.json" || name.starts_with("scripts/")))
		.collect();
	let target = out.join(format!("{id}-opendeck.zip"));
	opendeck_zip(&target, &file_name(&text("name")), &opendeck, &kept)?;
	let for_opendeck = json!({
		"file": target.file_name().map(|n| n.to_string_lossy()),
		"size": std::fs::metadata(&target)?.len(),
		"folder": file_name(&text("name")),
	});
	println!("{id}: {} pages", pages.len());
	Ok(json!({
		"id": id,
		"name": text("name"),
		"author": text("author"),
		"photo": photo(site, &text("author")),
		"license": text("license"),
		"description": text("description"),
		"blender": text("blender"),
		"deck": deck(model),
		// A whole profile, not a page or two for one kind of work.
		"profile": pages.len() >= PROFILE_PAGES,
		"columns": columns,
		"rows": rows,
		"scripts": scripts,
		"pages": pages,
		"file": name,
		"size": std::fs::metadata(&copy)?.len(),
		"opendeck": for_opendeck,
	}))
}

fn main() -> anyhow::Result<()> {
	let root = &Path::new(env!("CARGO_MANIFEST_DIR")).join("..");
	let out = root.join("BananaDeck/pages");
	let _ = std::fs::remove_dir_all(&out);
	std::fs::create_dir_all(&out)?;
	let mut shared: Vec<PathBuf> = std::fs::read_dir(root.join("pages"))
		.into_iter()
		.flatten()
		.flatten()
		.map(|entry| entry.path())
		.filter(|path| path.extension().is_some_and(|e| e == "streamDeckProfile") || from_opendeck(path))
		.collect();
	shared.sort();
	let mut ids = std::collections::BTreeSet::new();
	for file in &shared {
		anyhow::ensure!(ids.insert(shared_id(file)), "{}: shared twice", shared_id(file));
	}
	let plugin = root
		.join("../BananaDeck/plugin")
		.join(format!("{}.sdPlugin", banana_deck::ids::PLUGIN));
	let actions = opendeck_actions(&plugin)?;
	let manifest: Value = serde_json::from_slice(&std::fs::read(plugin.join("manifest.json"))?)?;
	let mut list = Vec::new();
	for file in &shared {
		list.push(shared_pages(root, file, &out, &actions, &manifest)?);
	}
	std::fs::write(out.join("pages.json"), serde_json::to_string_pretty(&list)? + "\n")?;

	let out = root.join("BananaDeck/packs");
	let _ = std::fs::remove_dir_all(&out);
	std::fs::create_dir_all(&out)?;
	let mut list = Vec::new();
	for (source, bundled) in sources(root) {
		let pack = packs::load(&source)?;
		anyhow::ensure!(pack.problems.is_empty(), "{}: {:?}", pack.id, pack.problems);
		anyhow::ensure!(
			!pack.author.is_empty() && !pack.license.is_empty(),
			"{}: author and license needed",
			pack.id
		);
		let shared = packs::share(&source, &out)?;
		let previews = out.join(&pack.id);
		std::fs::create_dir_all(&previews)?;
		for (n, svg) in keys(&pack).iter().enumerate() {
			std::fs::write(previews.join(format!("{}.svg", n + 1)), svg)?;
		}
		list.push(json!({
			"id": pack.id,
			"name": pack.name,
			"photo": photo(root, &pack.author),
			"author": pack.author,
			"license": pack.license,
			"description": pack.description,
			"icons": shared.count,
			"included": bundled,
			"file": shared.file.file_name().map(|n| n.to_string_lossy()),
			"size": std::fs::metadata(&shared.file)?.len(),
		}));
		println!("{}: {} icons", pack.id, shared.count);
	}
	std::fs::write(out.join("packs.json"), serde_json::to_string_pretty(&list)? + "\n")?;
	Ok(())
}
