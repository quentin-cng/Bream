import { useMemo } from 'react';
import { Image, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useHistory } from '../../health/history';
import { useKeep, type Save } from '../../keep';
import { Card } from '../../look/Card';
import { Heading, Press } from '../../look/Press';
import { Track } from '../../look/Ring';
import { T } from '../../look/T';
import { SIDE } from '../../look/theme';
import { fullDay, steps } from '../../numbers';
import { dayOf } from '../../rules/day';
import { GROUPS, nearest, newest, stampsOf, withKept, type Stamp } from '../../rules/stamps';
import { Page } from '../../shell/Page';
import { shell } from '../../shell/state';
import { walker } from '../../walk/here';
import { useWalks } from '../../walk/walks';
import type { Walk } from '../../walk/walker';
import { words } from '../../words';
import { STAMPS } from '../album/pictures';

const w = words.stamps;
const MADE = 480 / 600; // the shape of the paintings

// The card, the page and the sheet ask for the same: it is worked out again only when one of these is another one.
let asked: unknown[] = [];
let found: Stamp[] = [];
function worked(days: Parameters<typeof stampsOf>[0]['days'], today: string, goals: Save['goals'], rest: number, island: Save['island'], walks: Walk[], cards: Save['cards'], sent?: string) {
  const now = [days, today, goals, rest, island?.pieces, island?.isles, walks, cards, sent];
  if (now.some((one, i) => one !== asked[i])) {
    asked = now;
    found = stampsOf({
      days, today, goals, rest, island,
      walks: walker.can ? walks.map(({ start, metres }) => ({ day: dayOf(new Date(start)), metres })) : undefined,
      sent: sent ? [sent] : [],
      received: cards.map(({ day }) => day),
    });
  }
  return found;
}

/** Every stamp with the day it was earned. `news`: what is to be written down, null when that is nothing new. */
export function useStamps() {
  const { days, whole } = useHistory();
  const { goals, rest, island, stamps: kept, cards, seen } = useKeep();
  const { walks } = useWalks();
  const all = worked(days, days[days.length - 1].date, goals, rest, island, walks, cards, seen['card-sent']);
  // Of the last weeks alone a stamp would be written down with too late a day.
  return useMemo(() => { const found = withKept(all, kept); return whole ? found : { ...found, news: null }; }, [all, kept, whole]);
}

const groupOf = (id: string) => GROUPS.find(({ ids }) => (ids as readonly string[]).includes(id))!.key;
const capital = (text: string) => text[0].toUpperCase() + text.slice(1);
// Kilometres of one walk have a tenth.
const amount = (n: number) => (Number.isInteger(n) ? steps(n) : `${steps(n)},${Math.round(n * 10) % 10}`);
const asks = (stamp: Stamp) => w.others[stamp.id]?.asks ?? w.groups[groupOf(stamp.id)].asks(stamp.need);
const said = (stamp: Stamp) => capital(w.others[stamp.id]?.short ?? asks(stamp));
const short = (stamp: Stamp) => w.others[stamp.id]?.short ?? w.needs(amount(stamp.need), w.groups[groupOf(stamp.id)].unit(stamp.need)); // below its group's name
// How far one is says something where there is something, and more than one to have: « 0 sur 42 » of what was never seen would not be true.
const far = (stamp: Stamp) => (stamp.have > 0 && stamp.need > 1 ? w.of(amount(stamp.have), amount(stamp.need)) : null);
const when = (day: string, today: string) => (day === today ? words.progress.today.toLowerCase() : fullDay(day));

function useToday() {
  const { days } = useHistory();
  return days[days.length - 1].date;
}

// The picture has a size of its own, which it keeps in a browser: its frame gives it the one it is to have.
const Painting = ({ id, earned, style }: { id: string; earned: boolean; style: StyleProp<ViewStyle> }) => (
  <View style={[styles.frame, style, !earned && styles.pale]}>
    <Image source={STAMPS[id][earned ? 'paint' : 'ink']} fadeDuration={0} accessible={false} alt="" style={styles.fill} />
  </View>
);

/** A stamp that can be touched: painted once it is earned, else its drawing, pale. `told`: with its name below, and how far one is. */
function Tile({ stamp, told }: { stamp: Stamp; told?: boolean }) {
  const { gentle } = useKeep();
  const today = useToday();
  const name = w.names[stamp.id];
  const label = stamp.day ? w.earned(name, when(stamp.day, today), stamp.day !== today)
    : gentle ? `${name}, ${w.notYet.toLowerCase()}` : w.open(name, asks(stamp), far(stamp));
  return (
    <Press accessibilityLabel={label} onPress={() => shell.sheet(<StampSheet id={stamp.id} />)} style={styles.tile}>
      <Painting id={stamp.id} earned={stamp.day !== null} style={styles.picture} />
      {told && <T as="small" strong centre maxFontSizeMultiplier={1.3} style={styles.name}>{name}</T>}
      {told && !stamp.day && !gentle && <T as="tiny" soft centre>{far(stamp) ?? short(stamp)}</T>}
      {told && !stamp.day && gentle && <View style={styles.share}><Track share={stamp.have / stamp.need} high={6} /></View>}
    </Press>
  );
}

