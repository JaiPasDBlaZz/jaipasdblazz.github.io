// Top menu on small screens: opens and closes the links (see menu.css).
(() => {
  const toggle = document.querySelector('.menu-toggle');
  const links = document.getElementById('menu-links');
  const isOpen = () => toggle.getAttribute('aria-expanded') === 'true';
  const setOpen = (open) => toggle.setAttribute('aria-expanded', String(open));

  toggle.addEventListener('click', () => setOpen(!isOpen()));
  links.addEventListener('click', (event) => { if (event.target.closest('a')) setOpen(false); });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !isOpen()) return;
    const inside = links.contains(document.activeElement);
    setOpen(false);
    if (inside) toggle.focus();
  });
  // A click or the focus elsewhere closes it.
  const outside = (event) => { if (!toggle.contains(event.target) && !links.contains(event.target)) setOpen(false); };
  document.addEventListener('pointerdown', outside);
  document.addEventListener('focusin', outside);
})();
