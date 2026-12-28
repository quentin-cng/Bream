// For weight.json, after windmill.js. begin({ save, scale }) loads the app anew with those changes to its save and with those weighings in
// Health (null: the made-up two years; 'none': a phone whose Health holds no weight). fill() types into a field, choose() answers a question.
window.begin = (change) => { sessionStorage.setItem('begin', JSON.stringify(change)); setTimeout(() => { document.documentElement.hidden = true; location.reload(); }, 600); return 1; }; // hidden: on a busy Mac the old page stays a while, and must not be taken for the new one
window.kept = () => JSON.parse(localStorage.getItem('bream-app-keep'));
window.fill = (label, text) => {
  const input = document.querySelector(`input[aria-label="${label}"]`);
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, text);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  return input.value;
};
// What the row of kinds in Progrès has to offer, once it is there.
window.chip = async (name) => {
  const find = () => [...document.querySelectorAll('*')].find((e) => !e.children.length && e.textContent === name && e.getClientRects().length);
  for (let i = 0; i < 100 && !find(); i += 1) await new Promise((go) => setTimeout(go, 100));
  find().scrollIntoView({ inline: 'center', block: 'nearest' });
  return 1;
};
window.choose = (question, answer) => [...document.querySelectorAll(`[role="radiogroup"][aria-label*="${question}"] *`)].find((e) => e.innerText === answer && e.tabIndex === 0).click();
// Everything that can be read or heard on the screen: what is shown, and the names of what is shown.
window.said = () => [document.body.innerText, ...[...document.querySelectorAll('[aria-label]')].filter((e) => e.getClientRects().length).map((e) => e.getAttribute('aria-label'))].join('\n');
window.down = (top) => { [...document.querySelectorAll('div')].filter((e) => e.scrollHeight > e.clientHeight + 4 && getComputedStyle(e).overflowY === 'auto' && e.getClientRects().length).forEach((e) => { e.scrollTop = top; }); return 1; };
{
  // [days ago, kilos] as weighings at eight in the morning.
  window.weighings = (list) => list.map(([ago, kg]) => { const at = new Date(); at.setDate(at.getDate() - ago); at.setHours(0, 1, 0, 0); return { at: at.getTime(), kg }; });
  const wanted = JSON.parse(sessionStorage.getItem('begin') || 'null');
  if (wanted) {
    sessionStorage.removeItem('begin');
    localStorage.setItem('bream-app-keep', JSON.stringify({ ...JSON.parse(localStorage.getItem('bream-app-keep')), ...wanted.save }));
    if ('scale' in wanted) {
      localStorage.removeItem('bream-example-weight');
      if (wanted.scale === null) localStorage.removeItem('bream-example-scale');
      else localStorage.setItem('bream-example-scale', JSON.stringify(wanted.scale));
    }
  }
}
