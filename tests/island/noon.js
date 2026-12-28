// It is noon outside when the page opens: {"first": "@noon.js"}. Evening falls by the clock, and most tests want to see by day.
// outside(22.5) makes it half past ten at night; the clock goes on from there.
(() => {
  const Real = Date;
  let off = 0;
  window.outside = (hours) => { off = new Real().setHours(0, hours * 60, 0, 0) - Real.now(); };
  window.Date = class extends Real {
    constructor(...when) { super(...(when.length ? when : [Real.now() + off])); }

    static now() { return Real.now() + off; }
  };
  window.outside(12);
})();
