// Real steps into paint, each of them once. The phone tells how many steps were taken since a fixed moment; what it says beyond the steps
// that were counted before is new. So no day is lost on which the game stayed closed, midnight and time zones change nothing, and steps
// that a watch hands in late still count.
'use strict';

globalThis.Steps = (() => {
  // The book of an island whose steps begin to count now: those of this day count too, from midnight on.
  const begin = (now = new Date()) => ({ since: new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime(), counted: 0 });

  // The book when Health may be read once more: it goes on. But a new phone may know far less than was counted, and then nothing would be new
  // for months. `again` is the moment from which its steps count in that case: this day, or now if some of this day were counted (`had`).
  // What is handed in later from before that moment never counts, so no step comes twice.
  const again = (book, had, now = new Date()) => (sound(book) ? { since: book.since, counted: book.counted, again: had ? now.getTime() : begin(now).since } : begin(now));

  // A new reading: { fresh: how many of them are new, book: to be kept instead of the old one }. A smaller total (steps were deleted in
  // Health, or a watch and a phone turned out to have counted the same walk) gives nothing and takes nothing back; only the first one
  // after `again` begins the book anew.
  function credit(book, total) {
    if (!Number.isFinite(total)) return { fresh: 0, book };
    if (Number.isFinite(book.again) && total > 0) {
      if (total < book.counted) return { fresh: 0, book: { since: book.again, counted: 0 } };
      book = { since: book.since, counted: book.counted };
    }
    if (total <= book.counted) return { fresh: 0, book };
    const counted = Math.floor(total);
    return { fresh: counted - book.counted, book: { ...book, counted } };
  }

  const sound = (book) => Number.isFinite(book?.since) && Number.isFinite(book?.counted) && book.counted >= 0;

  return { begin, again, credit, sound };
})();
