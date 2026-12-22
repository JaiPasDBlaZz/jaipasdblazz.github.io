// The pages shared by the community: one card per file of pages/pages.json (built by
// gallery/src/main.rs): single pages and complete profiles, with a picture that opens every page in full size,
// and filters to find one: words, Stream Deck model, pages or profile, kind of work. The filters are kept in the address, to share a search.
(async () => {
  const list = document.getElementById('shared-pages'), form = document.getElementById('filters');
  const count = document.getElementById('pages-count'), none = document.getElementById('pages-none');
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
  const KINDS = { modeling: 'Object and Edit', 'sculpt-paint': 'Sculpt and paint', 'grease-pencil': 'Grease Pencil', nodes: 'Nodes', animation: 'Animation', 'image-video': 'Image and video', editors: 'Other editors' };
  const SHOWN = 4; // pages of a large set drawn on its card
  const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  // A download per app: the Elgato app opens a .streamDeckProfile, OpenDeck keeps a folder of pages.
  const FORMATS = { opendeck: ['OpenDeck', 'for OpenDeck'], elgato: ['Elgato Stream Deck app', 'for the Elgato app'] };
  // The Elgato app does not exist on Linux, where OpenDeck replaces it. A choice made here wins.
  const system = navigator.userAgentData?.platform || navigator.platform || navigator.userAgent;
  let wanted = /linux|x11/i.test(system) && !/android/i.test(navigator.userAgent) ? 'opendeck' : 'elgato';
  try { wanted = FORMATS[localStorage.getItem('deck-app')] ? localStorage.getItem('deck-app') : wanted; } catch { /* not kept */ }
  const shows = [];
  const choose = (format) => { wanted = format; try { localStorage.setItem('deck-app', format); } catch { /* not kept */ } shows.forEach((show) => show()); };
  let shared = [];
  try { shared = await (await fetch('pages/pages.json')).json(); } catch { /* the empty state says it */ }

  // One viewer for every card: the pages of a set in full size. A click around it closes it.
  const viewer = el('dialog', { className: 'pages-view' }, el('div', { className: 'view-body' }));
  viewer.addEventListener('click', (event) => { if (event.target === viewer) viewer.close(); });
  document.body.append(viewer);

  if (shared.length) list.replaceChildren(); // the cards written in the page (scripts/gallery_html.py) give way to these
  const cards = shared.map((set) => {
    const kinds = new Set();
    const picture = (page) => {
      const label = `${page.number} ${page.name}`.trim();
      return el('figure', {},
        el('img', { src: `pages/${set.id}/${page.number}.svg`, alt: label, width: set.columns * 152 + 8, height: set.rows * 152 + 8, loading: 'lazy' }),
        el('figcaption', {}, text(el('span'), 'Page %', label), text(el('span'), '% keys', String(page.keys))));
    };
    for (const page of set.pages) kinds.add(page.kind);
    // On the card: the first page, or the fullest pages of a large set (one of them on a wide screen, the four on a phone).
    const many = set.pages.length >= SHOWN;
    const shown = many ? [...set.pages].sort((a, b) => b.keys - a.keys).slice(0, SHOWN).sort((a, b) => a.number - b.number) : set.pages.slice(0, 1);
    const cover = el('button', { type: 'button', className: many ? 'page-cover is-many' : 'page-cover' },
      ...shown.map((page, n) => el('img', { src: `pages/${set.id}/${page.number}.svg`, alt: n ? '' : `${set.name}, Blender pages for Stream Deck ${set.deck}`, width: set.columns * 152 + 8, height: set.rows * 152 + 8, loading: 'lazy' })),
      set.pages.length > 1 ? text(el('span', { className: 'cover-more' }), 'See the % pages', String(set.pages.length)) : text(el('span', { className: 'vh' }), 'See the page'));
    const get = el('div', { className: 'pack-get' });
    const kb = (bytes) => String(Math.max(1, Math.round(bytes / 1024)));
    const formats = { elgato: { file: set.file, about: ['Windows, macOS · .streamDeckProfile, % KB', kb(set.size)] } };
    formats.opendeck = { file: set.opendeck.file, about: ['Linux · .zip, % KB', kb(set.opendeck.size)] };
    const items = {}; // format -> its line in the menu
    const download = el('a', { className: 'btn primary' }), target = el('span', { className: 'pack-size' });
    download.append(text(el('span'), 'Download'), target);
    const show = () => {
      const format = formats[wanted] ? wanted : 'elgato';
      Object.assign(download, { href: `pages/${formats[format].file}`, download: formats[format].file });
      text(target, FORMATS[format][1]);
      for (const [name, item] of Object.entries(items)) item.setAttribute('aria-current', String(name === format));
    };
    shows.push(show);
    {
      // The other format, one click away: the choice is kept, for every download of the page.
      const more = el('button', { type: 'button', className: 'btn primary get-more' });
      more.innerHTML = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
      more.setAttribute('aria-expanded', 'false');
      more.setAttribute('aria-label', 'Choose the format');
      const named = () => I18N.put(more, 'aria-label', 'Choose the format');
      if (typeof I18N === 'undefined') document.addEventListener('DOMContentLoaded', named, { once: true }); else named();
      const menu = el('ul', { className: 'get-menu', hidden: true });
      for (const [format, { file, about }] of Object.entries(formats).reverse()) {
        const item = el('a', { href: `pages/${file}`, download: file }, el('strong', {}, text(el('span'), FORMATS[format][0])), text(el('span'), ...about));
        item.addEventListener('click', () => { choose(format); open(false); });
        items[format] = item;
        menu.append(el('li', {}, item));
      }
      const open = (on) => { menu.hidden = !on; more.setAttribute('aria-expanded', String(on)); };
      more.addEventListener('click', () => open(menu.hidden));
      get.addEventListener('keydown', (event) => { if (event.key === 'Escape' && !menu.hidden) { open(false); more.focus(); } });
      document.addEventListener('click', (event) => { if (!get.contains(event.target)) open(false); });
      get.append(el('div', { className: 'get-split' }, download, more, menu));
    }
    if (set.scripts) get.append(text(el('p', { className: 'fine' }), 'Only for the addon: it shows you the scripts before it installs them.'));
    show();
    const tags = el('p', { className: 'pack-tags' }, text(el('span'), 'Stream Deck %', set.deck));
    if (set.profile) tags.append(text(el('span', { className: 'is-profile' }), 'Complete profile, % pages', String(set.pages.length)));
    else for (const kind of kinds) if (KINDS[kind]) tags.append(text(el('span'), KINDS[kind]));
    // The facts of the card, and with the license in the viewer.
    const facts = (full) => {
      const line = el('p', { className: 'pack-facts' }, by(set.author, set.photo));
      if (full) line.append(el('span', {}, set.license));
      if (set.blender) line.append(el('span', {}, `Blender ${set.blender}`));
      // The scripts of a set are one click away, on the Scripts page.
      line.append(set.scripts ? el('span', { className: 'has-scripts' }, text(el('a', { href: `${document.documentElement.lang === 'fr' ? 'fr/' : ''}scripts.html?source=pages&q=${encodeURIComponent(set.name)}` }), 'Runs % Python scripts: read them before you install', String(set.scripts))) : text(el('span'), 'No script'));
      return line;
    };
    // Every page in full size, drawn when asked for: forty pictures are not loaded for nothing.
    cover.addEventListener('click', () => {
      const close = el('button', { type: 'button', className: 'btn view-close' }, text(el('span', { className: 'vh' }), 'Close'));
      close.insertAdjacentHTML('afterbegin', '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>');
      close.addEventListener('click', () => viewer.close());
      viewer.firstChild.replaceChildren(
        el('div', { className: 'view-head' }, el('h3', {}, set.name), close),
        text(el('p'), set.description), facts(true),
        el('div', { className: set.pages.length > 1 ? 'page-pictures is-profile' : 'page-pictures' }, ...set.pages.map(picture)));
      viewer.showModal();
    });
    const node = el('li', { className: 'pack' }, cover,
      el('div', { className: 'pack-text' }, tags, el('h3', {}, set.name), text(el('p'), set.description), facts(false)),
      get);
    list.append(node);
    const words = plain([set.name, set.description, set.author, set.deck, ...set.pages.flatMap((p) => [p.name, p.words, KINDS[p.kind] || ''])].join(' '));
    return { node, deck: set.deck, kinds, words, type: set.profile ? 'profile' : 'pages' };
  });

  function apply() {
    const data = new FormData(form);
    const q = plain(String(data.get('q') || '')).split(/\s+/).filter(Boolean), deck = data.get('deck'), kind = data.get('kind'), type = data.get('type');
    let shown = 0;
    for (const card of cards) {
      const ok = (!deck || card.deck === deck) && (!type || card.type === type) && (!kind || card.kinds.has(kind)) && q.every((word) => card.words.includes(word));
      card.node.hidden = !ok;
      if (ok) shown++;
    }
    none.hidden = shown > 0;
    text(count, shown === 1 ? '% set of pages' : '% sets of pages', String(shown));
    const params = new URLSearchParams();
    for (const [name, value] of data) if (value) params.set(name, value);
    history.replaceState(null, '', location.pathname + (params.size ? `?${params}` : '')); // the whole path: a French page has a base
  }
  // The hint of the search field follows the language too.
  const hint = () => I18N.put(form.elements.q, 'placeholder', form.elements.q.placeholder);
  if (typeof I18N === 'undefined') document.addEventListener('DOMContentLoaded', hint, { once: true }); else hint();
  // A search shared by its address.
  const asked = new URLSearchParams(location.search);
  form.elements.q.value = asked.get('q') || '';
  for (const name of ['deck', 'type', 'kind']) {
    const choice = [...form.elements[name]].find((input) => input.value === (asked.get(name) || ''));
    if (choice) choice.checked = true;
  }
  form.addEventListener('input', apply);
  form.addEventListener('submit', (event) => event.preventDefault());
  document.getElementById('filters-reset').addEventListener('click', () => { form.reset(); apply(); form.elements.q.focus(); });
  apply();
})();
