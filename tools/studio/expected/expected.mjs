// What every number in Bream has to be, worked out from DEFINITIONS.md alone.
// Pure functions: "today" is always a parameter, nothing here reads the clock.
// Where a definition could be read two ways, the choice is marked "READING".

import { readFileSync, writeFileSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const NB = '\u00a0';
const DAY_MS = 86_400_000;
export const METRICS = ['steps', 'distance', 'kcal', 'minutes'];
const KEY = { steps: 'steps', distance: 'metres', kcal: 'kcal', minutes: 'minutes', floors: 'flights' };

// ---------------------------------------------------------------- days

// A day is a text. All arithmetic is in UTC so that summer time cannot move a day.
const toMs = (day) => {
  const [y, m, d] = day.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};
const fromMs = (ms) => new Date(ms).toISOString().slice(0, 10);
export const addDays = (day, n) => fromMs(toMs(day) + n * DAY_MS);
export const weekday = (day) => (new Date(toMs(day)).getUTCDay() + 6) % 7; // 0 = Monday
export const monday = (day) => addDays(day, -weekday(day));
const monthShift = (month, n) => {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
};
const monthDays = (month) => {
  const out = [];
  for (let d = `${month}-01`; d.startsWith(month); d = addDays(d, 1)) out.push(d);
  return out;
};
function* span(from, to) {
  for (let d = from; d <= to; d = addDays(d, 1)) yield d;
}

// ---------------------------------------------------------------- texts

const group = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, NB);
export const fmtCount = (v) => (v == null ? null : group(Math.floor(v + 1e-9)));
export const fmtShort = (n) => {
  if (n == null) return null;
  if (n < 10_000) return fmtCount(n);
  if (n < 1_000_000) return `${Math.floor(n / 1000)}${NB}k`;
  const tenths = Math.floor(n / 100_000);
  return `${group(Math.floor(tenths / 10))}${tenths % 10 ? `,${tenths % 10}` : ''}${NB}M`;
};
export const fmtDistance = (m) => {
  if (m == null) return null;
  const x = m + 1e-6;
  if (x < 1000) return `${Math.floor(x / 10) * 10}${NB}m`;
  const tenths = Math.floor(x / 100);
  return `${group(Math.floor(tenths / 10))},${tenths % 10}${NB}km`;
};
export const fmtDuration = (minutes) => {
  if (minutes == null) return null;
  const t = Math.floor(minutes + 1e-9);
  if (t < 60) return `${t}${NB}min`;
  return `${group(Math.floor(t / 60))}${NB}h${NB}${String(t % 60).padStart(2, '0')}`;
};
const oneDecimal = (v) => {
  const t = Math.round(v * 10 + 1e-7);
  return `${group(Math.floor(t / 10))},${t % 10}`;
};
export const fmtWeight = (kg) => (kg == null ? null : `${oneDecimal(kg)}${NB}kg`);
const FORMAT = { steps: fmtCount, distance: fmtDistance, kcal: fmtCount, minutes: fmtDuration, floors: fmtCount };

const vt = (value, format = fmtCount) => ({ value, text: value == null ? null : format(value) });
// READING: the sign of a difference is written "+" or "-", and nothing when the text is a zero.
const signed = (value, format) => {
  if (value == null) return { value: null, text: null };
  const text = format(Math.abs(value));
  const zero = !/[1-9]/.test(text);
  return { value, text: zero ? text : (value > 0 ? '+' : '-') + text };
};

// ---------------------------------------------------------------- what is given

export function context(truth, today, goals = [], rest = 2) {
  const days = truth.days ?? [];
  const t = today ?? days.at(-1)?.day;
  if (!t) throw new Error('no day to call today');
  const sorted = [...goals].sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0));
  const byDay = new Map(days.filter((d) => d.day <= t).map((d) => [d.day, d]));
  const any = {};
  for (const m of [...METRICS, 'floors']) {
    any[m] = [...byDay.values()].some((d) => d[KEY[m]] != null && (m === 'steps' ? d.steps >= 1 : d[KEY[m]] > 0));
  }
  const hours = new Map();
  for (const h of truth.hours ?? []) {
    const [day, clock] = h.hour.split('T');
    if (day > t || h.steps == null) continue;
    const k = `${day}T${clock.slice(0, 2)}`;
    hours.set(k, (hours.get(k) ?? 0) + h.steps); // the repeated hour in October adds up
  }
  return { today: t, byDay, any, hours, goals: sorted, rest };
}

