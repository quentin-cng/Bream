// Camille’s island with a lighthouse that has just been begun. later(hours): the app is closed and opened again after that time.
if (!localStorage.getItem('seeded')) {
  localStorage.setItem('seeded', '1');
  localStorage.setItem('bream-example-health', '"asked"');
  const pieces = [{ id: 'grove', x: 0, y: 0, paint: 1500, order: 0, who: ['zephyr'] }, { id: 'garden', x: 0, y: 1, paint: 2000, order: 1, who: ['pomme'] }, { id: 'pond', x: 1, y: 1, paint: 2000, order: 2, who: ['gustave'] }, { id: 'house', x: 1, y: 0, paint: 3000, order: 3, who: ['leonie'] }, { id: 'phare', x: 2, y: 1, paint: 1200, order: 4 }];
  localStorage.setItem('bream-island-own', JSON.stringify({ pieces, order: 5, bank: 0, walked: 9700, seen: true, day: { key: '2026-12-26', phone: 0, finger: 0 }, hints: { spare: 1 }, linked: true, book: { since: Date.now(), counted: 0 } }));
  localStorage.setItem('bream-app-keep', JSON.stringify({ v: 1, first: '2026-12-01', name: 'Camille', goals: [{ from: '2026-12-01', steps: 6500 }], rest: 2, gentle: false, seen: { goal: '2026-12-26' } }));
}
window.later = (hours) => { window.gone = true; sessionStorage.setItem('clock', Number(sessionStorage.getItem('clock')) + hours * 3600000); location.reload(); return hours; };
// The app is put away, or taken up again, without being closed.
window.aside = (away) => { Object.defineProperty(document, 'visibilityState', { value: away ? 'hidden' : 'visible', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); return away; };
window.kept = () => JSON.parse(localStorage.getItem('bream-app-keep'));
