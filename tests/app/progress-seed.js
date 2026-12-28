// A walker who has had Bream for a while: six years of days (the example's own 400 lie over the last of them), a goal since July,
// an island, and walks of the last months, some with their way.
if (!localStorage.getItem('seeded')) {
  localStorage.clear();
  localStorage.setItem('seeded', '1');
  const two = (n) => String(n).padStart(2, '0');
  const dayOf = (date) => date.getFullYear() + '-' + two(date.getMonth() + 1) + '-' + two(date.getDate());
  const ago = (n, hour = 12, minute = 0) => { const d = new Date(); d.setDate(d.getDate() - n); d.setHours(hour, minute, 0, 0); return d; };
  const today = dayOf(ago(0));
  localStorage.setItem('bream-example-health', '"asked"');

  const days = [];
  for (let i = 2190; i >= 0; i -= 1) {
    const steps = 3500 + ((i * 7919) % 5200);
    days.push(i >= 400 ? [steps, Math.round(steps * 0.71), i % 5, Math.round(steps / 200), Math.round(steps * 0.04)] : null);
  }
  localStorage.setItem('bream-history', JSON.stringify({ v: 1, on: today, status: 'asked', begins: dayOf(ago(2190)), first: dayOf(ago(2190)), days }));

  const pieces = [{ id: 'grove', x: 0, y: 0, paint: 1500, order: 0, who: ['zephyr'] }, { id: 'garden', x: 0, y: 1, paint: 2000, order: 1 }, { id: 'pond', x: 1, y: 1, paint: 2000, order: 2 }, { id: 'house', x: 1, y: 0, paint: 3000, order: 3 }, { id: 'moulin', x: 2, y: 1, paint: 5300, order: 4 }];
  localStorage.setItem('bream-island-own', JSON.stringify({ pieces, order: 5, bank: 0, walked: 13800, seen: true, day: { key: today, phone: 0, finger: 0 }, hints: { spare: 1 }, linked: true, book: { since: Date.now(), counted: 0 } }));
  localStorage.setItem('bream-app-keep', JSON.stringify({ v: 1, first: dayOf(ago(170)), name: 'Camille', goals: [{ from: dayOf(ago(170)), steps: 6000 }], rest: 2, gentle: false, seen: { goal: today }, hello: dayOf(ago(170)) }));

  const walk = (n, hour, minute, seconds, steps, way) => {
    const start = ago(n, hour, minute).getTime();
    const metres = Math.round(steps * 0.72);
    const route = way ? Array.from({ length: 120 }, (_, i) => {
      const a = (i / 119) * Math.PI * 1.9;
      return [43.6 + 0.004 * Math.sin(a) + 0.0006 * Math.sin(a * 5), -30 + 0.007 * (1 - Math.cos(a)) + 0.0008 * Math.sin(a * 3), Math.round((i / 119) * seconds)];
    }) : [];
    return { id: String(start), start, end: start + seconds * 1000, seconds, metres, steps, kcal: Math.round(metres * 0.055), brisk: Math.floor(seconds / 75), route };
  };
  const walks = [walk(1, 18, 40, 1740, 3020, true), walk(2, 8, 12, 1260, 2140, true), walk(4, 12, 30, 900, 1500), walk(9, 15, 5, 2400, 4100, true)];
  for (let n = 14; n < 200; n += 4) walks.push(walk(n, 9 + (n % 10), 10, 1200 + (n % 7) * 120, 1800 + (n % 9) * 260, n % 3 === 0));
  localStorage.setItem('bream-walks', JSON.stringify({ v: 1, draws: true, walks, aim: null, late: null }));
}
