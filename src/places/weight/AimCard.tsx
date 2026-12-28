import { StyleSheet, View } from 'react-native';

import { useKeep } from '../../keep';
import { Card } from '../../look/Card';
import { Quiet } from '../../look/Press';
import { Track } from '../../look/Ring';
import { T } from '../../look/T';
import { C } from '../../look/theme';
import { dayOf } from '../../rules/day';
import { aimsUnder, leastAim, reached, share, wayTo, weeksTo, type Point } from '../../rules/weight';
import { shell } from '../../shell/state';
import { words } from '../../words';
import { AimSheet, dropAim } from './AimSheet';
import { useHidden } from './weighings';

const w = words.weight;

/** The weight one aims at: off until chosen. `points` has at least one. */
export function AimCard({ points }: { points: Point[] }) {
  const { weight, body, seen } = useKeep();
  const hidden = useHidden();
  if (body.cm === null) return null;
  const trend = points[points.length - 1].kg;
  const range = aimsUnder(trend, body.cm);
  // An aim from before the height was set right may be too low now.
  const aim = weight.aim !== null && weight.aim >= leastAim(body.cm) ? weight.aim : null;
  const open = () => shell.sheet(<AimSheet />);

  if (!range && (aim === null || trend < leastAim(body.cm))) {
    return (
      <Card style={styles.card}>
        <T as="small" soft>{w.aim.title}</T>
        <T as="h3">{w.aim.low}</T>
        <T as="small" soft>{w.aim.doctor}</T>
      </Card>
    );
  }
  if (aim === null) {
    if (hidden) return null; // to choose one is to see numbers
    return (
      <Card style={styles.card}>
        <T as="h3">{w.aim.title}</T>
        <T as="small" soft>{w.aim.offer}</T>
        <Quiet onPress={open} style={styles.quiet}>{w.aim.choose}</Quiet>
      </Card>
    );
  }
  if (reached(trend, aim)) {
    return (
      <Card style={styles.card}>
        <T as="small" soft>{hidden ? w.aim.title : `${w.aim.title} · ${w.aimed(aim)}`}</T>
        <T as="h3">{w.aim.reached}</T>
        {range && !hidden && <Quiet onPress={open} style={styles.quiet}>{w.aim.next}</Quiet>}
        <Quiet onPress={dropAim} style={styles.quiet}>{w.aim.stay}</Quiet>
      </Card>
    );
  }
  const { start, day, since, left } = wayTo(points, aim, seen.weightAim);
  const today = dayOf(new Date());
  const weeks = hidden ? null : weeksTo(points, aim, today);
  const numbers = [[w.onDay(day, today), w.kg(start)], ...(since === null ? [] : [[w.aim.since, w.change(since)]]), [w.aim.left, w.kg(left)]];
  return (
    <Card
      style={styles.card}
      onPress={hidden ? undefined : open}
      label={hidden ? undefined : [`${w.aim.title} ${w.aimed(aim)}`, ...numbers.map((one) => one.join(' ')), weeks && w.aim.weeks(...weeks), w.aim.change].filter(Boolean).join(', ')}
    >
      {hidden ? <T as="h3">{w.aim.title}</T> : (
        <>
          <View style={styles.aimed}>
            <T as="h3" style={styles.fits}>{w.aim.title}</T>
            <T as="h2">{w.aimed(aim)}</T>
          </View>
          <View style={styles.numbers}>
            {numbers.map(([name, value], i) => (
              <View key={name} style={i > 0 && (i === numbers.length - 1 ? styles.right : styles.middle)}><T as="tiny" soft>{name}</T><T as="h3">{value}</T></View>
            ))}
          </View>
        </>
      )}
      <View style={styles.track}><Track share={share(start, trend, aim)} high={10} colour={C.weight.sign} /></View>
      <T as="small" soft>{hidden ? w.aim.calm : w.aim.pace}</T>
      {weeks && <T as="small" soft>{w.aim.weeks(...weeks)}</T>}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: 16, gap: 4 },
  aimed: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 },
  fits: { flexShrink: 1 },
  numbers: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginTop: 10 },
  middle: { alignItems: 'center' },
  right: { alignItems: 'flex-end' },
  track: { marginTop: 8, marginBottom: 6 },
  quiet: { backgroundColor: '#ffffff', minHeight: 44, marginTop: 8 },
});
