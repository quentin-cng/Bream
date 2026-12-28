// For sheet.json, after plan.js. The inner scroll of the sheet: by how many points it has to be scrolled, and whether the button under it
// is seen whole. And the island of windmill.js with the windmill painted, when the next reload is told so.
(() => {
  if (window !== window.top) return;
  if (sessionStorage.getItem('painted')) {
    const island = JSON.parse(localStorage.getItem('bream-island-own'));
    island.pieces.forEach((piece) => { piece.paint = 9999; });
    localStorage.setItem('bream-island-own', JSON.stringify(island));
    sessionStorage.removeItem('painted');
  }
  const button = () => [...document.querySelectorAll('[role=button]')].find((e) => e.textContent === 'C’est parti');
  window.fits = () => {
    const scroll = button().previousElementSibling;
    const box = button().getBoundingClientRect();
    return { hidden: scroll.scrollHeight - scroll.clientHeight, button: box.top >= 0 && box.bottom <= innerHeight };
  };
  window.toEnd = () => { button().previousElementSibling.scrollTop = 9999; return 1; };
  const line = () => [...document.querySelectorAll('[role=button]')].find((e) => e.textContent === 'Un autre but');
  window.lineLow = () => { line().scrollIntoView({ block: 'end' }); return 1; };
  window.chipsSeen = () => document.querySelector('[role=radiogroup]').getBoundingClientRect().bottom <= button().previousElementSibling.getBoundingClientRect().bottom + 1;
  window.chosen = () => [...document.querySelectorAll('[role=radio][aria-checked=true]')].map((e) => e.innerText.split('\n').find((line) => /\w/.test(line)).replace(/\u00a0/g, ' '));
})();
