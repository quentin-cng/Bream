import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useHistory, useHours } from '../../health/history';
import { useKeep } from '../../keep';
import { Card } from '../../look/Card';
import { Press, Segments } from '../../look/Press';
import { Sign, type IconName } from '../../look/Sign';
import { T } from '../../look/T';
import { C } from '../../look/theme';
import { dayName, distance, duration, letterOf, longDay, monthName, steps } from '../../numbers';
import { briskWeek } from '../../rules/brisk';
import { amountOn, firstOf, type Measure } from '../../rules/count';
import { dayOf, daysBetween } from '../../rules/day';
import { goalOn } from '../../rules/goal';
import { barsOf, compare, goalDaysOf, rangeOf, type Bar, type Kind as Range } from '../../rules/range';
import { weekOf } from '../../rules/week';
import { walker } from '../../walk/here';
import { useWalks } from '../../walk/walks';
import { words } from '../../words';
import { spanOf } from '../week/weeks';
import { Chart, type Col } from './Chart';
import type { Shown } from './shown';

const w = words.progress;

export type Counted = Exclude<Shown, 'weight'>;

/** Each kind of number that is counted day by day: where a day has it, its colour and its sign. */
export const KINDS: Record<Counted, { of: Measure; tone: typeof C.steps; icon: IconName }> = {
  steps: { of: 'steps', tone: C.steps, icon: 'footprints' },
  distance: { of: 'metres', tone: C.distance, icon: 'map-pin' },
  energy: { of: 'kcal', tone: C.energy, icon: 'lightning' },
  minutes: { of: 'minutes', tone: C.time, icon: 'timer' },
};

/** A number as large figures and, apart, its unit. */
function parts(kind: Counted, value: number): [string, string] {
  if (kind === 'steps') return [steps(value), 'pas'];
  if (kind === 'energy') return [steps(value), 'kcal'];
  if (kind === 'minutes') return value < 60 ? [String(Math.floor(value)), 'min'] : [duration(value), ''];
  const all = distance(value);
  const cut = all.lastIndexOf('\u00a0');
  return [all.slice(0, cut), all.slice(cut + 1)];
}

const written = (kind: Counted, value: number) => parts(kind, value).filter(Boolean).join('\u00a0');

const capital = (text: string) => text[0].toUpperCase() + text.slice(1);
const dateOf = (day: string, today: string) => `${capital(longDay(day))}${day.slice(0, 4) === today.slice(0, 4) ? '' : ` ${day.slice(0, 4)}`}`;

/** By day, week, month or year: the average, how it moved, its bars and four facts under them. */
export function Numbers({ kind }: { kind: Counted }) {
  const { days } = useHistory();
  const [picked, setRange] = useState<Range>('week');
  const [back, setBack] = useState(0);
  // Only steps are known by the hour.
  const range = picked === 'day' && kind !== 'steps' ? 'week' : picked;
  if (range !== picked) {
    setRange(range);
    setBack(0);
  }
  const ranges: Range[] = kind === 'steps' ? ['day', 'week', 'month', 'year'] : ['week', 'month', 'year'];
  const stretch = { kind, range, back, onBack: setBack };
  return (
    <>
      <View style={styles.segments}>
        <Segments label={w.period} of={ranges.map((key) => ({ key, name: w.ranges[key] }))} value={range} onChange={(key) => { setRange(key); setBack(0); }} />
      </View>
      {range === 'day' ? <OfDay {...stretch} day={rangeOf(range, days[days.length - 1].date, back).from} /> : <Stretch {...stretch} />}
    </>
  );
}

type Asked = { kind: Counted; range: Range; back: number; onBack(back: number): void; hours?: (number | null)[] };

// The hours are asked for only while one day is looked at.
function OfDay({ day, ...stretch }: Asked & { day: string }) {
  return <Stretch {...stretch} hours={useHours(day)} />;
}

