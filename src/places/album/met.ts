// The island keeps no dates. Who has moved in, and the stamps of the island, are written down on the day it first tells of them, whether
// the Album is looked at or not.
import { keep } from '../../keep';
import { dayOf } from '../../rules/day';
import { stampsOf, withKept } from '../../rules/stamps';

export function note() {
  const { island, met = {}, stamps } = keep.get();
  if (!island) return;
  const today = dayOf(new Date());
  const arrived = island.who.filter((who) => !met[who]);
  const { news } = withKept(stampsOf({ days: [], today, goals: [], rest: 2, island }), stamps);
  if (!arrived.length && !news) return;
  keep.set({
    met: { ...met, ...Object.fromEntries(arrived.map((who) => [who, today])) },
    ...(news ? { stamps: news } : null),
  });
}

keep.subscribe(note);
