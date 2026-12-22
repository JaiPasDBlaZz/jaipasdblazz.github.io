// The languages of the site. The pages are written in English; lang/<code>.json gives the other words:
// the English text, then its translation. A text without one stays in English, like the names of the keys.
// scripts/french.py writes the French copies of the pages with them, in fr/. Here, the words serve
// the texts the scripts write with I18N.put, so they follow the language too.
const I18N = (() => {
  const LANGS = ['en', 'fr'];
  const texts = new Map(); // node -> { attribute ('' for its text): [text, name in place of %] }
  let words = {}, lang = 'en';

  function show(node, attr) {
    const [text, name] = texts.get(node)[attr], value = (words[text] ?? text).replace('%', () => name);
    if (attr) { node.setAttribute(attr, value); return; }
    if (node.nodeType !== Node.TEXT_NODE) { if (node.textContent !== value) node.textContent = value; return; }
    const [, before, after] = node.data.match(/^(\s*)[^]*?(\s*)$/); // the spaces around it stay
    node.data = before + value + after;
  }
  function put(node, attr, text, name = '') {
    if (!texts.has(node)) texts.set(node, {});
    texts.get(node)[attr] = [text, name];
    show(node, attr);
  }
  // Takes the English texts of a part of the page.
  function read(root) {
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, (n) => (/\p{L}/u.test(n.data) && !n.parentElement.closest('script, [data-i18n-off]') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT));
    const found = []; while (walk.nextNode()) found.push(walk.currentNode);
    found.forEach((n) => put(n, '', n.data.trim()));
    [root, ...root.querySelectorAll('[aria-label], [aria-roledescription], [title]')].forEach((el) => ['aria-label', 'aria-roledescription', 'title'].forEach((a) => { if (el.hasAttribute?.(a)) put(el, a, el.getAttribute(a)); }));
  }

  // The button shows the flag of the language of the page; a press goes to the other one.
  const FLAGS = {
    en: '<clipPath id="flag"><rect width="24" height="16" rx="2.5"/></clipPath><g clip-path="url(#flag)"><path fill="#1F3F8F" d="M0 0h24v16H0z"/><path stroke="#fff" stroke-width="3.2" d="M0 0l24 16M24 0L0 16"/><path stroke="#D22F3D" stroke-width="1.2" d="M0 0l24 16M24 0L0 16"/><path stroke="#fff" stroke-width="5.4" d="M12 0v16M0 8h24"/><path stroke="#D22F3D" stroke-width="3.2" d="M12 0v16M0 8h24"/></g>',
    fr: '<clipPath id="flag"><rect width="24" height="16" rx="2.5"/></clipPath><g clip-path="url(#flag)"><path fill="#1F3F8F" d="M0 0h8v16H0z"/><path fill="#fff" d="M8 0h8v16H8z"/><path fill="#D22F3D" d="M16 0h8v16h-8z"/></g><rect x=".5" y=".5" width="23" height="15" rx="2" fill="none" stroke="#1E1720" stroke-opacity=".18"/>',
  };
  const NAMES = { en: ['English', 'Passer en français'], fr: ['Français', 'Switch to English'] };
  const button = document.getElementById('lang');
  function flag() {
    const [name, other] = NAMES[lang];
    button.innerHTML = `<svg class="flag" viewBox="0 0 24 16" aria-hidden="true">${FLAGS[lang]}</svg><span class="flag-name">${name}</span>`;
    button.setAttribute('aria-label', `${name}. ${other}`); button.title = other; button.lang = lang === 'fr' ? 'en' : 'fr';
  }
  async function use(next) {
    if (next === lang) return;
    try { words = next === 'en' ? {} : await (await fetch(`lang/${next}.json`)).json(); } catch { return; } // offline: the page stays as it is
    lang = document.documentElement.lang = next;
    texts.forEach((attrs, node) => Object.keys(attrs).forEach((attr) => show(node, attr)));
    flag();
    document.dispatchEvent(new Event('i18n'));
  }
  const stored = () => { try { return localStorage.getItem('lang'); } catch { return null; } };

  read(document.body);
  put(document.querySelector('title'), '', document.title);
  const description = document.querySelector('meta[name=description]'); put(description, 'content', description.content);
  flag(); button.hidden = false;
  // Each language has its address: the pages as they are written, and their French copies in fr/
  // (scripts/french.py). The button goes to the same page in the other language, and the choice is kept.
  const page = document.documentElement.lang === 'fr' ? 'fr' : 'en', file = location.pathname.split('/').pop();
  const other = (to) => new URL(to === 'fr' ? `fr/${file}` : file || './', document.baseURI).href + location.search + location.hash;
  button.addEventListener('click', () => { const next = page === 'fr' ? 'en' : 'fr'; try { localStorage.setItem('lang', next); } catch { /* not kept */ } location.href = other(next); });
  // The choice made here, otherwise the language of the browser. The other scripts run first.
  const first = [stored(), ...navigator.languages.map((l) => l.slice(0, 2))].find((l) => LANGS.includes(l));
  // A French page stays French: its words are loaded for what the scripts write. An English page sends
  // the visitor who reads French to its copy.
  if (page === 'en' && first === 'fr') location.replace(other('fr'));
  else document.addEventListener('DOMContentLoaded', () => use(page));
  return { put, read };
})();
