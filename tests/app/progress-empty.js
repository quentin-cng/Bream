// An island on which nothing is painted yet: nothing has been earned, so the card shows what is nearest.
if (!localStorage.getItem('seeded') && !localStorage.getItem('emptied')) {
  localStorage.clear();
  localStorage.setItem('emptied', '1');
  const now = new Date();
  const key = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
  localStorage.setItem('bream-app-keep', JSON.stringify({ v: 1, first: key, hello: key }));
  localStorage.setItem('bream-island-own', JSON.stringify({ pieces: [{ id: 'grove', x: 0, y: 0, paint: 0, order: 0 }], order: 1, bank: 0, walked: 0, seen: true, day: { key, phone: 0, finger: 0 }, hints: { spare: 1 } }));
}
