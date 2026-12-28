// The app's tests have a day of their own: 26 December 2026, half past nine in the evening, and the clock goes on from there, through a
// reload too. What the made-up days hold goes by the date, and how much of today has been walked by the hour: {"first": "@clock.js"}.
(() => {
  const Real = Date;
  const off = Number(sessionStorage.getItem('clock') ?? new Real(2026, 11, 26, 21, 30).getTime() - Real.now());
  sessionStorage.setItem('clock', off);
  window.Date = class extends Real {
    constructor(...when) { super(...(when.length ? when : [Real.now() + off])); }

    static now() { return Real.now() + off; }
  };
})();
