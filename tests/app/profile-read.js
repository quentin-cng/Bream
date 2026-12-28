// What the flow of Profil reads off the page that is on top.
const scrolls = () => [...document.querySelectorAll('div')].filter((d) => d.getClientRects().length && d.scrollHeight > d.clientHeight + 1 && getComputedStyle(d).overflowY !== 'visible');
window.end = () => { scrolls().forEach((d) => { d.scrollTop = d.scrollHeight; }); return 1; };
// Is the lowest thing of the scrolled place well above the island's button?
window.clear = () => {
  const button = [...document.querySelectorAll('[aria-label="Entrer sur ton île"]')].find((e) => e.getClientRects().length).getBoundingClientRect();
  const list = scrolls().sort((a, b) => b.clientHeight - a.clientHeight)[0];
  if (!list) return true;
  const low = Math.max(...[...list.querySelectorAll('*')].filter((e) => !e.children.length && e.getClientRects().length).map((e) => e.getBoundingClientRect().bottom));
  return button.top - low >= 16;
};
// The three cards of what was walked: nothing in them wider than its card.
window.whole = () => [...document.querySelectorAll('[aria-label]')].filter((e) => e.getClientRects().length && /(de série|depuis .*\s\d{4}|marches?)$/.test(e.getAttribute('aria-label')))
  .every((card) => [card, ...card.querySelectorAll('*')].every((e) => e.scrollWidth <= e.clientWidth + 1 || !e.clientWidth));
window.links = () => [...document.querySelectorAll('[role="link"]')].filter((e) => e.getClientRects().length);