function Stretch({ kind, range, back, onBack, hours }: Asked) {
  const { days } = useHistory();
  const { goals, gentle } = useKeep();
  const today = days[days.length - 1].date;
  const hour = new Date().getHours();
  const { of, tone } = KINDS[kind];
  const now = useMemo(() => barsOf(range, back, today, days, hours, hour, of), [range, back, today, days, hours, hour, of]);
  const before = useMemo(() => barsOf(range, back + 1, today, days, undefined, undefined, of).average, [range, back, today, days, of]);
  const first = useMemo(() => firstOf(days, today, of), [days, today, of]);

  const at = `${kind} ${range} ${back}`;
  const [held, setHeld] = useState<{ at: string; key: string } | null>(null);
  if (held && held.at !== at) setHeld(null); // something else is looked at
  const chosen = held?.at === at ? held.key : null;
  const bar = now.bars.find(({ key }) => key === chosen);

  const current = now.from <= today && today <= now.to;
  const dayGoal = range === 'day' ? goalOn(now.from, goals) : null;

  // How a day, or in a year the average day of a month, stands to the goal that held on it. Hours have no goal of their own.
  const judged = (one: Bar) => {
    if (kind !== 'steps' || range === 'day' || one.value === null) return null;
    const goal = goalOn(one.to < today ? one.to : today, goals);
    return goal === null ? null : one.value >= goal ? 'reached' : one.now ? 'open' : 'missed';
  };
  const goalWords = (state: 'reached' | 'open' | 'missed') => (state === 'missed' && range === 'year' ? w.goal.under : w.goal[state]);

  const colour = (one: Bar) => {
    if (kind !== 'steps') return one.now ? `${tone.sign}99` : tone.sign;
    // The hours of a day are coloured as that day is.
    const reached = range === 'day' ? dayGoal !== null && (now.total ?? 0) >= dayGoal : judged(one) === 'reached';
    const open = range === 'day' ? now.from === today : one.now;
    return reached ? C.green : open ? '#8cc79c' : '#bfe0c8';
  };

  const nameOfBar = (one: Bar) => (range === 'day' ? w.hours(Number(one.key))
    : range === 'year' ? `${capital(monthName(one.from))} ${one.from.slice(0, 4)}` : dateOf(one.from, today));
  const under = (one: Bar) => {
    if (range === 'week') return letterOf(one.from);
    if (range === 'year') return monthName(one.from)[0].toUpperCase();
    if (range === 'day') return Number(one.key) % 6 === 0 ? w.hour(Number(one.key)) : '';
    const date = Number(one.from.slice(8));
    return date % 7 === 1 ? String(date) : '';
  };
  const says = (one: Bar) => {
    const name = nameOfBar(one);
    if (one.future) return `${name}, ${w.future}`;
    if (one.value === null) return `${name}, ${w.nothing.toLowerCase()}`;
    const state = judged(one);
    const amount = gentle ? (state || !one.value ? null : w.walked.toLowerCase()) : `${written(kind, one.value)}${range === 'year' ? ` ${w.onAverage}` : ''}`;
    return [name, amount, state && goalWords(state).toLowerCase()].filter(Boolean).join(', ');
  };
  const lined = kind === 'steps' && !gentle && (range === 'week' || range === 'month');
  const cols: Col[] = now.bars.map((one) => ({ key: one.key, value: one.value, goal: lined ? goalOn(one.from, goals) : null, colour: colour(one), under: under(one), now: one.now, future: one.future, says: says(one) }));

  // What the head tells: the chosen bar, else the stretch. Without a whole day yet there is no average, only today.
  const value = bar ? bar.value : range === 'day' ? now.total : now.average ?? (current ? now.total : null);
  const label = bar ? (range === 'year' ? w.perDay(nameOfBar(bar)) : nameOfBar(bar))
    : range === 'day' ? dateOf(now.from, today) : now.average === null && value !== null ? w.today : w.average(now.from, now.to, today);

  // Beside the number: what a chosen bar says of the goal. Under it: the stretch against the one before.
  const state = bar ? judged(bar) : null;
  const badge = state && !gentle ? { text: goalWords(state), good: state === 'reached' } : null;
  const against = !bar && !gentle && now.average !== null && before !== null
    ? w.against(now.average - before, (amount) => (kind === 'steps' ? steps(amount) : written(kind, amount)), range, back > 0) : null;

  // Without the numbers: the same in words.
  let told = '';
  if (gentle && bar) {
    const step = range === 'day' ? null : compare(bar.value, now.average);
    told = state ? goalWords(state) : !bar.value ? w.nothing : step === null ? w.walked : w.usual(step);
  } else if (gentle) {
    const step = compare(now.average, before);
    told = step !== null ? w.compared(step, w.than[range]) : value !== null ? w.alone[range] : w.nothing;
  }

  const name = range === 'day' ? w.ago(daysBetween(now.from, today))
    : range === 'week' ? spanOf(now.from, today).join(' – ')
      : range === 'month' ? `${monthName(now.from)} ${now.from.slice(0, 4)}` : now.from.slice(0, 4);

  return (
    <>
      <View style={[styles.head, !gentle && styles.compared]}>
        {(!gentle || bar) && <T as="small" soft>{label}</T>}
        <View style={styles.line}>
          <View accessible style={gentle ? styles.fits : null}>
            {gentle ? <T as="h2">{told}</T> : value === null ? <T as="h1" soft style={styles.nothing}>{w.nothing}</T> : (
              <View style={styles.number}>
                <T as="count" numberOfLines={1}>{parts(kind, value)[0]}</T>
                <T soft>{parts(kind, value)[1]}</T>
              </View>
            )}
          </View>
          {badge && (
            <View accessible style={[styles.badge, badge.good && styles.good]}>
              <T as="small" strong colour={badge.good ? C.steps.words : C.soft}>{badge.text}</T>
            </View>
          )}
        </View>
        {against && (
          <View accessible accessibilityLabel={against.text} style={styles.against}>
            {against.way && <Sign of={against.way === 'up' ? 'arrow-up' : 'arrow-down'} size={13} colour={C.soft} bold />}
            <T as="small" soft style={styles.fits}>{against.text}</T>
          </View>
        )}
      </View>
      <View style={styles.span}>
        <T as="small" soft style={styles.fits}>{name}</T>
        <View style={styles.arrows}>
          <Arrow icon="caret-left" label={w.earlier[range]} off={first === null || now.from <= first} onPress={() => onBack(back + 1)} />
          <Arrow icon="caret-right" label={w.later[range]} off={back === 0} onPress={() => onBack(back - 1)} />
        </View>
      </View>
      {/* The bars grow when they come, not each time Health answers. */}
      <Chart
        key={`${at} ${cols.some((col) => col.value !== null)}`}
        cols={cols} chosen={chosen}
        onChoose={(key) => setHeld(key === null ? null : { at, key })}
      />
      {!gentle && <Facts kind={kind} range={range} now={now} />}
    </>
  );
}

