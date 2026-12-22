// The Python scripts: one card per script of scripts/scripts.json (built by scripts/scripts_gallery.py),
// those the shared pages run and those of the community. A card shows the first lines of the code and opens
// a window to read it all, copy it or download it. The search is kept in the address, to share it.
(async () => {
  const list = document.getElementById('script-list'), form = document.getElementById('filters');
  const count = document.getElementById('scripts-count'), none = document.getElementById('scripts-none');
  const el = (tag, props = {}, ...children) => { const node = Object.assign(document.createElement(tag), props); node.append(...children); return node; };
  // Texts go through the translations (i18n.js), loaded after this script.
  const later = (translate) => { if (typeof I18N === 'undefined') document.addEventListener('DOMContentLoaded', translate, { once: true }); else translate(); };
  const text = (node, words, name = '') => {
    node.textContent = words.replace('%', name);
    later(() => I18N.put(node, '', words, name));
    return node;
  };
  const by = (author, photo) => {
    const name = text(el('span'), 'By %', author);
    return photo ? el('span', { className: 'pack-by' }, el('img', { src: photo, alt: '', width: 22, height: 22, loading: 'lazy' }), name) : name;
  };
  const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const PEEK = 9; // lines of code on a card

  // Colors one line of Python: comments, strings, numbers, keywords, calls. A reading aid, not a parser.
  const KEYWORDS = new Set('and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield None True False'.split(' '));
  const safe = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const paint = (line) => {
    const token = /(#.*$)|("""|''')|([rfbRFB]{0,2}"(?:\\.|[^"\\])*"|[rfbRFB]{0,2}'(?:\\.|[^'\\])*')|\b(\d[\w.]*)|\b([A-Za-z_]\w*)\b(\s*\()?/g;
    let out = '', last = 0;
    for (let m; (m = token.exec(line));) {
      out += safe(line.slice(last, m.index));
      last = token.lastIndex;
      if (m[1]) out += `<span class="c">${safe(m[1])}</span>`;
      else if (m[2] || m[3]) out += `<span class="s">${safe(m[0])}</span>`;
      else if (m[4]) out += `<span class="n">${m[4]}</span>`;
      else if (KEYWORDS.has(m[5])) out += `<span class="k">${m[5]}</span>${m[6] || ''}`;
      else if (m[6]) out += `<span class="f">${m[5]}</span>${m[6]}`;
      else out += m[0];
    }
    return out + safe(line.slice(last));
  };
  const code = (source, most, className) => {
    const pre = el('pre', { className });
    pre.dataset.i18nOff = '';
    pre.innerHTML = source.replace(/\n$/, '').split('\n').slice(0, most).map((line) => `<span class="l">${paint(line) || ' '}</span>`).join('');
    return pre;
  };

  let scripts = [];
  try { scripts = await (await fetch('scripts/scripts.json')).json(); } catch { /* the cards written in the page stay */ }

  // One window for every card: the whole script. A click around it closes it.
  const viewer = el('dialog', { className: 'pages-view script-view' }, el('div', { className: 'view-body' }));
  viewer.addEventListener('click', (event) => { if (event.target === viewer) viewer.close(); });
  document.body.append(viewer);

  const facts = (script, full) => {
    const line = el('p', { className: 'pack-facts' }, by(script.author, script.photo));
    if (script.blender) line.append(el('span', {}, `Blender ${script.blender}`));
    if (full) line.append(text(el('span'), '% lines', String(script.lines)));
    line.append(el('span', {}, script.license));
    return line;
  };
  const open = (script) => {
    const close = el('button', { type: 'button', className: 'btn view-close' }, text(el('span', { className: 'vh' }), 'Close'));
    close.insertAdjacentHTML('afterbegin', '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>');
    close.addEventListener('click', () => viewer.close());
    const name = script.file.split('/').pop();
    const copy = text(el('button', { type: 'button', className: 'btn' }), 'Copy');
    copy.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(script.code); text(copy, 'Copied'); } catch { /* the code can still be selected */ }
    });
    const file = el('code', {}, name);
    file.dataset.i18nOff = '';
    const whole = code(script.code, Infinity, 'code is-full');
    whole.tabIndex = 0; // a long line scrolls with the keyboard too
    viewer.firstChild.replaceChildren(
      el('div', { className: 'view-head' }, text(el('h3'), script.name), close),
      text(el('p'), script.description), facts(script, true),
      el('div', { className: 'code-bar' }, file, el('span', { className: 'code-actions' }, copy,
        text(el('a', { className: 'btn primary', href: `scripts/${script.file}`, download: name }), 'Download'))),
      whole);
    viewer.showModal();
  };

  if (scripts.length) list.replaceChildren(); // the cards written in the page (scripts/gallery_html.py) give way to these
  const cards = scripts.map((script) => {
    const name = script.file.split('/').pop();
    const peek = el('button', { type: 'button', className: 'code-peek' }, code(script.code, PEEK, 'code'),
      text(el('span', { className: 'cover-more' }), script.lines === 1 ? 'Read the line' : 'Read the % lines', String(script.lines)));
    peek.firstChild.setAttribute('aria-hidden', 'true');
    const tags = el('p', { className: 'pack-tags' }, script.source === 'pages'
      ? text(el('span', { className: 'is-profile' }), 'From the pages %', script.pages)
      : text(el('span', { className: 'is-profile' }), 'From the community'));
    tags.append(text(el('span'), script.alone ? 'Works on its own' : 'Needs BananaDeck'));
    const read = text(el('button', { type: 'button', className: 'btn' }), 'Read the script');
    for (const button of [peek, read]) button.addEventListener('click', () => open(script));
    const node = el('li', { className: 'script', id: script.id }, peek,
      el('div', { className: 'pack-text' }, tags, text(el('h3'), script.name), text(el('p'), script.description), facts(script, false)),
      el('div', { className: 'script-get' }, read, text(el('a', { className: 'btn primary', href: `scripts/${script.file}`, download: name }), 'Download .py')));
    list.append(node);
    return { node, source: script.source, words: plain([script.name, name, script.description, script.author, script.pages, script.code].join(' ')) };
  });

  function apply() {
    const data = new FormData(form);
    const q = plain(String(data.get('q') || '')).split(/\s+/).filter(Boolean), source = data.get('source');
    let shown = 0;
    for (const card of cards) {
      const ok = (!source || card.source === source) && q.every((word) => card.words.includes(word));
      card.node.hidden = !ok;
      if (ok) shown++;
    }
    none.hidden = shown > 0;
    text(count, shown === 1 ? '% script' : '% scripts', String(shown));
    const params = new URLSearchParams();
    for (const [name, value] of data) if (value) params.set(name, value);
    history.replaceState(null, '', location.pathname + (params.size ? `?${params}` : '') + location.hash); // the whole path: a French page has a base
  }
  later(() => I18N.put(form.elements.q, 'placeholder', form.elements.q.placeholder));
  // A search shared by its address.
  const asked = new URLSearchParams(location.search);
  form.elements.q.value = asked.get('q') || '';
  const choice = [...form.elements.source].find((input) => input.value === (asked.get('source') || ''));
  if (choice) choice.checked = true;
  form.addEventListener('input', apply);
  form.addEventListener('submit', (event) => event.preventDefault());
  document.getElementById('filters-reset').addEventListener('click', () => { form.reset(); apply(); form.elements.q.focus(); });
  apply();
})();
