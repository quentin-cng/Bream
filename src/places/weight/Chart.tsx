// The trend as a line, the weighings as pale dots around it, and under it which is which. Without the numbers it has no scale.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path, Text } from 'react-native-svg';

import type { Weight } from '../../health/source';
import { T } from '../../look/T';
import { C, drawn } from '../../look/theme';
import { dayOf, daysBetween, daysFrom } from '../../rules/day';
import type { Point } from '../../rules/weight';
import { words } from '../../words';

const w = words.weight;
const HIGH = 200;
const TOP = 10;
const LOW = HIGH - 26; // under it: the months
const STEPS = [0.5, 1, 2, 5, 10, 20, 50];
const DOT = '#a9d3d7';

/** The trend from the first day of the stretch on: where it crosses that edge, then every point after. */
function within(points: Point[], from: string): Point[] {
  const inside = points.filter(({ day }) => day >= from);
  const before = points[points.length - inside.length - 1];
  const next = inside[0];
  if (!before || !next || next.day === from) return inside;
  const part = daysBetween(before.day, from) / daysBetween(before.day, next.day);
  return [{ day: from, kg: before.kg + (next.kg - before.kg) * part }, ...inside];
}

export function Chart({ weighings, points, from, today, hidden, label }: {
  weighings: Weight[]; points: Point[]; from: string; today: string; hidden: boolean; label: string;
}) {
  const [width, setWidth] = useState(0);
  const line = within(points, from);
  const dots = weighings.map(({ at, kg }) => ({ day: dayOf(new Date(at)), kg })).filter(({ day }) => day >= from && day <= today);
  if (!dots.length) return <View style={styles.none}><T soft centre>{w.panel.empty}</T></View>;

  const all = [...line, ...dots].map(({ kg }) => kg);
  const middle = (Math.min(...all) + Math.max(...all)) / 2;
  const span = Math.max(2, (Math.max(...all) - Math.min(...all)) * 1.2);
  const [bottom, top] = [middle - span / 2, middle + span / 2];
  const step = STEPS.find((one) => span / one <= 4) ?? 100;
  const ticks = Array.from({ length: Math.floor(top / step) - Math.ceil(bottom / step) + 1 }, (_, i) => (Math.ceil(bottom / step) + i) * step);

  const right = width - (hidden ? 8 : 38);
  const x = (day: string) => 6 + (daysBetween(from, day) / daysBetween(from, today)) * (right - 6);
  const y = (kg: number) => TOP + (1 - (kg - bottom) / (top - bottom)) * (LOW - TOP);
  const path = line.map((point, i) => `${i ? 'L' : 'M'}${x(point.day).toFixed(1)} ${y(point.kg).toFixed(1)}`).join('');
  const last = line[line.length - 1];

  // Under the line: the 1st and the 15th in a month, each month in three, every third one in a year.
  const long = daysBetween(from, today);
  const months = daysFrom(from, today)
    .filter((day) => (long > 200 ? day.endsWith('-01') && Number(day.slice(5, 7)) % 3 === 1 : day.endsWith('-01') || (long < 40 && day.endsWith('-15'))))
    .filter((day) => x(day) <= right - 12);

  return (
    <>
    <View accessible accessibilityRole="image" accessibilityLabel={label} onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)} style={styles.chart}>
      {width > 0 && (
        <Svg width={width} height={HIGH}>
          {!hidden && ticks.map((kg) => <Line key={kg} x1={0} x2={right + 4} y1={y(kg)} y2={y(kg)} stroke="#ecefea" strokeWidth={1.5} />)}
          {!hidden && ticks.map((kg) => (
            <Text key={kg} x={width} y={y(kg) + 4} textAnchor="end" fontSize={13} {...drawn('strong')} fill={C.faint}>{String(kg).replace('.', ',')}</Text>
          ))}
          {line.length > 1 && <Path d={`${path}L${x(last.day)} ${LOW}L${x(line[0].day)} ${LOW}Z`} fill={C.weight.pale} opacity={0.7} />}
          {dots.map((dot, i) => <Circle key={i} cx={x(dot.day)} cy={y(dot.kg)} r={3.4} fill={DOT} />)}
          {line.length > 1 && <Path d={path} fill="none" stroke={C.weight.sign} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />}
          {last && <Circle cx={x(last.day)} cy={y(last.kg)} r={6} fill={C.weight.sign} stroke="#ffffff" strokeWidth={2.5} />}
          {months.map((day) => (
            <Text key={day} x={x(day)} y={HIGH - 6} textAnchor={x(day) < 20 ? 'start' : 'middle'} fontSize={13} {...drawn('strong')} fill={C.faint}>
              {day.endsWith('-15') || long < 40 ? `${Number(day.slice(8))} ${w.month(day)}` : w.month(day)}
            </Text>
          ))}
        </Svg>
      )}
    </View>
    {line.length > 1 && (
      <View style={styles.legend}>
        <View style={styles.key}><View style={styles.dot} /><T as="tiny" soft>{w.panel.legend.dot}</T></View>
        <View style={styles.key}><View style={styles.stroke} /><T as="tiny" soft>{w.panel.legend.line}</T></View>
      </View>
    )}
    </>
  );
}

/** The small line of a card: the trend alone, over the width and height given. */
export function Spark({ points, width, height }: { points: Point[]; width: number; height: number }) {
  const kgs = points.map(({ kg }) => kg);
  const middle = (Math.min(...kgs) + Math.max(...kgs)) / 2;
  const span = Math.max(1, Math.max(...kgs) - Math.min(...kgs)); // a trend that hardly moves stays nearly flat
  const long = daysBetween(points[0].day, points[points.length - 1].day);
  const x = (day: string) => 3 + (daysBetween(points[0].day, day) / long) * (width - 9);
  const y = (kg: number) => height / 2 - ((kg - middle) / span) * (height - 12);
  const last = points[points.length - 1];
  return (
    <Svg width={width} height={height} accessible={false}>
      <Path d={points.map((point, i) => `${i ? 'L' : 'M'}${x(point.day).toFixed(1)} ${y(point.kg).toFixed(1)}`).join('')} fill="none" stroke={C.weight.sign} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx={x(last.day)} cy={y(last.kg)} r={4.5} fill={C.weight.sign} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  chart: { height: HIGH, marginTop: 10 },
  none: { height: HIGH, marginTop: 10, alignItems: 'center', justifyContent: 'center' },
  legend: { flexDirection: 'row', justifyContent: 'center', gap: 18, marginTop: 4 },
  key: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: DOT },
  stroke: { width: 16, height: 4, borderRadius: 2, backgroundColor: C.weight.sign },
});
