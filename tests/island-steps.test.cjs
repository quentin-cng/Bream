const assert = require('node:assert/strict');
const test = require('node:test');

require('../modules/bream-island/game/steps.js');
const { again, begin, credit, sound } = globalThis.Steps;

test('the steps of the day count from midnight on, whatever the hour of the first link', () => {
  const book = begin(new Date(2026, 11, 25, 22, 47));
  assert.equal(book.since, new Date(2026, 11, 25).getTime());
  const first = credit(book, 6240);
  assert.equal(first.fresh, 6240);
  assert.equal(credit(first.book, 6240).fresh, 0);
});

test('steps of days on which the game stayed closed are paid once', () => {
  let { book } = credit(begin(new Date(2026, 11, 25, 9)), 1000);
  const later = credit(book, 1000 + 7000 + 5200 + 300); // two whole days and a morning later
  assert.equal(later.fresh, 12500);
  ({ book } = later);
  assert.equal(credit(book, 13500).fresh, 0);
  assert.equal(credit(book, 13512).fresh, 12);
});

test('a smaller total gives nothing and takes nothing back', () => {
  const { book } = credit(begin(), 5000);
  const less = credit(book, 4200);
  assert.deepEqual(less, { fresh: 0, book });
  assert.equal(credit(less.book, 5100).fresh, 100);
});

test('no reading, no steps', () => {
  const book = begin();
  for (const total of [null, undefined, NaN, -3, 0, '12']) assert.deepEqual(credit(book, total), { fresh: 0, book });
});

test('only whole steps are paid, and none twice', () => {
  const first = credit(begin(), 100.9);
  assert.equal(first.fresh, 100);
  assert.equal(credit(first.book, 101.2).fresh, 1);
});

test('linked once more on the same phone, the book goes on', () => {
  const book = again({ since: 1000, counted: 5000 }, false, new Date(2026, 11, 26, 14));
  assert.deepEqual(credit(book, 5600), { fresh: 600, book: { since: 1000, counted: 5600 } });
  assert.deepEqual(credit(book, 5000), { fresh: 0, book: { since: 1000, counted: 5000 } });
  assert.deepEqual(credit(book, 0), { fresh: 0, book }); // nothing is read yet: that decides nothing
});

test('a new phone that knows far less than was counted: the book begins anew, and no step is paid twice', () => {
  const now = new Date(2026, 11, 26, 14);
  const first = credit(again({ since: 1000, counted: 400_000 }, false, now), 3000);
  assert.deepEqual(first, { fresh: 0, book: { since: new Date(2026, 11, 26).getTime(), counted: 0 } });
  assert.equal(credit(first.book, 2600).fresh, 2600); // those of this day
  // Steps of this day had been counted: only those from now on.
  assert.deepEqual(credit(again({ since: 1000, counted: 400_000 }, true, now), 3000).book, { since: now.getTime(), counted: 0 });
  assert.equal(again(null, false, now).counted, 0); // no book, or a broken one
});

test('a broken book is noticed', () => {
  assert.equal(sound(begin()), true);
  for (const book of [null, {}, { since: 5 }, { since: 5, counted: -1 }, { since: 'x', counted: 1 }]) assert.equal(sound(book), false);
});
