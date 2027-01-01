// The stamps of the Album (docs/design/2026-12-26-app/PLAN.md, section 10): when each was earned, worked out from the whole history, so
// that what was walked before Bream counts too.
import type { IslandState } from '../game/messages';
import type { Day } from '../health/source';
import '../../modules/bream-island/game/pieces.js';
import { stepsByDay } from './count';
import { daysBetween, mondayOf } from './day';
import { goalOn, type Goal } from './goal';
import { allDrawings } from './isles';

const { PIECES } = globalThis as unknown as { PIECES: { id: string; steps: number; on?: string }[] };
const KIND = new Map(PIECES.map((piece) => [piece.id, piece]));

export type Walk = { day: string; metres: number };

/** day: when it was earned, null while it is not. have and need in what the group counts: steps, km, floors, days, weeks, drawings, walks. */
export type Stamp = { id: string; day: string | null; have: number; need: number };

export const GROUPS = [
  { key: 'jour', ids: ['jour-5', 'jour-10', 'jour-20', 'jour-30'] },
  { key: 'eau', ids: ['eau-0', 'eau-1', 'eau-2', 'eau-3', 'eau-4', 'eau-5'] },
  { key: 'haut', ids: ['haut-1', 'haut-2', 'haut-3'] },
  { key: 'but', ids: ['but-1', 'but-10', 'but-50', 'but-150'] },
  { key: 'sem', ids: ['sem-1', 'sem-4', 'sem-12', 'sem-40'] },
  { key: 'saison', ids: ['printemps', 'ete', 'automne', 'hiver'] },
  { key: 'ile', ids: ['ile-1', 'ile-5', 'ile-10', 'ile-19'] },
  { key: 'bal', ids: ['bal-1', 'bal-10', 'bal-50', 'bal-long'] },
  { key: 'gens', ids: ['carte-1', 'carte-2', 'retour'] },
] as const;

type Group = (typeof GROUPS)[number]['key'];

const NEED: Record<string, number> = {
  'jour-5': 5000, 'jour-10': 10000, 'jour-20': 20000, 'jour-30': 30000,
  'eau-0': 42, 'eau-1': 125, 'eau-2': 777, 'eau-3': 1006, 'eau-4': 2850, 'eau-5': 6650,
  'haut-1': 110, 'haut-2': 1602, 'haut-3': 2950,
  'but-1': 1, 'but-10': 10, 'but-50': 50, 'but-150': 150,
  'sem-1': 1, 'sem-4': 4, 'sem-12': 12, 'sem-40': 40,
  printemps: 10, ete: 10, automne: 10, hiver: 10,
  'ile-1': 1, 'ile-5': 5, 'ile-10': 10, 'ile-19': 19,
  'bal-1': 1, 'bal-10': 10, 'bal-50': 50, 'bal-long': 10,
  'carte-1': 1, 'carte-2': 1, retour: 1,
};

type Entry = [day: string, amount: number]; // oldest first

/** All that the entries add up to, and the day on which that first came to `need`. */
function summed(entries: Entry[], need: number) {
  let sum = 0;
  let day: string | null = null;
  for (const [date, amount] of entries) {
    sum += amount;
    if (day === null && sum >= need) day = date;
  }
  return { have: sum, day };
}

/** The highest single one, and the first day that had `need`. */
function single(entries: Entry[], need: number) {
  let most = 0;
  let day: string | null = null;
  for (const [date, amount] of entries) {
    most = Math.max(most, amount);
    if (day === null && amount >= need) day = date;
  }
  return { have: most, day };
}

// Seasons by their months. A winter is named by the year its December lies in.
function seasonOf(day: string) {
  const month = Number(day.slice(5, 7));
  const name = month < 3 || month === 12 ? 'hiver' : month < 6 ? 'printemps' : month < 9 ? 'ete' : 'automne';
  return { name, one: `${name} ${Number(day.slice(0, 4)) - (month < 3 ? 1 : 0)}` };
}

type Asked = {
  days: Day[];
  today: string;
  goals: Goal[];
  rest: number;
  island: IslandState | null;
  // Left out while the app has no walks and no cards: their stamps are then not there.
  walks?: Walk[];
  sent?: string[]; // the days a card was sent
  received?: string[];
};