function Arrow({ icon, label, off, onPress }: { icon: IconName; label: string; off: boolean; onPress(): void }) {
  return (
    <Press accessibilityLabel={label} accessibilityState={{ disabled: off }} disabled={off} onPress={onPress} style={styles.arrow}>
      <Sign of={icon} size={18} colour={off ? C.ghost : C.ink} bold />
    </Press>
  );
}

// unit: said, not written. note: what stands small under the value, with a tick when it is done.
type Fact = { icon: IconName; colour: string; name: string; value: string; tail?: string; unit?: string; note?: { text: string; done: boolean } };

/** Up to four small cards, two beside each other. What is not known is not there. */
function Facts({ kind, range, now }: { kind: Counted; range: Range; now: ReturnType<typeof barsOf> }) {
  const { days } = useHistory();
  const { goals, rest } = useKeep();
  const { walks } = useWalks();
  const today = days[days.length - 1].date;
  const { tone, icon } = KINDS[kind];
  const facts: Fact[] = [];

  if (range === 'day') {
    const of = (measure: Measure | 'floors', fact: Pick<Fact, 'icon' | 'colour' | 'name'>, write: (amount: number) => string) => {
      const amount = amountOn(days, now.from, today, measure);
      if (amount !== null) facts.push({ ...fact, value: write(amount) });
    };
    of('metres', { icon: 'map-pin', colour: C.distance.sign, name: w.kinds.distance }, distance);
    of('kcal', { icon: 'lightning', colour: C.energy.sign, name: w.kinds.energy }, (kcal) => written('energy', kcal));
    of('floors', { icon: 'stairs', colour: C.green, name: w.floors }, steps);
    of('minutes', { icon: 'timer', colour: C.time.sign, name: w.kinds.minutes }, duration);
  } else {
    if (now.total !== null) facts.push({ icon, colour: tone.sign, name: w.total, value: written(kind, now.total) });
    if (now.best) {
      facts.push({
        icon: 'trophy', colour: C.gold.sign, name: w.best, value: kind === 'steps' ? steps(now.best.steps) : written(kind, now.best.steps), unit: kind === 'steps' ? 'pas' : undefined,
        // The year stands over the chart already.
        tail: range === 'week' ? `${longDay(now.best.day).slice(0, 3)}.` : dayName(now.best.day, today).replace(` ${now.best.day.slice(0, 4)}`, ''),
      });
    }
    if (kind === 'steps') {
      const goal = goalDaysOf(now.from, now.to, days, goals, today);
      // A week is counted as the first screen counts it: against seven less the days of rest.
      const week = goal && range === 'week' ? weekOf({ today: now.to < today ? now.to : today, days, goals, rest }) : null;
      if (goal) {
        facts.push({
          icon: 'target', colour: C.green, name: w.goalDays, value: w.goalDaysOf(week?.done ?? goal.reached, week?.wanted ?? null),
          note: week && week.wanted < 7 && week.done <= week.wanted ? { text: w.rests(7 - week.wanted), done: false } : undefined,
        });
      }
      if (range === 'week') {
        // Without a watch and without a single walk of the app nobody counts brisk minutes: then 0 would not be true.
        if (walks.some((walk) => walk.brisk != null) || days.some((day) => day.minutes !== null)) {
          const minutes = briskWeek({ today: now.to < today ? now.to : today, days, walks });
          facts.push({ icon: 'sneaker-move', colour: C.time.sign, name: w.brisk, value: `${steps(minutes)}\u00a0min`, note: w.advised(minutes) });
        }
      } else if (walker.can) {
        const kept = walks.filter(({ start }) => { const day = dayOf(new Date(start)); return day >= now.from && day <= now.to; }).length;
        facts.push({ icon: 'person-simple-walk', colour: C.time.sign, name: w.walks, value: steps(kept) });
      }
    }
  }

  const rows = [facts.slice(0, 2), facts.slice(2, 4)].filter((row) => row.length);
  return (
    <View style={styles.facts}>
      {rows.map((row) => (
        <View key={row[0].name} style={styles.pair}>
          {row.map((fact) => (
            <Card key={fact.name} style={styles.fact}>
              <View accessible accessibilityLabel={[[fact.name, fact.value, fact.unit].filter(Boolean).join(' '), fact.tail, fact.note?.text].filter(Boolean).join(', ')}>
                <View style={styles.title}>
                  <Sign of={fact.icon} size={16} colour={fact.colour} />
                  <T as="tiny" soft style={styles.fits}>{fact.name}</T>
                </View>
                <View style={styles.value}>
                  <T as="h3" style={styles.large}>{fact.tail ? `${fact.value}\u00a0·` : fact.value}</T>
                  {fact.tail && <T as="h3" style={styles.large}>{fact.tail}</T>}
                </View>
                {fact.note && (
                  <View style={styles.note}>
                    {fact.note.done && <Sign of="check" size={13} colour={C.green} bold />}
                    <T as="tiny" soft style={styles.fits}>{fact.note.text}</T>
                  </View>
                )}
              </View>
            </Card>
          ))}
          {row.length < 2 && <View style={styles.fits1} />}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  segments: { marginTop: 16 },
  head: { marginTop: 18, justifyContent: 'center', minHeight: 65 },
  compared: { justifyContent: 'flex-start', minHeight: 87 }, // room for the comparison, so that the bars do not move when it goes
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, minHeight: 46 },
  fits: { flexShrink: 1 },
  fits1: { flex: 1 },
  number: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  against: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  nothing: { fontSize: 24, lineHeight: 42 },
  badge: { flexShrink: 1, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: C.card },
  good: { backgroundColor: C.steps.pale },
  span: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 44, marginTop: -6 },
  arrows: { flexDirection: 'row', marginRight: -13 },
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  facts: { gap: 10, marginTop: 14 },
  pair: { flexDirection: 'row', gap: 10 },
  fact: { flex: 1, minWidth: 0, paddingHorizontal: 15, paddingVertical: 13, borderRadius: 20 },
  title: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  value: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 4, marginTop: 4 },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: 4, marginTop: 2 },
  large: { fontSize: 18 },
});
