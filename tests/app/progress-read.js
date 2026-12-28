// What the script of Progrès reads off the screen: the labels that are seen, the bars among them, the text of the place.
window.T = {
  plain: (text) => String(text ?? '').replace(/\s+/g, ' ').trim(),
  seen: () => [...document.querySelectorAll('[aria-label]')].filter((e) => e.getClientRects().length),
  labels: () => T.seen().map((e) => T.plain(e.getAttribute('aria-label'))),
  bars: () => T.labels().filter((label) => /^((Lundi|Mardi|Mercredi|Jeudi|Vendredi|Samedi|Dimanche) \d|(Janvier|Février|Mars|Avril|Mai|Juin|Juillet|Août|Septembre|Octobre|Novembre|Décembre) \d{4}|De \d+ h)[^,]*,/.test(label)),
  chosen: () => T.seen().filter((e) => e.getAttribute('aria-selected') === 'true' && e.getAttribute('role') !== 'tab').map((e) => T.plain(e.getAttribute('aria-label'))),
  // What scrolls on top: a page lies after the place under it.
  list: () => {
    let at = [...document.querySelectorAll('[role=heading]')].filter((e) => e.getClientRects().length && /^(Progrès|Succès|Tes marches|Marche )/.test(e.textContent)).pop();
    while (at && !/(auto|scroll)/.test(getComputedStyle(at).overflowY)) at = at.parentElement;
    return at;
  },
  text: () => T.plain(T.list()?.innerText),
  number: (text) => Number(text.replace(/ /g, '')),
  written: (n) => String(Math.floor(n)).replace(/\B(?=(\d{3})+$)/g, ' '),
  wait: (ms) => new Promise((done) => setTimeout(done, ms)),
  press: (label) => T.seen().find((e) => T.plain(e.getAttribute('aria-label')) === label).click(),
  // Points between the island's button and the lowest thing of the place that scrolls on top, scrolled to its end.
  clear: () => {
    const list = T.list();
    const low = Math.max(...[...list.querySelectorAll('*')].filter((e) => !e.children.length && e.getClientRects().length).map((e) => e.getBoundingClientRect().bottom));
    const button = [...document.querySelectorAll('[aria-label="Entrer sur ton île"]')].find((e) => e.getClientRects().length);
    return Math.round(button.getBoundingClientRect().top - low);
  },
  today: () => { const d = new Date(); return ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'][d.getDay()]; },
};
