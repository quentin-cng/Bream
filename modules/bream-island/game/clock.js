// The day outside: which one it is, and whether it is dark by now.
'use strict';

globalThis.Clock = (() => {
  // A day as a name, in the time of the place.
  const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  // By the clock and the season of a place like France, without asking where the phone is: the sun stands highest at a quarter to one, an hour
  // later in summer time; a day has 12.2 hours, 3.9 more at midsummer and 3.9 less at midwinter.
  function dark(d = new Date()) {
    const newYear = new Date(d.getFullYear(), 0, 1);
    const summerTime = (newYear.getTimezoneOffset() - d.getTimezoneOffset()) / 60;
    const half = (12.2 + 3.9 * Math.cos((2 * Math.PI * ((d - newYear) / 864e5 - 171)) / 365)) / 2;
    const fromNoon = d.getHours() + d.getMinutes() / 60 - 12.75 - summerTime;
    return fromNoon < -half - 0.2 || fromNoon > half + 0.1;
  }

  return { day, dark };
})();