export function stampsOf({ days, today, goals, rest, island, walks, sent, received }: Asked): Stamp[] {
  const steps: Entry[] = [...stepsByDay(days, today)];
  const metres: Entry[] = [];
  const floors: Entry[] = [];
  for (const day of days) {
    if (day.date > today) continue;
    if (day.metres !== null) metres.push([day.date, day.metres]);
    if (day.floors !== null) floors.push([day.date, day.floors]);
  }

  // Days with the goal, the weeks that they filled, the days of each season, and the days on which one came back.
  const wanted = 7 - Math.min(5, Math.max(0, rest));
  const reached: Entry[] = [];
  const full: Entry[] = [];
  const inWeek = new Map<string, number>();
  const inSeason = new Map<string, number>();
  const seasonDay: Record<string, string> = {};
  let back: string | null = null;
  let last: string | null = null;
  for (const [day, walked] of steps) {
    if (walked > 0) {
      if (back === null && last !== null && daysBetween(last, day) > 3) back = day;
      last = day;
    }
    const goal = goalOn(day, goals);
    if (goal === null || walked < goal) continue;
    reached.push([day, 1]);
    const monday = mondayOf(day);
    const count = (inWeek.get(monday) ?? 0) + 1;
    inWeek.set(monday, count);
    if (count === wanted) full.push([day, 1]);
    const { name, one } = seasonOf(day);
    const days = (inSeason.get(one) ?? 0) + 1;
    inSeason.set(one, days);
    if (days === NEED[name]) seasonDay[name] ??= day;
  }
  const now = seasonOf(today);

  // A place with colour: a painted drawing, or one that is being made larger and was painted before. One that was put away keeps its colours.
  // Those of all islands count.
  const painted = (island ? allDrawings(island) : []).filter(({ id, paint }) => {
    const kind = KIND.get(id);
    return kind !== undefined && (kind.on !== undefined || paint > kind.steps - 0.5);
  }).length;

  function one(group: Group, id: string): { have: number; day: string | null } | null {
    const need = NEED[id];
    if (group === 'jour') return single(steps, need);
    if (group === 'eau') {
      const { have, day } = summed(metres, need * 1000);
      return { have: Math.floor(have / 1000), day };
    }
    if (group === 'haut') {
      const { have, day } = summed(floors, need);
      return { have: Math.floor(have), day };
    }
    if (group === 'but') return summed(reached, need);
    if (group === 'sem') return summed(full, need);
    if (group === 'saison') return { have: now.name === id ? inSeason.get(now.one) ?? 0 : 0, day: seasonDay[id] ?? null };
    if (group === 'ile') return { have: painted, day: painted >= need ? today : null }; // the island keeps no dates
    if (group === 'bal') {
      if (!walks) return null;
      const sorted = [...walks].sort((a, b) => a.day.localeCompare(b.day));
      if (id !== 'bal-long') return summed(sorted.map(({ day }): Entry => [day, 1]), need);
      const { have, day } = single(sorted.map((walk): Entry => [walk.day, walk.metres]), need * 1000);
      return { have: Math.floor(have / 100) / 10, day };
    }
    if (id === 'retour') return { have: back ? 1 : 0, day: back };
    const cards = id === 'carte-1' ? sent : received;
    return cards ? summed([...cards].sort().map((day): Entry => [day, 1]), need) : null;
  }

  return GROUPS.flatMap(({ key, ids }) => ids.flatMap((id) => {
    const found = one(key, id);
    return found ? [{ id, day: found.day, have: found.have, need: NEED[id] }] : [];
  }));
}

/**
 * A stamp once earned stays, whatever Health forgets or the rest days become: its day is the earlier of what the history tells and what was
 * written down. `news` is what to write down now, null when that is nothing new.
 */
export function withKept(stamps: Stamp[], kept: Record<string, string>): { stamps: Stamp[]; news: Record<string, string> | null } {
  let news: Record<string, string> | null = null;
  const merged = stamps.map((stamp) => {
    const was = kept[stamp.id];
    const day = was && (!stamp.day || was < stamp.day) ? was : stamp.day;
    if (day && day !== was) (news ??= { ...kept })[stamp.id] = day;
    return { ...stamp, day };
  });
  return { stamps: merged, news };
}

/** The last ones that were earned, newest first; of one day, the one that asked for more. */
export const newest = (stamps: Stamp[], most: number): Stamp[] =>
  stamps.filter((stamp) => stamp.day !== null).reverse().sort((a, b) => b.day!.localeCompare(a.day!)).slice(0, most);

/** Those one is nearest to, by the share of what they ask; where that is equal, the first of each group before the second. */
export function nearest(stamps: Stamp[], most: number): Stamp[] {
  const place = (id: string) => Math.max(...GROUPS.map(({ ids }) => (ids as readonly string[]).indexOf(id)));
  return stamps.filter((stamp) => stamp.day === null).sort((a, b) => b.have / b.need - a.have / a.need || place(a.id) - place(b.id)).slice(0, most);
}