/** The four newest, and while there are fewer the nearest beside them, as drawings. Below: how far the nearest of all is. */
export function StampsCard() {
  const { stamps } = useStamps();
  const next = nearest(stamps, 4);
  const list = [...newest(stamps, 4), ...next].slice(0, 4);
  const earned = stamps.filter(({ day }) => day !== null).length;
  return (
    <>
      <Heading more={w.of(String(earned), String(stamps.length))} onMore={() => shell.open(<AllStamps />)}>{w.title}</Heading>
      <Card style={styles.card}>
        <View style={styles.row}>{list.map((stamp) => <View key={stamp.id} style={styles.fourth}><Tile stamp={stamp} /></View>)}</View>
        {next.length > 0 && <Next stamp={next[0]} />}
      </Card>
    </>
  );
}

function Next({ stamp }: { stamp: Stamp }) {
  const { gentle } = useKeep();
  const at = gentle ? null : far(stamp);
  const what = gentle ? w.names[stamp.id] : said(stamp);
  return (
    <Press accessibilityLabel={`${w.next}, ${what}${at ? `, ${at}` : ''}`} onPress={() => shell.sheet(<StampSheet id={stamp.id} />)} style={styles.next}>
      <View style={styles.line}>
        <T as="small" strong>{w.next}</T>
        {at && <T as="small" soft>{at}</T>}
      </View>
      <Track share={stamp.have / stamp.need} high={6} />
      <T as="small" soft>{what}</T>
    </Press>
  );
}

function AllStamps() {
  const { stamps } = useStamps();
  const { example } = useHistory();
  const earned = stamps.filter(({ day }) => day !== null).length;
  return (
    <Page title={w.title} example={example} beside={<T as="small" soft>{w.of(String(earned), String(stamps.length))}</T>}>
      {GROUPS.map(({ key, ids }) => {
        const mine = (ids as readonly string[]).flatMap((id) => stamps.filter((stamp) => stamp.id === id));
        if (!mine.length) return null;
        return (
          <View key={key} style={styles.group}>
            <T as="h2">{w.groups[key].name}</T>
            <T as="small" soft>{w.groups[key].line}</T>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.out} contentContainerStyle={styles.cards}>
              {mine.map((stamp) => <View key={stamp.id} style={styles.one}><Tile stamp={stamp} told /></View>)}
            </ScrollView>
          </View>
        );
      })}
    </Page>
  );
}

/** One of them, large: when it was earned, or what is missing. */
function StampSheet({ id }: { id: string }) {
  const { stamps } = useStamps();
  const { gentle } = useKeep();
  const today = useToday();
  const stamp = stamps.find((one) => one.id === id)!;
  const { day, have, need } = stamp;
  const group = groupOf(id);
  // Of one day and of one walk only the best counts; all else adds up.
  const single = group === 'jour' || id === 'bal-long';
  const some = have > 0 && need > 1;
  return (
    <View style={styles.sheet}>
      <Painting id={id} earned={day !== null} style={styles.large} />
      <T as="h1" centre>{w.names[id]}</T>
      {day ? <T soft centre>{w.on(when(day, today), day !== today)}</T> : gentle ? (
        <>
          <T soft centre>{w.notYet}</T>
          <View style={styles.missing}><Track share={have / need} /></View>
        </>
      ) : (
        <>
          <T soft centre>{capital(asks(stamp))}</T>
          <View style={styles.missing}><Track share={have / need} /></View>
          {some && <T strong centre>{single ? w.atBest(amount(have), amount(need)) : w.toGo(amount(need - have), w.groups[group].unit(need - have))}</T>}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { paddingHorizontal: 8, paddingVertical: 14 },
  row: { flexDirection: 'row' },
  fourth: { width: '25%', paddingHorizontal: 6 },
  next: { paddingHorizontal: 6, paddingTop: 14, gap: 6 },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  tile: { alignItems: 'center', gap: 3 },
  frame: { aspectRatio: MADE, borderRadius: 10, overflow: 'hidden' },
  fill: { width: '100%', height: '100%' },
  picture: { width: '100%', maxWidth: 120 },
  pale: { opacity: 0.6 },
  name: { marginTop: 5 },
  share: { alignSelf: 'stretch', paddingHorizontal: 10, marginTop: 3 },
  group: { marginBottom: 24 },
  // To the edges of the phone: the one that is cut there says that there are more.
  out: { marginHorizontal: -SIDE, marginTop: 12, flexGrow: 0 },
  cards: { paddingHorizontal: SIDE, gap: 10 },
  one: { width: 104 },
  sheet: { alignItems: 'center', gap: 8, paddingBottom: 6 },
  large: { width: 200, borderRadius: 18, marginBottom: 6 },
  missing: { alignSelf: 'stretch', marginTop: 8, marginBottom: 4 },
});
