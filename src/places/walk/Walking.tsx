import { useEffect, useLayoutEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

import { useIsland } from '../../game/island';
import { usePainted } from '../../game/painted';
import { PRICES, useWaiting } from '../../game/useWaiting';
import { useHistory } from '../../health/history';
import { useKeep } from '../../keep';
import { useComing, useGlide } from '../../look/calm';
import { Go, Press, Quiet, Round } from '../../look/Press';
import { Ring, Track } from '../../look/Ring';
import { turned } from '../../look/settle';
import { Sign } from '../../look/Sign';
import { T } from '../../look/T';
import { C, LIFT } from '../../look/theme';
import { clock, dayName, distance, steps } from '../../numbers';
import { BRISK, UNSEEN, watched } from '../../rules/brisk';
import { dayOf } from '../../rules/day';
import { feel } from '../../shell/feel';
import type { Room } from '../../shell/room';
import { shell } from '../../shell/state';
import { timer } from '../../walk/facts';
import { walker } from '../../walk/here';
import { useGoing } from '../../walk/use';
import type { Going, Walk } from '../../walk/walker';
import { useWalks, walks } from '../../walk/walks';
import { words } from '../../words';
import { Example } from '../Example';
import { Both } from '../home/Pill';
import { Done } from './Done';

const w = words.walk;
const WIDE = 460; // points: the card is no wider
const SHORT = 60; // seconds: less is no walk to keep

/** « 15 h 42 », « hier, 18 h 05 » */
function since(moment: number): string {
  const then = new Date(moment);
  const [day, today] = [dayOf(then), dayOf(new Date())];
  const hour = clock(then.getHours(), then.getMinutes());
  return day === today ? hour : `${dayName(day, today)}, ${hour}`;
}

/** The walk that goes: above the island close by, below what is walked. It can be put away and goes on; ended it says what it was. */
export function Walking({ open, over, room }: { open: boolean; over: Walk | null; room: Room }) {
  const { away, there } = useComing(open, { come: 420, wait: 260 });
  const last = useRef(over); // what is seen while it goes
  useEffect(() => { if (open) last.current = over; }, [open, over]);
  if (!there && !over) return null; // behind a page of its own the end waits, with what was answered on it
  const done = open ? over : last.current;
  const down = { transform: [{ translateY: away.interpolate({ inputRange: [0, 1], outputRange: [0, 480] }) }] };
  return (
    <View style={[StyleSheet.absoluteFill, !there && styles.behind]} pointerEvents={open ? 'box-none' : 'none'} accessibilityViewIsModal={open}>
      {done
        ? <Done walk={done} room={room} live={seenOf(done)} away={away} down={down} />
        : <During room={room} away={away} down={down} onEnd={() => { walker.end().then((walk) => { walks.ended(); feel('done'); shell.over(walk); }, (error) => console.warn('Could not end the walk', error)); }} />}
    </View>
  );
}

function During({ room, away, down, onEnd }: { room: Room; away: Animated.Value; down: object; onEnd(): void }) {
  const going = useGoing();
  const { gentle } = useKeep();
  const { example } = useHistory();
  const { aim } = useWalks();
  const brisk = useBrisk(going);
  const paused = going.phase === 'paused';
  const aside = Math.max(14, (room.width - WIDE) / 2); // in the middle of a tablet
  useLayoutEffect(turned, [paused]); // « Reprendre » comes where « Pause » was
  const to = aim?.steps ?? null;
  const plan = aim?.plan ?? null; // a walk of the plan goes by its time
  const quick = useBriskMinutes(going, plan !== null);
  const reached = plan
    ? going.seconds >= plan.minutes * 60 && (going.steps === null || quick >= plan.brisk)
    : to !== null && going.steps !== null && going.steps >= to;

  const was = useRef(reached);
  useEffect(() => { if (reached && !was.current) feel('done'); was.current = reached; }, [reached]);

  const end = () => {
    if (going.seconds >= SHORT) { onEnd(); return; }
    shell.sheet(<Short onEnd={onEnd} />);
  };
  const live = going.steps !== null && !gentle;
  const forgotten = paused && going.rested !== null;
  const ripe = forgotten || (reached && !paused); // to end it is the thing to do now
  const [End, Turn] = ripe ? [Go, Quiet] : [Quiet, Go];
  return (
    <>
      <Animated.View pointerEvents="box-none" style={[styles.top, { top: room.head + 2, opacity: away.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]}>
        <Round icon="caret-down" label={w.small} floats onPress={() => shell.walk(false)} />
        <Painting />
      </Animated.View>
      <Animated.View style={[styles.card, { bottom: room.foot + 4, left: aside, right: aside }, down]}>
        <View style={styles.row}>
          <View style={styles.state}>
            <T as="small" soft>{forgotten ? w.rested(since(going.rested!)) : paused ? w.paused : w.on}</T>
            {example && <Example />}
          </View>
          {brisk && !paused && (
            <View style={styles.brisk}>
              <Sign of="sneaker-move" size={16} colour={C.time.sign} />
              <T as="small" strong colour={C.time.words}>{w.brisk}</T>
            </View>
          )}
        </View>
        {plan ? <Time seconds={going.seconds} of={plan.minutes} reached={reached} quiet={going.steps === null} />
          : live ? <Count of={going.steps!} to={to} reached={reached} /> : (
            <View accessible>
              <T as="day" centre numberOfLines={1} adjustsFontSizeToFit style={[styles.number, going.seconds >= 3600 && styles.hours]}>{timer(going.seconds)}</T>
              {going.steps === null && <T as="small" soft centre>{w.quiet}</T>}
            </View>
          )}
        {plan && <View style={styles.track}><Track share={going.seconds / (plan.minutes * 60)} /></View>}
        {!plan && to !== null && going.steps !== null && <View style={styles.track}><Track share={going.steps / to} /></View>}
        {/* Without numbers no steps are told, minutes are. */}
        {(!gentle || (plan && plan.brisk > 0 && going.steps !== null)) && (
          <View style={styles.facts}>
            {plan && live && <Fact value={steps(going.steps!)} name={w.done.steps} />}
            {!plan && live && <Fact value={timer(going.seconds)} name={w.time} />}
            {!gentle && (going.metres > 0 || going.steps !== null) && <Fact value={distance(going.metres)} name={w.distance} about={going.about} />}
            {!plan && !gentle && going.kcal !== null && <Fact value={`${steps(going.kcal)}\u00a0kcal`} name={w.energy} />}
            {plan && plan.brisk > 0 && going.steps !== null && <Fact value={w.plan.part(quick, plan.brisk)} name={w.plan.rapid} />}
          </View>
        )}
        <View style={styles.keys}>
          {/* Only the colour goes from one to the other: a finger on its way to « Pause » must never find « Terminer ». */}
          <End onPress={end} style={styles.less}>{w.end}</End>
          <Turn icon={paused ? 'play' : 'pause'} onPress={() => { void (paused ? walker.resume() : walker.pause()); }} style={styles.more}>{paused ? w.resume : w.pause}</Turn>
        </View>
      </Animated.View>
    </>
  );
}

function Count({ of, to, reached }: { of: number; to: number | null; reached: boolean }) {
  const at = useGlide(of, 900);
  const [before, target] = to === null ? [w.unit, ''] : w.of(to);
  return (
    <View accessible accessibilityLabel={`${steps(of)} ${before}${target}`}>
      <T as="day" centre numberOfLines={1} adjustsFontSizeToFit style={styles.number}>{steps(at)}</T>
      {reached ? (
        <View style={styles.reached}>
          <Sign of="check-circle" size={19} colour={C.green} />
          <T as="small" soft>{w.beyond(to!)}</T>
        </View>
      ) : <T soft centre>{before}<T strong>{target}</T></T>}
    </View>
  );
}

/** A walk of the plan: its time, and what it is to be. */
function Time({ seconds, of, reached, quiet }: { seconds: number; of: number; reached: boolean; quiet: boolean }) {
  const [before, target] = w.plan.of(of);
  return (
    <View accessible accessibilityLabel={`${timer(seconds)} ${before}${target}${reached ? `. ${w.plan.reached}` : ''}`}>
      <T as="day" centre numberOfLines={1} adjustsFontSizeToFit style={[styles.number, seconds >= 3600 && styles.hours]}>{timer(seconds)}</T>
      {reached ? (
        <View style={styles.reached}>
          <Sign of="check-circle" size={19} colour={C.green} />
          <T as="small" soft style={styles.said}>{w.plan.reached}</T>
        </View>
      ) : <T soft centre>{before}<T strong>{target}</T></T>}
      {quiet && <T as="small" soft centre>{w.quiet}</T>}
    </View>
  );
}

const Fact = ({ value, name, about }: { value: string; name: string; about?: boolean }) => (
  <View accessible accessibilityLabel={`${about ? `${words.walk.reckoned} ` : ''}${value} ${name}`} style={[styles.fact, about && styles.wider]}>
    <T as="h3" centre numberOfLines={1} maxFontSizeMultiplier={1.2} style={styles.value}>{about && <T as="tiny" soft style={styles.about}>{`${words.walk.reckoned} `}</T>}{value}</T>
    <T as="tiny" soft centre numberOfLines={1}>{name}</T>
  </View>
);

/** What these steps are painting. It leads onto the island; the walk goes on. */
function Painting() {
  const { next } = useWaiting();
  const { state } = useIsland();
  const { gentle } = useKeep();
  const news = usePainted();
  if (!state) return null;
  const [head, rest] = news ? [w.pill.done(news.id), '']
    : next ? [words.home.pill.name(next.id), gentle || next.finishes ? '' : words.home.pill.still(next.id, next.missing)]
      : [gentle ? w.pill.kept : w.pill.spare(state.bank), ''];
  return (
    <Press accessibilityLabel={`${head} ${rest}. ${words.bar.enter}`} onPress={shell.enter} style={styles.pill}>
      {news ? <Sign of="check-circle" size={20} colour={C.green} /> : next ? <Ring share={1 - next.missing / PRICES[next.id]} size={22} /> : <Sign of="sparkle" size={20} colour={C.gold.sign} />}
      <Both head={head} rest={rest} />
    </Press>
  );
}

function Short({ onEnd }: { onEnd(): void }) {
  const stop = async () => {
    const { start, seconds, steps: walked } = walker.get();
    if (seconds >= SHORT) { onEnd(); return; } // it went on behind this sheet and is one to keep by now
    walks.over(walked, Date.now());
    shell.sheet(null);
    shell.walk(false);
    await walker.drop();
    walks.thrown(start, walked);
  };
  return (
    <>
      <T as="h2" centre>{w.short}</T>
      <T soft centre style={styles.why}>{w.shortWhy}</T>
      <Go onPress={() => shell.sheet(null)}>{w.on2}</Go>
      <Quiet onPress={() => { void stop(); }}>{w.stop}</Quiet>
    </>
  );
}

// The brisk minutes of the walk that goes: they stay while its screen is put away.
let seen = { walk: 0, ...UNSEEN };

/** What was seen of them of a walk that has been ended; null when nothing was. */
const seenOf = ({ id, steps: walked }: Walk) => (walked !== null && String(seen.walk) === id ? seen.minutes : null);

/**
 * Counted as one sees the walk, and, for a walk of the plan, put right by the sensor, which is asked at each new minute: it counted while
 * the phone was locked too.
 */
function useBriskMinutes({ phase, start, seconds, steps: walked, metres, kcal, route }: Going, ask: boolean): number {
  if (seen.walk !== start) seen = { walk: start, ...UNSEEN };
  if (walked !== null) seen = { walk: start, ...watched(seen, seconds, walked) };
  const minute = Math.floor(seconds / 60);
  useEffect(() => {
    if (!ask || phase === 'none' || !minute) return;
    walker.brisk({ id: String(start), start, end: Date.now(), seconds, steps: walked, metres, kcal, route }).then((told) => {
      if (told !== null && seen.walk === start) seen.minutes = Math.max(seen.minutes, told);
    }, (error) => console.warn('Could not count the brisk minutes', error));
  }, [ask, start, minute]);
  return seen.minutes;
}

/** Whether the last half minute was brisk: the steps of it against a hundred a minute. */
function useBrisk({ seconds, steps: walked, phase }: Going): boolean {
  const past = useRef<[number, number][]>([]);
  if (walked === null || phase !== 'on') { past.current = []; return false; }
  const last = past.current[past.current.length - 1];
  if (!last || seconds > last[0]) past.current = [...past.current.filter(([then]) => then > seconds - 30 || then === past.current[0]?.[0]), [seconds, walked]].slice(-40) as [number, number][];
  const from = past.current.find(([then]) => seconds - then <= 45) ?? past.current[0];
  return seconds - from[0] >= 15 && ((walked - from[1]) * 60) / (seconds - from[0]) >= BRISK;
}

const styles = StyleSheet.create({
  behind: { display: 'none' },
  top: { position: 'absolute', left: 18, right: 18, flexDirection: 'row', alignItems: 'center', gap: 10 },
  pill: { flexShrink: 1, minHeight: 38, borderRadius: 19, paddingLeft: 8, paddingRight: 14, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(255, 255, 255, 0.94)', boxShadow: LIFT },
  card: { position: 'absolute', borderRadius: 32, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 18, backgroundColor: '#ffffff', boxShadow: '0px 10px 40px rgba(20, 40, 50, 0.16)' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 26 },
  state: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brisk: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 26, borderRadius: 13, paddingLeft: 8, paddingRight: 10, backgroundColor: C.time.pale },
  number: { fontSize: 76, lineHeight: 80, letterSpacing: -1.9 },
  hours: { fontSize: 56 }, // « 10:00:00 » would be cut on a small phone
  reached: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 22 },
  track: { marginTop: 12 },
  facts: { flexDirection: 'row', justifyContent: 'space-around', marginTop: 14 },
  fact: { flex: 1, minWidth: 0 },
  wider: { flex: 1.4 }, // « environ » before the distance
  about: { lineHeight: 22 }, // that of the line it stands in: a smaller one would cut the whole line
  value: { fontSize: 18 },
  keys: { flexDirection: 'row', gap: 10, marginTop: 18 },
  less: { flex: 1, minHeight: 58, borderRadius: 29, paddingHorizontal: 10 },
  more: { flex: 1.35, minHeight: 58, borderRadius: 29, paddingHorizontal: 10 },
  said: { flexShrink: 1 },
  why: { marginTop: -4, marginBottom: 6 },
});
