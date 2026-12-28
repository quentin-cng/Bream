// Camille’s island: the house stands, 700 steps are missing on the windmill, and the goal of 9 000 is not reached yet.
if (!localStorage.getItem('seeded')) {
  localStorage.setItem('seeded', '1');
  const now = new Date(); const day = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
  localStorage.setItem('bream-example-health', '"asked"');
  const pieces = [{ id: 'grove', x: 0, y: 0, paint: 1500, order: 0, who: ['zephyr'] }, { id: 'garden', x: 0, y: 1, paint: 2000, order: 1, who: ['pomme'] }, { id: 'pond', x: 1, y: 1, paint: 2000, order: 2, who: ['gustave'] }, { id: 'house', x: 1, y: 0, paint: 3000, order: 3, who: ['leonie'] }, { id: 'moulin', x: 2, y: 1, paint: 5300, order: 4 }];
  localStorage.setItem('bream-island-own', JSON.stringify({ pieces, order: 5, bank: 0, walked: 13800, seen: true, day: { key: day, phone: 0, finger: 0 }, hints: { spare: 1 }, linked: true, book: { since: now.getTime(), counted: 0 } }));
  localStorage.setItem('bream-app-keep', JSON.stringify({ v: 1, first: day, name: 'Camille', goals: [{ from: '2026-12-01', steps: 9000 }], rest: 2, gentle: false, seen: { goal: day } }));
}
