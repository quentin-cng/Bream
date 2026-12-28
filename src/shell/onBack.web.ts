// In a browser: its own back button, and Escape. One entry of the browser's history stands for whatever there is to go back from.
let asked: (() => boolean)[] = [];
let held = false;

const back = () => [...asked].reverse().some((does) => does());
const hold = () => {
  if (held) return;
  try { window.history.pushState(null, ''); held = true; } catch { /* a frame that may not: then the button leaves the page */ }
};

window.addEventListener('click', hold, true); // an entry that no touch has asked for is passed over
window.addEventListener('popstate', () => {
  held = false;
  if (back()) hold();
  else window.history.back();
});
window.addEventListener('keydown', ({ key }) => { if (key === 'Escape') back(); });

export function onBack(does: () => boolean): () => void {
  asked = [...asked, does];
  return () => { asked = asked.filter((one) => one !== does); };
}
