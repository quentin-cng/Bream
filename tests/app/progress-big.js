// One day of a long ago with more steps than anyone walks, and a long walk today: nothing may be cut by them.
if (localStorage.getItem('seeded') === '1') {
  localStorage.setItem('seeded', '2');
  const history = JSON.parse(localStorage.getItem('bream-history'));
  history.days[history.days.length - 501] = [1234567, 987654, 2950, 1440, 45678];
  localStorage.setItem('bream-history', JSON.stringify(history));
  const kept = JSON.parse(localStorage.getItem('bream-walks'));
  const start = Date.now() - 40000;
  kept.walks.unshift({ id: 'long', start, end: start + 30000, seconds: 45296, metres: 123456, steps: 171466, kcal: 6789, brisk: 620, route: [] });
  localStorage.setItem('bream-walks', JSON.stringify(kept));
}