// The value of a measure on a day, or null when there is nothing to be seen.
export function valueOf(ctx, day, metric = 'steps') {
  if (day > ctx.today) return null;
  const raw = ctx.byDay.get(day)?.[KEY[metric]];
  let v = raw ?? null;
  // READING: "0 is nothing to be seen" is said of steps only; a written 0 kcal or minutes stays 0.
  if (metric === 'steps' && v != null) v = Math.floor(v) >= 1 ? Math.floor(v) : null;
  // READING: "a today without any is 0" holds measure by measure (floors excluded: not listed).
  if (v == null && day === ctx.today && metric !== 'floors' && ctx.any[metric]) v = 0;
  return v;
}

export function goalOf(ctx, day) {
  const { goals } = ctx;
  if (!goals.length) return null;
  let found = null;
  for (const g of goals) if (g.from <= day) found = g.steps;
  if (found != null) return found;
  return day >= monday(goals[0].from) ? goals[0].steps : null;
}

export function reached(ctx, day) {
  const goal = goalOf(ctx, day);
  const steps = valueOf(ctx, day);
  return goal != null && steps != null && steps >= goal;
}

// ---------------------------------------------------------------- typical and proposed

export function typicalDay(ctx) {
  const list = [];
  for (let i = 1; i <= 28; i++) {
    const v = valueOf(ctx, addDays(ctx.today, -i));
    if (v != null && v >= 100) list.push(v);
  }
  if (list.length < 7) return null;
  list.sort((a, b) => a - b);
  const mid = list.length >> 1;
  return list.length % 2 ? list[mid] : Math.floor((list[mid - 1] + list[mid]) / 2);
}

export function proposedGoal(typical) {
  if (typical == null) return null;
  // Worked in hundredths of a step, so that halves round exactly.
  let h;
  if (typical < 5000) h = typical * 115;
  else if (typical < 7500) h = typical * 110;
  else if (typical < 10000) h = Math.min(typical * 105, 1_000_000);
  else h = typical * 100;
  const step = h < 500_000 ? 250 : 500; // "the result" is the product, before rounding
  const rounded = Math.floor((h + step * 50) / (step * 100)) * step; // halves go up
  return Math.min(40000, Math.max(500, rounded));
}

// ---------------------------------------------------------------- week

export function week(ctx) {
  const from = monday(ctx.today);
  const days = [];
  let done = 0;
  for (let i = 0; i < 7; i++) {
    const day = addDays(from, i);
    const goal = goalOf(ctx, day);
    const ok = day <= ctx.today && reached(ctx, day);
    if (ok) done++;
    // READING: in this order: future, no goal, reached (also today), today, not.
    let status;
    if (day > ctx.today) status = 'future';
    else if (goal == null) status = 'no goal';
    else if (ok) status = 'reached';
    else if (day === ctx.today) status = 'today';
    else status = 'not';
    days.push({ day, steps: vt(valueOf(ctx, day)), goal: vt(goal), status, isToday: day === ctx.today });
  }
  const wanted = 7 - ctx.rest;
  return { from, to: addDays(from, 6), days, done, wanted, full: done >= wanted };
}

// ---------------------------------------------------------------- series

// One walk forward, week by week. For each day it gives what the counting would
// show if that day were today. The test file holds the slow version from the wording.
export function seriesHistory(ctx) {
  const out = [];
  if (!ctx.goals.length) return out;
  const start = monday(ctx.goals[0].from);
  let carry = { length: 0, from: null, to: null }; // as of the Sunday before
  for (let w = start; w <= ctx.today; w = addDays(w, 7)) {
    const hits = []; // days with the goal in this week, after the last break
    const misses = []; // { day, hitsBefore }
    let shown = carry;
    for (let i = 0; i < 7; i++) {
      const day = addDays(w, i);
      if (day > ctx.today) break;
      const ok = reached(ctx, day);
      if (ok) hits.push(day);
      // as of this day: the misses before it (it is a hit, or it changes nothing)
      shown = join(carry, hits, misses, ctx.rest);
      out.push({ day, ...shown });
      if (!ok) misses.push({ day, hitsBefore: hits.length });
    }
    carry = join(carry, hits, misses, ctx.rest); // now the Sunday counts as a past day too
  }
  return out;
}

