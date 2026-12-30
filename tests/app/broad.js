// For broad.json: Camille’s island has all of its 31 places taken, and a lighthouse and a large house were put away. After noon.js, before friends.js, whose own island it takes the place of.
if (window.top === window && !localStorage.getItem('seeded')) {
  localStorage.setItem('seeded', '1');
  sessionStorage.setItem('seeded', '1');
  const now = new Date(); const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  localStorage.setItem('bream-example-health', '"asked"');
  const price = { house: 3000, prairie: 1000, grove: 1500, puits: 1500, garden: 2000, pond: 2000, etal: 2500, verger: 2500, fontaine: 3000, serre: 3500, chaumiere: 4000, kiosque: 4000, botte: 4500, boulangerie: 5000, cabane: 5500, moulin: 6000, montgolfiere: 6500 };
  const ids = Object.keys(price);
  const pieces = [];
  for (let s = 0; s <= 12; s += 1) for (let x = 0; x <= s; x += 1) if (Math.abs(2 * x - s) <= 2) { const id = ids[pieces.length % ids.length]; pieces.push({ id, x, y: s - x, paint: price[id], order: pieces.length }); }
  const shelf = [{ id: 'phare', x: 0, y: 0, paint: 7500, order: 40, who: ['armel'] }, { id: 'maison-3', x: 0, y: 0, paint: 7000, order: 41, who: ['ficelle'] }];
  localStorage.setItem('bream-island-own', JSON.stringify({ pieces, shelf, order: 42, bank: 0, walked: 13800, seen: true, day: { key: day, phone: 0, finger: 0 }, hints: { spare: 1 }, linked: true, book: { since: now.getTime(), counted: 0 } }));
  localStorage.setItem('bream-app-keep', JSON.stringify({ v: 1, first: day, name: 'Camille', goals: [{ from: '2026-12-01', steps: 9000 }], rest: 2, gentle: false, seen: { goal: day } }));
}
