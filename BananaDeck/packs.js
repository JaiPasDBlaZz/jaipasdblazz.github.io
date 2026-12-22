// The gallery of icon packs: one card per line of packs/packs.json (built by
// examples/build_gallery.rs), with six keys drawn with the pack.
(async () => {
  const list = document.getElementById('packs');
  const el = (tag, props = {}, ...children) => { const node = Object.assign(document.createElement(tag), props); node.append(...children); return node; };
  // Texts go through the translations (i18n.js), loaded after this script.
  const text = (node, words, name = '') => {
    node.textContent = words.replace('%', name);
    const translate = () => I18N.put(node, '', words, name);
    if (typeof I18N === 'undefined') document.addEventListener('DOMContentLoaded', translate, { once: true }); else translate();
    return node;
  };
  // The author, with the picture the gallery found for them.
  const by = (author, photo) => {
    const name = text(el('span'), 'By %', author);
    return photo ? el('span', { className: 'pack-by' }, el('img', { src: photo, alt: '', width: 22, height: 22, loading: 'lazy' }), name) : name;
  };
  let packs;
  try { packs = await (await fetch('packs/packs.json')).json(); } catch { document.getElementById('packs-empty').hidden = false; return; }
  list.replaceChildren(); // the cards written in the page (scripts/gallery_html.py) give way to these
  for (const pack of packs) {
    const keys = el('div', { className: 'pack-keys' });
    keys.setAttribute('role', 'img');
    keys.setAttribute('aria-label', pack.name);
    for (let n = 1; n <= 6; n++) keys.append(el('img', { src: `packs/${pack.id}/${n}.svg`, alt: n === 1 ? `${pack.name} icon pack for Blender on a Stream Deck` : '', width: 144, height: 144, loading: 'lazy' }));
    const size = Math.max(1, Math.round(pack.size / 1024));
    const download = el('a', { className: 'btn primary', href: `packs/${pack.file}`, download: pack.file });
    download.append(text(el('span'), 'Download'), el('span', { className: 'pack-size' }, ' ', text(el('span'), '.zip, % KB', size)));
    const facts = el('p', { className: 'pack-facts' },
      by(pack.author, pack.photo), text(el('span'), '% icons', String(pack.icons)), el('span', {}, pack.license));
    const title = el('h3', {}, pack.name);
    if (pack.included) {
      const inside = text(el('span', { className: 'pack-inside' }), 'Already included');
      const hint = () => I18N.put(inside, 'title', 'Already in BananaDeck: pick it in the plugin settings.');
      if (typeof I18N === 'undefined') document.addEventListener('DOMContentLoaded', hint, { once: true }); else hint();
      title.append(' ', inside);
    }
    const card = el('li', { className: 'pack' }, keys,
      el('div', { className: 'pack-text' }, title, text(el('p'), pack.description), facts),
      el('div', { className: 'pack-get' }, download));
    list.append(card);
  }
})();