function join(carry, hits, misses, rest) {
  let kept = hits;
  let before = carry;
  if (misses.length > rest) {
    // the (rest+1)th miss counted from the newest ends the series there
    const end = misses[misses.length - 1 - rest];
    kept = hits.slice(end.hitsBefore);
    before = { length: 0, from: null, to: null };
  }
  return {
    length: before.length + kept.length,
    from: before.from ?? kept[0] ?? null,
    to: kept.at(-1) ?? before.to,
  };
}

export function series(ctx) {
  const last = seriesHistory(ctx).at(-1);
  return last ? { length: last.length, from: last.from, to: last.to } : { length: 0, from: null, to: null };
}

export function longestSeries(ctx) {
  let best = { length: 0, from: null, to: null };
  // READING: of two equally long series, the earlier one.
  for (const s of seriesHistory(ctx)) if (s.length > best.length) best = { length: s.length, from: s.from, to: s.to };
  return best;
}

// ---------------------------------------------------------------- stretches

function totalOf(ctx, days, metric) {
  let sum = null;
  for (const d of days) {
    const v = valueOf(ctx, d, metric);
    if (v != null) sum = (sum ?? 0) + v;
  }
  return sum;
}

export function averageOf(ctx, days, metric = 'steps') {
  let sum = 0;
  let n = 0;
  for (const d of days) {
    if (d >= ctx.today) continue;
    const v = valueOf(ctx, d, metric);
    if (v != null && v > 0) {
      sum += v;
      n++;
    }
  }
  if (!n) return null;
  return metric === 'steps' ? Math.floor(sum / n) : sum / n;
}

export function bestOf(ctx, days, metric = 'steps') {
  let best = null;
  for (const d of days) {
    const v = valueOf(ctx, d, metric);
    if (v != null && v > 0 && (!best || v > best.value)) best = { value: v, day: d };
  }
  return best;
}

export function stretch(ctx, period, back) {
  if (period === 'day') {
    const day = addDays(ctx.today, -back);
    return { from: day, to: day, days: [day] };
  }
  if (period === 'week') {
    const from = addDays(monday(ctx.today), -7 * back);
    return { from, to: addDays(from, 6), days: [...span(from, addDays(from, 6))] };
  }
  if (period === 'month') {
    const days = monthDays(monthShift(ctx.today.slice(0, 7), -back));
    return { from: days[0], to: days.at(-1), days };
  }
  // READING: a year is the calendar year, January to December, not the last twelve months.
  const y = Number(ctx.today.slice(0, 4)) - back;
  const from = `${y}-01-01`;
  const to = `${y}-12-31`;
  return { from, to, days: [...span(from, to)] };
}

export function range(ctx, metric, period, back) {
  const format = FORMAT[metric];
  const { from, to, days } = stretch(ctx, period, back);
  const before = stretch(ctx, period, back + 1);
  const average = averageOf(ctx, days, metric);
  // A day's average is its own number, both days whole ones: today is not over and is not compared. Each side as it is written, so that
  // what was moved is the difference of the two numbers one has seen.
  const other = averageOf(ctx, before.days, metric);
  const difference = average != null && other != null ? Math.floor(average + 1e-9) - Math.floor(other + 1e-9) : null;
  let bars;
  if (period === 'day') {
    bars = metric !== 'steps' ? [] : Array.from({ length: 24 }, (_, h) => {
      const hour = `${from}T${String(h).padStart(2, '0')}`;
      const raw = ctx.hours.get(hour);
      const v = raw != null && Math.floor(raw) >= 1 ? Math.floor(raw) : null;
      return { hour: `${hour}:00`, ...vt(v, format) };
    });
  } else if (period === 'year') {
    bars = Array.from({ length: 12 }, (_, i) => {
      const month = `${from.slice(0, 4)}-${String(i + 1).padStart(2, '0')}`;
      return { month, ...vt(averageOf(ctx, monthDays(month), metric), format), future: month > ctx.today.slice(0, 7) };
    });
  } else {
    bars = days.map((day) => ({ day, ...vt(valueOf(ctx, day, metric), format), future: day > ctx.today }));
  }
  const best = bestOf(ctx, days, metric);
  const out = {
    back, from, to,
    total: vt(totalOf(ctx, days, metric), format),
    average: vt(average, format),
    best: best ? { ...vt(best.value, format), day: best.day } : { value: null, text: null, day: null },
    difference: signed(difference, format),
    bars,
  };
  if (metric === 'steps') {
    // READING: "the days so far" includes today.
    const had = days.filter((d) => d <= ctx.today && goalOf(ctx, d) != null);
    out.goalDays = { done: had.filter((d) => reached(ctx, d)).length, of: had.length };
  }
  return out;
}

