// The flat decks of the page and the benefits carousel.
(() => {
  const ORANGE = '#F08A66', BLUE = '#8AB6F7', GREY = '#C9CCD3', GREEN = '#9AD96B';
  const AXIS = { X: '#F26B6B', Y: '#8FD14F', Z: '#5B97F7' };
  const MODE = { OBJECT: ['Object', '#F2A65A'], EDIT: ['Edit', '#7FD3F2'], SCULPT: ['Sculpt', '#F08A66'] };

  // Keys as the plugin lays them out on a Stream Deck XL: [index, label, icon, color, extra].
  const common = [
    [7, 'Esc', 'esc', GREY], [9, '', 'X', AXIS.X], [10, '', 'Y', AXIS.Y], [11, '', 'Z', AXIS.Z],
    [15, 'Delete', 'del', GREY], [16, '', 'Shift', GREY], [24, '', 'Ctrl', GREY], [25, '', 'Alt', GREY],
    [29, 'Save', 'save', GREY], [30, 'Undo', 'undo', GREY], [31, 'Redo', 'redo', GREY]];
  const views = (at) => [[at, 'Flip', 'gizmo:Flip'], [at + 1, 'Front', 'gizmo:Front'], [at + 2, 'Right', 'gizmo:Right'], [at + 3, 'Top', 'gizmo:Top']];
  const object = [[1, 'Move', 'move', BLUE], [2, 'Scale', 'scale', BLUE], [3, 'Rotate', 'rotate', BLUE],
    [5, 'Duplicate', 'dup', BLUE], [6, 'Add', 'add', BLUE], [8, '', 'mode:OBJECT'], [19, 'X-Ray', 'xray', BLUE], ...views(20), ...common];
  const PAGES = {
    OBJECT: object,
    EDIT: [[0, 'Move', 'move', BLUE], [1, 'Scale', 'scale', BLUE], [2, 'Rotate', 'rotate', BLUE], [3, 'Loop Cut', 'loopcut', BLUE], [4, 'Bevel', 'bevel', BLUE],
      [6, 'Add', 'add', BLUE], [8, '', 'mode:EDIT'], [19, 'X-Ray', 'xray', BLUE], ...views(20), [26, 'Zoom in', 'zin', GREY], [27, 'Zoom out', 'zout', GREY], ...common],
    SCULPT: [[0, 'Clay Strips', 'clay', ORANGE, 'on'], [1, 'Crease', 'crease', ORANGE], [2, 'Inflate', 'inflate', ORANGE], [3, 'Draw', 'draw', ORANGE], [4, 'Select', 'select', BLUE],
      [5, 'Mesh', 'addmesh', BLUE], [6, 'Voxel size', 'voxel', BLUE], [7, 'Remesh', 'remesh', BLUE], [8, '', 'mode:SCULPT'], [9, 'Grab', 'grab', ORANGE], [10, 'Pinch', 'pinch', ORANGE],
      [13, 'Mask', 'mask', ORANGE], [14, 'Invert', 'invmask', GREY], [15, 'Clear', 'clearmask', GREY], [16, '', 'Shift', GREY], [17, 'Smooth', 'smooth', ORANGE], [18, 'Scrape', 'scrape', ORANGE],
      ...views(19), [23, 'Maximize', 'full', BLUE], [24, '', 'Ctrl', GREY], [25, '', 'Alt', GREY], [26, 'Size', 'value:50 px', BLUE], [27, 'Strength', 'value:0.50', BLUE],
      [28, 'Frame', 'frame', BLUE], [29, 'Save', 'save', GREY], [30, 'Undo', 'undo', GREY], [31, 'Redo', 'redo', GREY]],
    SHADER: [[1, 'Move', 'move', GREY], [2, 'Add', 'add', GREY], [3, 'Group', 'ngroup', GREY], [5, 'Duplicate', 'dup', GREY], [6, 'Link', 'node', GREY], [7, 'Esc', 'esc', GREY],
      [8, '', 'mode:OBJECT'], [9, 'Delete', 'del', GREY], [10, 'Dissolve', 'dissolve', GREY], [11, 'Frame', 'nframe', GREY], [12, 'Collapse', 'hide', GREY], [13, 'Mute', 'mute', GREY],
      [16, '', 'Shift', GREY], [19, 'View all', 'frameall', GREY], [24, '', 'Ctrl', GREY], [25, '', 'Alt', GREY], [29, 'Save', 'save', GREY], [30, 'Undo', 'undo', GREY], [31, 'Redo', 'redo', GREY]],
    CUSTOM: [...object, [4, 'Gold', 'palette', GREEN], [12, 'Rock', 'cube', GREEN], [13, 'Scatter', 'ngroup', GREEN], [14, 'Roughness', 'drop', GREEN], [17, 'rename.py', 'script', GREEN],
      ...[0, 18, 26, 27, 28].map((i) => [i, 'Add to deck', 'banana'])],
  };

  // A free slot: the banana of the logo, as the plugin draws it.
  const BANANA = '<g transform="translate(10 2) scale(1.75)"><path d="M20.5 10.8c1.7-1 4.3-.6 5 1.3l1.5 4.4C28.8 27 36 34.5 48.5 37c3.6.7 6.5 2.2 6.5 4.7 0 1.9-1.5 3.2-3.6 3.9C33.5 51.7 15.5 41.5 16.5 21.5c.1-2.2 1.2-3.8 2.2-5.3.9-1.4.2-4 1.8-5.4z" fill="#FFC145"/><path d="M16.5 21.5C15.5 41.5 33.5 51.7 51.4 45.6c2.1-.7 3.6-2 3.6-3.9 0-.5-.1-1-.4-1.4-1 1-2.5 1.5-4.3 1.8C35 44.3 21.5 36 19.3 19.5c-.2-1.3-.3-2.4-.2-3.9-1.2 1.7-2.5 3.5-2.6 5.9z" fill="#E59A1C"/></g>';
  const R = '#F2545B', G = '#8CD13F', B = '#3D8EF0';
  // Axis gizmo of the plugin: [right, up, facing], each [letter, color], facing filled or hollow.
  const GIZMO = { Front: [['X', R], ['Z', B], G, ''], Right: [['Y', G], ['Z', B], R, 'X'], Top: [['X', R], ['Y', G], B, 'Z'], Flip: [['X', R], ['Y', G], B, ''] };
  const text = (t, y, size, fill, weight = 600) => `<text x="72" y="${y}" text-anchor="middle" font-family="Inter,sans-serif" font-weight="${weight}" font-size="${size}" fill="${fill}">${t}</text>`;
  function gizmo(name) {
    const [a, b, front, letter] = GIZMO[name], down = name === 'Flip' ? 1 : -1, r = 24, cx = 72, cy = 56;
    const dot = (x, y, d, c, l, full) => `<circle cx="${x}" cy="${y}" r="${d}" fill="${full ? c : '#0E0F12'}" stroke="${c}" stroke-width="3"/>` + (l ? `<text x="${x}" y="${y + 5}" text-anchor="middle" font-family="Inter,sans-serif" font-weight="600" font-size="14" fill="#0E0F12">${l}</text>` : '');
    return dot(cx - r, cy, 7, a[1]) + dot(cx, cy - down * r, 7, b[1])
      + `<path d="M${cx} ${cy}h${r}" stroke="${a[1]}" stroke-width="4"/><path d="M${cx} ${cy}v${down * r}" stroke="${b[1]}" stroke-width="4"/>`
      + dot(cx + r, cy, 11, a[1], a[0], true) + dot(cx, cy + down * r, 11, b[1], b[0], true) + dot(cx, cy, letter ? 11 : 8, front, letter, !!letter);
  }
  function key(i, entry) {
    const el = document.createElement('div');
    el.className = 'dk' + (i % 8 > 4 || i > 23 ? ' xl' : '');
    el.style.setProperty('--i', (i % 8) + Math.floor(i / 8) * 2);
    if (!entry) return el;
    const [, label, icon, color, on] = entry;
    let art;
    if (icon.startsWith('mode:')) {
      const [name, fill] = MODE[icon.slice(5)];
      el.style.background = el.style.borderColor = fill;
      art = text('Tab', 60, 22, '#16120F', 500) + text(name, 92, 30, '#16120F');
    } else if (icon.startsWith('gizmo:')) art = gizmo(icon.slice(6)) + text(label, 120, 20, GREY);
    else if (icon === 'banana') art = BANANA + text(label, 122, 16, '#8B8F98');
    else if (icon.startsWith('value:')) art = text(icon.slice(6), 76, 34, color) + text(label, 120, 20, GREY);
    else if (ICONS[icon]) art = `<g transform="translate(${label ? '46 26' : '42 42'}) scale(2.2)" fill="none" stroke="${color}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${ICONS[icon]}"/></g>` + text(label, 120, label.length > 9 ? 18 : 20, on ? '#fff' : GREY);
    else art = text(icon, 90, icon.length > 1 ? 40 : 56, color);
    if (on) { el.style.borderColor = color; el.style.background = '#26252A'; }
    el.innerHTML = `<svg viewBox="0 0 144 144">${art}</svg>`;
    return el;
  }
  function fill(deck, page) {
    const entries = new Map(PAGES[page].map((e) => [e[0], e]));
    deck.replaceChildren(...Array.from({ length: 32 }, (_, i) => key(i, entries.get(i))));
    deck.setAttribute('role', 'img');
    I18N.put(deck, 'aria-label', 'Stream Deck XL with these keys: %', PAGES[page].map((e) => e[1]).filter(Boolean).join(', '));
  }
  document.querySelectorAll('[data-deck]').forEach((deck) => fill(deck, deck.dataset.deck));

  // First benefit: try the pages.
  const follow = document.getElementById('deck-follow'), group = document.querySelector('.pages-switch');
  [['OBJECT', 'Object Mode'], ['EDIT', 'Edit Mode'], ['SCULPT', 'Sculpt Mode'], ['SHADER', 'Shader Editor']].forEach(([page, label], i) => {
    const button = Object.assign(document.createElement('button'), { type: 'button' });
    I18N.put(button, '', label);
    button.setAttribute('aria-pressed', String(i === 0));
    button.addEventListener('click', () => {
      group.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
      fill(follow, page);
      follow.classList.remove('turn'); void follow.offsetWidth; follow.classList.add('turn');
    });
    group.append(button);
  });

  // Pointing at a function lights up its keys.
  document.querySelectorAll('.proofs li[data-keys]').forEach((li) => {
    const deck = li.closest('.slide').querySelector('.deck'), lit = li.dataset.keys.split(',').map(Number);
    const show = (on) => { deck.classList.toggle('focus', on); [...deck.children].forEach((k, i) => k.classList.toggle('lit', on && lit.includes(i))); };
    li.addEventListener('pointerenter', () => show(true));
    li.addEventListener('pointerleave', () => show(false));
  });

  // People who help: two lines that cross, with enough copies of each to never end.
  const crew = document.getElementById('crew');
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const button = crew.querySelector('.crew-toggle');
    crew.querySelectorAll('.crew-list').forEach((list) => {
      const copies = Math.ceil(Math.max(screen.width, innerWidth) / list.offsetWidth);
      const time = `${list.offsetWidth / 26}s`; list.style.animationDuration = time; // the same speed however many people there are
      for (let i = 0; i < copies; i++) { const copy = list.cloneNode(true); copy.setAttribute('aria-hidden', 'true'); copy.style.animationDuration = time; copy.removeAttribute('aria-labelledby'); I18N.read(copy); list.after(copy); }
    });
    crew.classList.add('moving'); button.hidden = false;
    button.addEventListener('click', () => {
      const paused = crew.classList.toggle('paused');
      I18N.put(button, 'aria-label', paused ? 'Move the messages and the contributors' : 'Pause the messages and the contributors');
    });
  }

  // The questions: one more every two seconds while they are on screen. Each keeps its side and its color.
  const asks = document.getElementById('asks'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!still) {
    const messages = [...asks.children], looks = messages.map((m) => { const { backgroundColor, alignSelf, borderRadius } = getComputedStyle(m); return { backgroundColor, alignSelf, borderRadius }; });
    messages.forEach((m, i) => Object.assign(m.style, looks[i]));
    const ease = 'cubic-bezier(.16,1,.3,1)';
    let next = 0, onScreen = false, over = false;
    const say = (animated) => {
      const m = messages[next++ % messages.length], before = new Map([...asks.children].map((c) => [c, c.offsetTop]));
      asks.append(m); // the oldest ones leave by the top
      while (asks.children.length > 8) asks.firstElementChild.remove();
      if (!animated) return;
      before.forEach((top, c) => { if (c !== m && c.isConnected) c.animate([{ transform: `translateY(${top - c.offsetTop}px)` }, { transform: 'none' }], { duration: 500, easing: ease }); });
      const side = m.style.alignSelf === 'flex-end' ? '100% 100%' : '0% 100%';
      m.animate([{ transform: 'scale(.6)', opacity: 0, transformOrigin: side }, { transform: 'none', opacity: 1, transformOrigin: side }], { duration: 420, easing: ease });
    };
    asks.replaceChildren(); asks.classList.add('live'); for (let i = 0; i < 4; i++) say(false);
    asks.addEventListener('pointerenter', () => { over = true; }); asks.addEventListener('pointerleave', () => { over = false; });
    new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; }, { threshold: 0.4 }).observe(asks);
    setInterval(() => { if (onScreen && !over && !document.hidden && !document.getElementById('crew').classList.contains('paused')) say(true); }, 2000);
  }

  // Carousel: a native scroller, driven by the tabs, the arrows, the keyboard or a swipe.
  const track = document.getElementById('track'), slides = [...track.children];
  const tabs = [...document.querySelectorAll('.tabs button')], arrows = [...document.querySelectorAll('.arrows button')];
  const smooth = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  let current = 0;
  const left = (i) => slides[i].offsetLeft - slides[0].offsetLeft;
  function mark(i) {
    current = i;
    tabs.forEach((t, n) => (n === i ? t.setAttribute('aria-current', 'true') : t.removeAttribute('aria-current')));
    slides.forEach((s, n) => { s.inert = n !== i; });
    arrows[0].disabled = i === 0; arrows[1].disabled = i === slides.length - 1;
    const bar = tabs[i].parentElement; bar.scrollTo({ left: tabs[i].offsetLeft - bar.offsetLeft - 40, behavior: smooth });
    fit();
  }
  // Stacked layout: the window takes the height of the benefit it shows.
  const stacked = matchMedia('(max-width: 1100px)');
  const fit = () => { track.style.height = stacked.matches ? slides[current].offsetHeight + 'px' : ''; };
  const go = (i) => { i = Math.max(0, Math.min(slides.length - 1, i)); track.scrollTo({ left: left(i), behavior: smooth }); mark(i); };
  tabs.forEach((t, i) => t.addEventListener('click', () => go(i)));
  arrows.forEach((a) => a.addEventListener('click', () => go(current + Number(a.dataset.step))));
  document.querySelector('.window').addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); go(current + (e.key === 'ArrowRight' ? 1 : -1)); if (e.target.closest('.tabs')) tabs[current].focus(); }
  });
  let settle;
  track.addEventListener('scroll', () => {
    clearTimeout(settle);
    settle = setTimeout(() => { const i = Math.round(track.scrollLeft / (left(1) || 1)); if (i !== current) mark(i); }, 120);
  }, { passive: true });
  addEventListener('resize', () => track.scrollTo({ left: left(current), behavior: 'auto' }) || fit());
  document.fonts.ready.then(fit);
  document.addEventListener('i18n', fit);
  mark(0);
})();
