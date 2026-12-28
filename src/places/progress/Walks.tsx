import { useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { gpxFile } from '../../export';
import { refresh, useHistory } from '../../health/history';
import { useKeep } from '../../keep';
import { Card, Rows } from '../../look/Card';
import { Heading, Press, Quiet } from '../../look/Press';
import { Badge } from '../../look/Sign';
import { T } from '../../look/T';
import { C } from '../../look/theme';
import { clock, dayName, distance, duration, longDay, monthName, steps } from '../../numbers';
import { phone } from '../../phone';
import { dayOf } from '../../rules/day';
import { Page } from '../../shell/Page';
import { shell } from '../../shell/state';
import { line, spotsOf } from '../../walk/draw';
import { hourOf, pace } from '../../walk/facts';
import { walker } from '../../walk/here';
import type { Walk } from '../../walk/walker';
import { useWalks, walks } from '../../walk/walks';
import { words } from '../../words';

const w = words.progress.walk;
const AT_ONCE = 40; // walks of the page of all: more are asked for

const capital = (text: string) => text[0].toUpperCase() + text.slice(1);
const nameOf = (walk: Walk) => words.walk.names[hourOf(walk.start)];
const timeOf = (walk: Walk) => clock(new Date(walk.start).getHours(), new Date(walk.start).getMinutes());

function WalkRow({ walk, first }: { walk: Walk; first: boolean }) {
  const { days } = useHistory();
  const { gentle } = useKeep();
  const day = capital(dayName(dayOf(new Date(walk.start)), days[days.length - 1].date));
  const when = gentle ? day : `${day}, ${timeOf(walk)}`;
  const walked = gentle ? '' : [walk.steps !== null && `${steps(walk.steps)}\u00a0pas`, walk.metres > 0 && words.walk.far(walk.metres, walk.about)].filter(Boolean).join(' · ');
  const long = duration(walk.seconds / 60);
  return (
    <Press accessibilityLabel={[nameOf(walk), when, walked, long].filter(Boolean).join(', ')} onPress={() => shell.open(<WalkPage id={walk.id} />)} style={[styles.row, !first && styles.line]}>
      <Badge of="person-simple-walk" colour={C.green} ground={C.steps.pale} size={40} bold />
      <View style={styles.words}>
        <T as="h3">{nameOf(walk)}</T>
        <T as="small" soft>{when}</T>
        {walked !== '' && <T as="small" soft>{walked}</T>}
      </View>
      <T soft>{long}</T>
    </Press>
  );
}

const List = ({ of }: { of: Walk[] }) => <Rows>{of.map((walk, i) => <WalkRow key={walk.id} walk={walk} first={i === 0} />)}</Rows>;

/** The last three walks, and the way to all of them. */
export function LastWalks() {
  const { walks: all } = useWalks();
  if (!all.length && !walker.can) return null;
  return (
    <>
      <Heading more={all.length ? w.all : undefined} onMore={() => shell.open(<AllWalks />)}>{w.title}</Heading>
      {all.length ? <List of={all.slice(0, 3)} /> : <T soft>{w.first}</T>}
    </>
  );
}

function AllWalks() {
  const { walks: all } = useWalks();
  const { example } = useHistory();
  const [most, setMost] = useState(AT_ONCE);
  const months = new Map<string, Walk[]>(); // newest first, as the walks are
  for (const walk of all.slice(0, most)) {
    const month = dayOf(new Date(walk.start)).slice(0, 7);
    months.set(month, [...(months.get(month) ?? []), walk]);
  }
  return (
    <Page title={w.title} example={example}>
      {[...months].map(([month, mine]) => (
        <View key={month} style={styles.month}>
          <T as="h3">{`${capital(monthName(`${month}-01`))} ${month.slice(0, 4)}`}</T>
          <List of={mine} />
        </View>
      ))}
      {all.length > most && <Quiet onPress={() => setMost(most + AT_ONCE)}>{w.older}</Quiet>}
      {!all.length && <T soft>{w.first}</T>}
    </Page>
  );
}

/** ended: the walk that is just over, looked at from its end, where it is not kept yet: nothing to remove. */
export function WalkPage({ id, ended }: { id: string; ended?: Walk }) {
  const { walks: all } = useWalks();
  const { example } = useHistory();
  const { gentle } = useKeep();
  const found = all.find((walk) => walk.id === id) ?? ended;
  const last = useRef(found); // what is seen while the page goes, after it was removed
  if (found) last.current = found;
  const walk = last.current;
  if (!walk) return null;
  const day = dayOf(new Date(walk.start));
  const each = walk.metres > 0 ? pace(walk.seconds, walk.metres) : null;

  const facts: [name: string, value: string, before?: string][] = [];
  if (!gentle && walk.steps !== null) facts.push([words.walk.done.steps, steps(walk.steps)]);
  facts.push([words.walk.time, duration(walk.seconds / 60)]);
  if (!gentle) {
    const about = walk.about ? words.walk.reckoned : undefined;
    if (walk.metres > 0) facts.push([words.walk.distance, distance(walk.metres), about]);
    if (each) facts.push([w.pace, w.perKm(each), about]);
    if (walk.kcal !== null) facts.push([words.walk.done.energy, `${steps(walk.kcal)}\u00a0kcal`, 'environ']);
    if (walk.brisk != null) facts.push([words.progress.brisk, duration(walk.brisk)]);
  }

  return (
    <Page title={nameOf(walk)} example={example}>
      <T soft style={styles.when}>{`${capital(longDay(day))} ${day.slice(0, 4)}${gentle ? '' : `, ${timeOf(walk)}`}`}</T>
      {walk.route.length > 1 && <Way walk={walk} />}
      <View style={styles.facts}>
        {facts.map(([name, value, before]) => (
          <Card key={name} style={styles.fact}>
            <View accessible accessibilityLabel={[name, before, value].filter(Boolean).join(' ')}>
              <T as="tiny" soft>{name}</T>
              <View style={styles.value}>
                {before && <T as="small" soft>{`${before} `}</T>}
                <T as="h2">{value}</T>
              </View>
            </View>
          </Card>
        ))}
      </View>
      {walk.route.length > 1 && phone.can.share && (
        <Quiet icon="export" onPress={() => { phone.share([gpxFile(walk, nameOf(walk))]).catch((error) => console.warn('Bream could not export the way', error)); }} style={styles.gpx}>{w.gpx}</Quiet>
      )}
      {!ended && <Quiet gone icon="trash" onPress={() => shell.sheet(<Remove id={id} />)} style={styles.remove}>{w.gone}</Quiet>}
    </Page>
  );
}

/** The way as a line, north up: a ring where it began, a dot where it ended. */
function Way({ walk }: { walk: Walk }) {
  const [wide, setWide] = useState(0);
  const high = Math.round(Math.min(240, wide * 0.66));
  const spots = wide ? spotsOf(walk.route, walk.metres, wide, high) : [];
  const [start, end] = [spots[0], spots[spots.length - 1]];
  return (
    <Card style={styles.way}>
      <View accessible accessibilityRole="image" accessibilityLabel={w.way} onLayout={({ nativeEvent }) => setWide(Math.round(nativeEvent.layout.width))}>
        <View style={{ height: high }}>
          {spots.length > 1 && (
            <Svg width={wide} height={high}>
              <Path d={line(spots)} fill="none" stroke={C.green} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
              <Circle cx={start[0]} cy={start[1]} r={8} fill="#ffffff" stroke={C.green} strokeWidth={4} />
              <Circle cx={end[0]} cy={end[1]} r={6} fill={C.ink} stroke="#ffffff" strokeWidth={2} />
            </Svg>
          )}
        </View>
      </View>
      <View style={styles.legend}>
        <Key mark={<View style={styles.ring} />}>{w.start}</Key>
        <Key mark={<View style={styles.dot} />}>{w.end}</Key>
      </View>
    </Card>
  );
}

const Key = ({ mark, children }: { mark: ReactNode; children: string }) => (
  <View style={styles.key}>
    {mark}
    <T as="tiny" soft>{children}</T>
  </View>
);

function Remove({ id }: { id: string }) {
  const remove = () => {
    walks.remove(id);
    shell.sheet(null);
    shell.close();
    void refresh(); // a day that Health says nothing of had its steps from this walk
  };
  return (
    <>
      <T as="h2" centre>{w.ask}</T>
      <T soft centre style={styles.why}>{w.why}</T>
      <Quiet onPress={() => shell.sheet(null)}>{w.keep}</Quiet>
      <Quiet gone onPress={remove}>{w.yes}</Quiet>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 10 },
  line: { borderTopWidth: 1, borderColor: C.line },
  words: { flex: 1, minWidth: 0 },
  month: { gap: 8, marginBottom: 20 },
  when: { marginTop: -10, marginBottom: 14 },
  way: { padding: 0, paddingBottom: 12, marginBottom: 10, backgroundColor: C.card },
  legend: { flexDirection: 'row', justifyContent: 'center', gap: 18 },
  key: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  ring: { width: 12, height: 12, borderRadius: 6, borderWidth: 3, borderColor: C.green, backgroundColor: '#ffffff' },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: C.ink },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  fact: { flexBasis: '45%', flexGrow: 1, paddingHorizontal: 15, paddingVertical: 12, borderRadius: 20 },
  value: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', marginTop: 2 },
  gpx: { marginTop: 20 },
  remove: { marginTop: 10 },
  why: { marginBottom: 8 },
});