export function briskWeek(ctx, from, walks = []) {
  let sum = 0;
  for (const day of span(from, addDays(from, 6))) {
    if (day > ctx.today) break;
    const walked = walks.filter((w) => w.day === day).reduce((all, w) => all + (w.brisk || 0), 0);
    sum += Math.max(valueOf(ctx, day, 'minutes') ?? 0, walked);
  }
  return Math.floor(sum + 1e-9);
}

// ---------------------------------------------------------------- the challenge of the week

const median = (list) => {
  const s = [...list].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};
const toNearest = (v, step) => Math.max(step, Math.floor(v / step + 0.5 + 1e-9) * step);

// Every kind that could be asked in the week of today, each with how much and how far one is.
export function challenges(ctx) {
  const from = monday(ctx.today);
  const typical = typicalDay({ ...ctx, today: from });
  const before = [1, 2, 3, 4].map((n) => [...span(addDays(from, -7 * n), addDays(from, -7 * n + 6))])
    .filter((days) => days.some((d) => valueOf(ctx, d) > 0));
  const middle = (metric) => (before.length ? median(before.map((days) => totalOf(ctx, days, metric) ?? 0)) : 0);
  const days = [...span(from, ctx.today)];
  const week = (metric) => totalOf(ctx, days, metric) ?? 0;
  const out = {};
  if (typical != null) {
    out.pas = { target: toNearest((typical * 735) / 100, 1000), have: week('steps') };
    out.jour = { target: toNearest((typical * 3) / 2, 500), have: bestOf(ctx, days)?.value ?? 0 };
  }
  if (middle('floors') >= 1) out.etages = { target: toNearest((middle('floors') * 11) / 10, 1), have: Math.floor(week('floors')) };
  if (middle('distance') > 0) out.km = { target: toNearest((middle('distance') * 105) / 100, 500), have: Math.floor(week('distance')) };
  const minutes = middle('minutes');
  if (minutes > 0 && minutes < 150) out.minutes = { target: Math.min(150, toNearest((minutes * 11) / 10, 5)), have: Math.floor(week('minutes')) };
  return out;
}

// ---------------------------------------------------------------- records

function firstDayWithSteps(ctx) {
  let first = null;
  for (const d of ctx.byDay.keys()) if (valueOf(ctx, d) > 0 && (!first || d < first)) first = d;
  return first;
}

export function records(ctx, walks = []) {
  const begins = firstDayWithSteps(ctx);
  let bestDay = null;
  let bestWeek = null;
  let bestMonth = null;
  if (begins) {
    bestDay = bestOf(ctx, span(begins, ctx.today));
    for (let w = monday(begins); w <= ctx.today; w = addDays(w, 7)) {
      const total = totalOf(ctx, span(w, addDays(w, 6)), 'steps');
      if (total > 0 && (!bestWeek || total > bestWeek.value)) bestWeek = { value: total, from: w, to: addDays(w, 6) };
    }
    for (let m = begins.slice(0, 7); m <= ctx.today.slice(0, 7); m = monthShift(m, 1)) {
      const days = monthDays(m);
      const whole = days.filter((d) => d < ctx.today && valueOf(ctx, d) > 0).length;
      if (whole < 14) continue;
      // READING: the averages compared are the rounded-down ones; equal ones: the earlier.
      const avg = averageOf(ctx, days);
      if (!bestMonth || avg > bestMonth.value) bestMonth = { value: avg, month: m };
    }
  }
  // READING: the longest walk is the one of the most metres.
  let walk = null;
  for (const w of pastWalks(walks, ctx.today)) if (!walk || w.metres > walk.metres) walk = w;
  const longest = longestSeries(ctx);
  return {
    begins,
    bestDay: bestDay ? { ...vt(bestDay.value), day: bestDay.day } : null,
    bestWeek: bestWeek ? { ...vt(bestWeek.value), from: bestWeek.from, to: bestWeek.to } : null,
    bestMonth: bestMonth ? { ...vt(bestMonth.value), month: bestMonth.month } : null,
    longestSeries: { ...vt(longest.length), from: longest.from, to: longest.to },
    longestWalk: walk ? {
      ...vt(walk.metres, fmtDistance),
      day: walk.day,
      steps: vt(walk.steps ?? null),
      duration: vt(walk.seconds ?? null, (s) => fmtDuration(s / 60)),
    } : null,
  };
}

