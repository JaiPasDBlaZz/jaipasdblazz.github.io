// Left-handed section: the two buttons put the pen and the deck on the side of each hand.
(() => {
  const group = document.getElementById('hands'), desk = document.getElementById('desk');
  if (!group || !desk) return;
  group.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    group.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
    desk.classList.toggle('right', button.dataset.hand === 'right');
  });
})();
