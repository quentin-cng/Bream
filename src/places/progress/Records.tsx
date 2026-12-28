import { useMemo } from 'react';

import { useHistory } from '../../health/history';
import { useKeep } from '../../keep';
import { Row, Rows } from '../../look/Card';
import { Heading } from '../../look/Press';
import type { IconName } from '../../look/Sign';
import { C } from '../../look/theme';
import { duration, fullDay, monthName, steps } from '../../numbers';
import { dayOf } from '../../rules/day';
import { longestSeries, longestWalk, recordsOf } from '../../rules/records';
import { useWalks } from '../../walk/walks';
import { words } from '../../words';
import { spanOf } from '../week/weeks';

const w = words.progress.records;

const capital = (text: string) => text[0].toUpperCase() + text.slice(1);

// « 2 – 14 novembre 2026 », with the month and the year of the first day only where they differ.
function between(from: string, to: string): string {
  if (from === to) return fullDay(to);
  const first = fullDay(from).split(' ').slice(0, from.slice(0, 7) === to.slice(0, 7) ? 1 : from.slice(0, 4) === to.slice(0, 4) ? 2 : 3);
  return `${first.join(' ')} – ${fullDay(to)}`;
}

/** The best that there has been, each with its date. What there is not yet is not listed. */
export function Records() {
  const { days } = useHistory();
  const { goals, rest } = useKeep();
  const { walks } = useWalks();
  const today = days[days.length - 1].date;
  const found = useMemo(() => recordsOf({ days, today, goals }), [days, today, goals]);
  const series = useMemo(() => longestSeries({ days, today, goals, rest }), [days, today, goals, rest]);
  const walk = useMemo(() => longestWalk(walks), [walks]);

  const rows: [icon: IconName, colour: string, name: string, about: string, value: string][] = [];
  const { day, week, month } = found;
  if (day) rows.push(['trophy', C.gold.sign, w.day, fullDay(day.day), `${steps(day.steps)}\u00a0pas`]);
  if (week) rows.push(['calendar-blank', C.green, w.week, spanOf(week.from, today).join(' – '), `${steps(week.steps)}\u00a0pas`]);
  if (month) rows.push(['chart-bar', C.distance.sign, w.month, `${capital(monthName(month.from))} ${month.from.slice(0, 4)}`, w.aDay(steps(month.average))]);
  if (series) rows.push(['fire', C.flame, w.series, between(series.from, series.to), w.days(series.count)]);
  if (walk) rows.push(['person-simple-walk', C.time.sign, w.walk, fullDay(dayOf(new Date(walk.start))), walk.metres > 0 ? words.walk.far(walk.metres, walk.about) : duration(walk.seconds / 60)]);
  if (!rows.length) return null;
  return (
    <>
      <Heading>{w.title}</Heading>
      <Rows>
        {rows.map(([icon, colour, name, about, value], i) => <Row key={name} first={i === 0} icon={icon} colour={colour} name={name} about={about} value={value} />)}
      </Rows>
    </>
  );
}