const pastWalks = (walks, today) =>
  walks.filter((w) => w.day <= today).sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));

// ---------------------------------------------------------------- achievements

const seasonOf = (day) => {
  const y = Number(day.slice(0, 4));
  const m = Number(day.slice(5, 7));
  if (m >= 3 && m <= 5) return ['printemps', y];
  if (m >= 6 && m <= 8) return ['ete', y];
  if (m >= 9 && m <= 11) return ['automne', y];
  return ['hiver', m === 12 ? y + 1 : y]; // a winter is named by the year it ends in
};

export function achievements(ctx, walks = []) {
  const out = {};
  // READING: ids are value-based (but-10, sem-4), like jour-10 and bal-10.
  const add = (id, day, have, need, format = fmtCount) => {
    out[id] = { day: day ?? null, have: vt(have, format), need: vt(need, format) };
  };
  const firstDays = [...ctx.byDay.keys()].sort();
  const start = firstDays[0];
  const goalStart = ctx.goals.length ? monday(ctx.goals[0].from) : null;
  const all = start ? [...span(goalStart && goalStart < start ? goalStart : start, ctx.today)] : [];
  const begins = firstDayWithSteps(ctx);

  // running measures, each a list of [day, value reached on that day]
  const single = [];
  const metres = [];
  const floors = [];
  const goalDays = [];
  const fullWeeks = [];
  const seasonDays = { printemps: [], ete: [], automne: [], hiver: [] };
  const perSeason = new Map();
  let best = 0, dist = 0, fl = 0, goals = 0, weeks = 0, inWeek = 0, weekOf = null;
  let gap = 0, longestGap = 0, back = null;

  for (const day of all) {
    const steps = valueOf(ctx, day);
    best = Math.max(best, steps ?? 0);
    single.push([day, steps ?? 0]);
    dist += valueOf(ctx, day, 'distance') ?? 0;
    metres.push([day, dist]);
    fl += valueOf(ctx, day, 'floors') ?? 0;
    floors.push([day, fl]);
    if (monday(day) !== weekOf) {
      weekOf = monday(day);
      inWeek = 0;
    }
    if (reached(ctx, day)) {
      goalDays.push([day, ++goals]);
      if (++inWeek === 7 - ctx.rest) fullWeeks.push([day, ++weeks]);
      const [name, year] = seasonOf(day);
      const n = (perSeason.get(`${name}-${year}`) ?? 0) + 1;
      perSeason.set(`${name}-${year}`, n);
      seasonDays[name].push([day, n]);
    }
    if (begins && day >= begins) {
      if (steps > 0) {
        if (gap >= 3 && !back) back = day;
        gap = 0;
      } else if (day < ctx.today) {
        gap++;
        longestGap = Math.max(longestGap, gap);
      }
    }
  }
  const when = (list, need) => list.find(([, v]) => v >= need - 1e-6)?.[0] ?? null;

  for (const n of [5, 10, 20, 30]) add(`jour-${n}`, when(single, n * 1000), best, n * 1000);
  [42, 125, 777, 1006, 2850, 6650].forEach((km, i) => add(`eau-${i}`, when(metres, km * 1000), dist, km * 1000, fmtDistance));
  [110, 1602, 2950].forEach((n, i) => add(`haut-${i + 1}`, when(floors, n), fl, n));
  for (const n of [1, 10, 50, 150]) add(`but-${n}`, when(goalDays, n), goals, n);
  for (const n of [1, 4, 12, 40]) add(`sem-${n}`, when(fullWeeks, n), weeks, n);
  for (const [name, list] of Object.entries(seasonDays)) {
    // READING: "how far" is the best such season so far; the running one is given beside it.
    add(name, when(list, 10), list.reduce((m, [, v]) => Math.max(m, v), 0), 10);
    const [now, year] = seasonOf(ctx.today);
    out[name].current = now === name ? perSeason.get(`${now}-${year}`) ?? 0 : 0;
  }
  const mine = pastWalks(walks, ctx.today);
  for (const n of [1, 10, 50]) add(`bal-${n}`, mine[n - 1]?.day, mine.length, n);
  add('bal-long', mine.find((w) => w.metres >= 10000)?.day, mine.reduce((m, w) => Math.max(m, w.metres), 0), 10000, fmtDistance);
  add('retour', back, longestGap, 3);
  return out;
}

// Those that Health knows nothing of: how far, and what each asks for.
export function otherAchievements({ places = 3, sent = 0, received = 0 } = {}) {
  const out = {};
  for (const n of [1, 5, 10, 19]) out[`ile-${n}`] = { earned: places >= n, have: places, need: n };
  out['carte-1'] = { earned: sent >= 1, have: sent, need: 1 };
  out['carte-2'] = { earned: received >= 1, have: received, need: 1 };
  return out;
}

// ---------------------------------------------------------------- weight

export function calendarDay(at, tz = 'Europe/Paris') {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' })
      .formatToParts(new Date(at)).map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day}`;
}

// The same date n months earlier; a month that is too short gives its last day.
export const monthsBefore = (day, n) => {
  const month = monthShift(day.slice(0, 7), -n);
  const last = monthDays(month).at(-1);
  const same = `${month}-${day.slice(8)}`;
  return same < last ? same : last;
};

export function weightTrend(weighings = [], today, tz = 'Europe/Paris') {
  const perDay = new Map();
  const sorted = weighings.filter((w) => w.kg >= 20 && w.kg <= 400).sort((a, b) => a.at - b.at);
  for (const w of sorted) {
    const day = calendarDay(w.at, tz);
    if (!today || day <= today) perDay.set(day, { day, at: w.at, kg: w.kg }); // the last of a day wins
  }
  const out = [];
  let trend = null;
  let last = null;
  for (const w of perDay.values()) {
    trend = trend == null ? w.kg : trend + (1 - 0.9 ** ((toMs(w.day) - toMs(last)) / DAY_MS)) * (w.kg - trend);
    last = w.day;
    out.push({ ...w, trend });
  }
  return out;
}

export function weight(weighings, { today, height = null, tz = 'Europe/Paris', aimDay = null } = {}) {
  const points = weightTrend(weighings, today, tz);
  const last = points.at(-1) ?? null;
  // READING: the index is that of the last weighing; the one of the trend is given beside it.
  const index = (kg) => {
    if (kg == null || !height) return { value: null, text: null };
    const v = Math.round((kg / (height * height)) * 10 + 1e-7) / 10;
    return { value: v, text: oneDecimal(v) };
  };
  // READING: the day the aim was chosen is not among the settings; without --aim-day it is today.
  const chosen = aimDay ?? today;
  const at = points.filter((p) => !chosen || p.day <= chosen).at(-1);
  const aim = at && height ? Math.max(at.trend * 0.95, 18.5 * height * height) : null;
  const show = (p) => ({ day: p.day, at: p.at, kg: vt(p.kg, fmtWeight), trend: vt(p.trend, fmtWeight) });
  const since = (months) => {
    if (points.length < 2 || !today) return { from: null, change: null };
    const then = points.filter((p) => p.day <= monthsBefore(today, months)).at(-1) ?? points[0];
    return then === last ? { from: null, change: null } : { from: then.trend, change: last.trend - then.trend };
  };
  return {
    changes: { month: since(1), quarter: since(3), year: since(12) },
    points: points.map(show),
    last: last ? show(last) : null,
    bmi: index(last?.kg ?? null),
    bmiOfTrend: index(last?.trend ?? null),
    aim: { ...vt(aim, fmtWeight), chosen: aim == null ? null : chosen },
  };
}

// ---------------------------------------------------------------- all of it

export function expected(truth, {
  today, goals = [], rest = 2, walks = [], weighings = [], height = null, tz = 'Europe/Paris', aimDay = null,
} = {}) {
  const ctx = context(truth, today, goals, rest);
  const t = ctx.today;
  const goal = goalOf(ctx, t);
  const steps = valueOf(ctx, t);
  const typical = typicalDay(ctx);
  const current = series(ctx);
  const longest = longestSeries(ctx);
  const one = (m) => vt(valueOf(ctx, t, m), FORMAT[m]);
  const ranges = {};
  for (const m of METRICS) {
    ranges[m] = {};
    for (const p of ['day', 'week', 'month', 'year']) ranges[m][p] = [0, 1, 2, 3].map((b) => range(ctx, m, p, b));
  }
  for (const r of ranges.steps.week) r.brisk = briskWeek(ctx, r.from, walks);
  const ever = totalOf(ctx, [...ctx.byDay.keys()], 'steps');
  return {
    today: {
      day: t,
      steps: one('steps'),
      distance: one('distance'),
      kcal: one('kcal'),
      minutes: one('minutes'),
      floors: one('floors'),
      goal: vt(goal),
      reached: goal == null ? null : reached(ctx, t),
      missing: vt(goal == null ? null : Math.max(0, goal - (steps ?? 0))),
    },
    typical: vt(typical),
    proposed: vt(proposedGoal(typical)),
    week: week(ctx),
    series: { ...vt(current.length), from: current.from, to: current.to },
    total: vt(ever, fmtShort),
    challenges: challenges(ctx),
    longestSeries: { ...vt(longest.length), from: longest.from, to: longest.to },
    ranges,
    records: records(ctx, walks),
    achievements: achievements(ctx, walks),
    weight: weight(weighings, { today: t, height, tz, aimDay }),
  };
}

// ---------------------------------------------------------------- command line

const USAGE = "node expected.mjs <truth.json> [--today YYYY-MM-DD] [--goals '<json>'] [--rest 2] [--walks <file.json>] [--weighings <file.json>] [--height 1.70] [--aim-day YYYY-MM-DD] [--tz Europe/Paris] [--out <file.json>]";

function main(argv) {
  const flags = {};
  let file = null;
  const known = ['today', 'goals', 'rest', 'walks', 'weighings', 'height', 'aim-day', 'tz', 'out'];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const name = a.slice(2);
      if (!known.includes(name) || argv[i + 1] === undefined) throw new Error(`bad option ${a}\n${USAGE}`);
      flags[name] = argv[++i];
    } else if (!file) file = a;
    else throw new Error(`one truth file only\n${USAGE}`);
  }
  if (!file) throw new Error(USAGE);
  for (const k of ['today', 'aim-day']) {
    if (flags[k] && !/^\d{4}-\d{2}-\d{2}$/.test(flags[k])) throw new Error(`--${k} must be YYYY-MM-DD`);
  }
  const rest = flags.rest === undefined ? 2 : Number(flags.rest);
  if (!Number.isInteger(rest) || rest < 0 || rest > 5) throw new Error('--rest must be 0 to 5');
  const height = flags.height === undefined ? null : Number(flags.height);
  if (height != null && !(height > 0.5 && height < 3)) throw new Error('--height is in metres');
  const json = (p) => JSON.parse(readFileSync(p, 'utf8'));
  const result = expected(json(file), {
    today: flags.today,
    goals: flags.goals ? JSON.parse(flags.goals) : [],
    rest,
    walks: flags.walks ? json(flags.walks) : [],
    weighings: flags.weighings ? json(flags.weighings) : [],
    height,
    tz: flags.tz ?? 'Europe/Paris',
    aimDay: flags['aim-day'] ?? null,
  });
  const text = JSON.stringify(result, null, 1) + '\n';
  if (flags.out) writeFileSync(flags.out, text);
  else process.stdout.write(text);
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  try {
    main(process.argv.slice(2));
  } catch (e) {
    process.stderr.write(`${e.message}\n`);
    process.exitCode = 1;
  }
}
