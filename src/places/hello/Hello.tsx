import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Image, ScrollView, StyleSheet, View } from 'react-native';

import { useIsland } from '../../game/island';
import { painted, usePainted } from '../../game/painted';
import { speak } from '../../game/speak';
import { PRICES } from '../../game/useWaiting';
import { useHistory } from '../../health/history';
import { installHealth } from '../../health/open';
import { useInstall } from '../../health/useInstall';
import { keep, useKeep } from '../../keep';
import { useComing } from '../../look/calm';
import { Go, Press, Quiet, Round } from '../../look/Press';
import { Track } from '../../look/Ring';
import { turned } from '../../look/settle';
import { Badge, Sign, type IconName } from '../../look/Sign';
import { T } from '../../look/T';
import { C, ROUND, SIDE, WIDEST, gradient } from '../../look/theme';
import { clock, steps } from '../../numbers';
import { phone } from '../../phone';
import { reminding } from '../../phone/reminding';
import { goalOn, proposeGoal, typicalDay } from '../../rules/goal';
import { onBack } from '../../shell/onBack';
import type { Room } from '../../shell/room';
import { shell } from '../../shell/state';
import { piece, words } from '../../words';
import { nameOf } from '../album/folk';
import { pictureOf } from '../drawings/pictures';
import { Example } from '../Example';
import { setGoal } from '../goal/Goal';
import { FIRST } from './words';

const w = words.hello;
const LOW = 600; // a phone as low as this draws its pages closer, so that nothing of them is under the button

const PAGES = ['welcome', 'choice', 'health', 'paint', 'why', 'goal', 'remind'] as const;
type Step = (typeof PAGES)[number];
const SHARE: Record<Step, number> = { welcome: 0, choice: 0.15, health: 0.35, paint: 0.55, why: 0.7, goal: 0.85, remind: 1 };

/**
 * The first start, over the living island, which stays in sight from the promise to the last page: one chooses a first drawing, the steps of
 * the day paint it, and only then something is asked. A page that has nothing to ask on this phone is left out, and so are those of the
 * first drawing for whoever has an island already. `onAsks`: the pages stand below the island now, which hangs a little higher for them.
 */
export function Hello({ room, onAsks }: { room: Room; onAsks(asks: boolean): void }) {
  const [step, setStep] = useState<Step>('welcome');
  const { gentle, goals } = useKeep();
  const { days, status, example } = useHistory();
  const { state } = useIsland();
  // Whether an island with a drawing of one's own was there when this began. Without a save of the app the island says so only when its page is
  // there, which is after this one: null until then. A drawing that is laid here before that is not taken by an island that has some (layFirst
  // in the page).
  const [before, setBefore] = useState(state ? state.seen : null);
  if (before === null && state) setBefore(state.seen);
  const [choice, setChoice] = useState('puits');
  const install = useInstall(status);
  const today = days[days.length - 1];
  // Health says yes to the app before the island has begun its book: both are waited for.
  const linked = status === 'asked' && state?.linked !== false;
  const typical = linked ? typicalDay(days, today.date) : null;
  const walked = linked ? Math.floor(today.steps ?? 0) : 0;
  const held = goalOn(today.date, goals); // by who sees the start once more
  const [tuned, setTuned] = useState(held); // the proposal, changed by hand
  const [picked, setPicked] = useState(held ?? 5000); // or one of three, where no usual day is known
  const [goal, setAccepted] = useState<number | null>(null); // what was said yes to: it holds once the start is over
  const own = before ? undefined : state?.pieces.find(({ order }) => order >= 3); // the drawing laid here

  const canLink = status !== 'none' || install;
  const there = (page: Step) => {
    if (page === 'choice') return !before && !(own && own.paint > 0); // what has colour stays what it is
    if (page === 'health') return canLink && !linked;
    if (page === 'paint') return !before;
    if (page === 'goal') return !gentle;
    return page === 'remind' ? phone.can.remind : true;
  };
  const at = PAGES.indexOf(step);
  const back = () => setStep(PAGES.slice(0, at).reverse().find(there)!);
  const next = (taken = goal) => {
    const page = PAGES.slice(at + 1).find(there);
    if (page) { setStep(page); return; }
    if (taken !== null) setGoal(taken, today.date);
    painted.seen(); // it was, here
    keep.set({ hello: today.date });
    shell.enter();
  };
  const take = (value: number) => { setAccepted(value); next(value); };

  const leave = held === null ? undefined : () => keep.set({ hello: today.date }); // who sees the start once more goes back to the app

  // The pages of the first drawing too: they may have come before the island said that it has one.
  useEffect(() => { if (['choice', 'health', 'paint'].includes(step) && !there(step)) next(); }, [step, status, install, linked, before]);
  useEffect(() => { onAsks(step !== 'welcome'); }, [step, onAsks]);
  useEffect(() => () => onAsks(false), [onAsks]);
  useLayoutEffect(turned, [step]);
  // Asked anew at every drawing, so that it is the first to be asked and knows the page one is on.
  useEffect(() => onBack(() => {
    if (step !== 'welcome') back();
    else if (leave) leave();
    else return false;
    return true;
  }));

  const { away, there: asks } = useComing(step !== 'welcome', { come: 260 });
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {step === 'welcome' && <Welcome room={room} onBegin={() => next()} onLeave={leave} />}
      {asks && (
        <Animated.View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { opacity: away.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]}>
          {step !== 'welcome' && (
            <>
              <View style={[styles.head, { paddingTop: room.head + 2 }]}>
                <Round icon="caret-left" label={words.back} floats onPress={back} />
                <View style={styles.fits} accessible accessibilityRole="progressbar" accessibilityLabel={w.bar} accessibilityValue={{ min: 0, max: 100, now: Math.round(SHARE[step] * 100) }}>
                  <Track share={SHARE[step]} high={8} />
                </View>
                <View style={styles.end}>{example && walked > 0 && (step === 'goal' || step === 'paint') && <Example />}</View>
              </View>
              <View style={[styles.page, { top: room.start.low - VEIL }]}>
                <View pointerEvents="none" style={styles.veil} />
                <View style={styles.white}>
                  <Rise key={step}>
                    {step === 'choice' && <Choice room={room} gentle={gentle} chosen={choice} onChange={setChoice} onLay={() => { speak({ type: 'lay', id: choice }); next(); }} />}
                    {step === 'health' && <Health room={room} install={install} your={before ? undefined : FIRST[choice].your} onLater={() => next()} />}
                    {step === 'paint' && <Paint room={room} own={own ?? { id: choice, paint: 0 }} bank={state?.bank ?? 0} linked={linked} canLink={canLink} walked={walked} gentle={gentle} onNext={() => next()} />}
                    {step === 'why' && <Why room={room} onNext={() => next()} />}
                    {step === 'goal' && (typical !== null
                      ? <Proposal room={room} typical={typical} goal={tuned ?? proposeGoal(typical)} onChange={setTuned} onTake={take} />
                      : <Goals room={room} goal={picked} onChange={setPicked} onTake={() => take(picked)} />)}
                    {step === 'remind' && <Remind room={room} onDone={() => next()} />}
                  </Rise>
                </View>
              </View>
            </>
          )}
        </Animated.View>
      )}
    </View>
  );
}

/** What has just come onto the page: it rises a little as it appears. */
function Rise({ children }: { children: ReactNode }) {
  const { away } = useComing(true, { come: 240 });
  return (
    <Animated.View style={[styles.all, { opacity: away.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }), transform: [{ translateY: away.interpolate({ inputRange: [0, 1], outputRange: [0, 14] }) }] }]}>
      {children}
    </Animated.View>
  );
}

/** The promise, under the island that hangs alone in the sky. */
function Welcome({ room, onBegin, onLeave }: { room: Room; onBegin(): void; onLeave?(): void }) {
  const { away } = useComing(true, { come: 500 });
  return (
    <>
      {onLeave && <View style={[styles.leave, { top: room.head + 2 }]}><Round icon="x" label={words.close} floats onPress={onLeave} /></View>}
      <Animated.View style={[styles.welcome, { opacity: away.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]}>
        <View pointerEvents="none" style={styles.veil} />
        <View style={[styles.promise, room.width <= 360 && styles.tight, { paddingBottom: room.foot + 14 }]}>
          <T as="h1" centre style={[styles.big, room.width < 360 && styles.narrow]}>{w.head}</T>
          <T soft centre style={[styles.under, room.width <= 360 && styles.fine]}>{w.text}</T>
          <Go onPress={onBegin} style={styles.begin}>{w.begin}</Go>
        </View>
      </Animated.View>
    </>
  );
}

/** A page below the island: its question, what there is to it, and its button at the bottom. */
function Paper({ room, title, text, foot, children }: { room: Room; title: string; text?: ReactNode; foot?: ReactNode; children?: ReactNode }) {
  return (
    <>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.read, !foot && { paddingBottom: room.foot + 14 }]}>
        <T as="h1" style={[styles.title, room.width < 380 && styles.less, room.width < 360 && styles.little]}>{title}</T>
        {text ? <T soft style={styles.text}>{text}</T> : null}
        {children}
      </ScrollView>
      {foot && <View style={[styles.foot, { paddingBottom: room.foot + 14 }]}>{foot}</View>}
    </>
  );
}

/** The first drawing: one of three that a day or two of walking paint. */
function Choice({ room, gentle, chosen, onChange, onLay }: { room: Room; gentle: boolean; chosen: string; onChange(id: string): void; onLay(): void }) {
  const low = room.height < LOW;
  return (
    <Paper room={room} title={w.choice.head} text={w.choice.text} foot={<Go onPress={onLay}>{w.choice.lay(piece(chosen).the)}</Go>}>
      <View style={styles.cards} accessibilityRole="radiogroup">
        {Object.keys(FIRST).map((id) => {
          const { the } = piece(id);
          const needs = gentle ? null : w.choice.needs(PRICES[id]);
          return (
            <Press
              key={id} knock="tick" onPress={() => onChange(id)} accessibilityRole="radio" accessibilityState={{ checked: chosen === id }}
              accessibilityLabel={[the, needs].filter(Boolean).join(', ')} style={[styles.card, chosen === id && styles.chosen]}
            >
              <Image source={pictureOf(id)} fadeDuration={0} accessible={false} alt="" resizeMode="contain" style={low ? styles.small : styles.drawing} />
              <T as="h3" centre numberOfLines={1} maxFontSizeMultiplier={1.3} style={styles.name}>{the[0].toUpperCase() + the.slice(1)}</T>
              {needs && <T as="small" soft centre numberOfLines={1} maxFontSizeMultiplier={1.3}>{needs}</T>}
              {chosen === id && <View style={styles.tick}><Sign of="check-circle" size={24} colour={C.green} /></View>}
            </Press>
          );
        })}
      </View>
    </Paper>
  );
}

/** One of a few answers, and whether it is chosen. */
function Option({ room, icon, colour, name, about, on, onPress }: { room: Room; icon: IconName; colour: string; name: string; about: string; on: boolean; onPress(): void }) {
  return (
    <Press
      knock="tick" onPress={onPress} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${name}, ${about}`}
      style={[styles.option, room.height < LOW && styles.lowest, on && styles.chosen]}
    >
      <Sign of={icon} size={26} colour={colour} />
      <T as="h3" numberOfLines={1} style={[styles.fits, room.width < 380 && styles.slim]}>{name}</T>
      <T as="small" soft>{about}</T>
    </Press>
  );
}

const WHY = [
  ['weight', 'scales', C.weight.sign], ['more', 'person-simple-walk', C.green], ['head', 'leaf', C.leaf], ['shape', 'sneaker-move', C.time.sign], ['heart', 'heart', C.heart],
] as const;

function Why({ room, onNext }: { room: Room; onNext(): void }) {
  const { why } = useKeep();
  return (
    <Paper room={room} title={w.why.head} text={w.why.text} foot={<Go onPress={onNext}>{why.length ? w.next : w.skip}</Go>}>
      <View style={[styles.chips, room.height < LOW && styles.near]}>
        {WHY.map(([key, icon, colour]) => {
          const on = why.includes(key);
          return (
            <Press
              key={key} knock="tick" accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={w.why.of[key]}
              onPress={() => keep.set({ why: on ? why.filter((one) => one !== key) : [...why, key] })} style={[styles.chip, room.width < 380 && styles.tightly, on && styles.chosen]}
            >
              {room.width >= 360 && <Sign of={icon} size={room.width < 380 ? 19 : 22} colour={colour} />}
              <T as="h3" maxFontSizeMultiplier={1.3} style={[styles.word, room.width < 380 && styles.smaller]}>{w.why.of[key]}</T>
            </Press>
          );
        })}
      </View>
    </Paper>
  );
}

const READS = [['footprints', C.steps, w.health.reads.steps], ['map-pin', C.distance, w.health.reads.distance], ['lightning', C.energy, w.health.reads.energy]] as const;

/**
 * Asks Health through the island, whose book begins with it (home/Notes.tsx). The page goes on by itself once it is linked. `install`:
 * Santé Connect is to be had first. `your`: the drawing that waits for the steps, if one was laid here.
 */
function Health({ room, install, your, onLater }: { room: Room; install: boolean; your?: string; onLater(): void }) {
  const low = room.height < LOW;
  const [asked, setAsked] = useState(false);
  useEffect(() => {
    if (!asked) return undefined;
    const late = setTimeout(() => setAsked(false), 12000); // closed without an answer: once more
    return () => clearTimeout(late);
  }, [asked]);
  if (install) {
    return (
      <Paper
        room={room} title={words.home.install.head} text={words.home.install.text}
        foot={<><Go onPress={installHealth}>{words.home.install.action}</Go><Quiet onPress={onLater} style={styles.later}>{w.health.later}</Quiet></>}
      />
    );
  }
  return (
    <Paper
      room={room} title={your ? w.health.waits(your) : w.health.head} text={w.health.text}
      foot={(
        <View style={styles.two}>
          <Go icon="heart" disabled={asked} onPress={() => { setAsked(true); speak({ type: 'link' }); }}>{asked ? w.health.busy : w.health.link}</Go>
          <Quiet onPress={onLater} style={styles.later}>{w.health.later}</Quiet>
        </View>
      )}
    >
      <View style={[styles.reads, low && styles.near]}>
        {READS.map(([icon, tone, name]) => (
          <View key={name} style={styles.read1}>
            <Badge of={icon} colour={tone.sign} ground={tone.pale} size={low ? 34 : 44} />
            <T as="small" strong centre>{name}</T>
          </View>
        ))}
      </View>
    </Paper>
  );
}

/** What the steps of the day do to the drawing, while they do it on the island above. Without them it waits, in pencil. */
function Paint({ room, own, bank, linked, canLink, walked, gentle, onNext }: {
  room: Room; own: { id: string; paint: number }; bank: number; linked: boolean; canLink: boolean; walked: number; gentle: boolean; onNext(): void;
}) {
  const moved = usePainted()?.who;
  const yours = FIRST[own.id] ?? FIRST.puits;
  const price = PRICES[own.id];
  const who = moved ? nameOf(moved) : null;
  const had = Math.floor(own.paint + bank + 1e-6); // what it has got, or is getting now: paint is poured in parts of a step
  const p = w.paint;
  const [title, text, note] = ((): [string, string, string?] => {
    if (!linked) return [p.kept(yours), canLink ? p.later : p.first(yours)];
    if (own.paint >= price) {
      const spare = Math.floor(bank + 1e-6);
      return [p.done(yours), gentle || walked < price ? p.enough(who) : p.walked(walked, price, who), spare > 0 ? (gentle ? p.rest : p.spare(spare)) : undefined];
    }
    if (had <= 0 && walked <= 0) return [w.health.waits(yours.your), p.first(yours)];
    if (had <= 0 || had >= price) return [p.going(yours), p.come];
    return [p.going(yours), gentle ? p.gentle : p.some(had), gentle ? undefined : p.left(price - had, yours)];
  })();
  return (
    <Paper room={room} title={title} text={text} foot={<Go onPress={onNext}>{w.next}</Go>}>
      {note && (
        <View style={styles.pill}>
          <Sign of="footprints" size={22} colour={C.green} />
          <T strong colour={C.steps.words} style={styles.fits}>{note}</T>
        </View>
      )}
    </Paper>
  );
}

/** A little above one's own usual day. */
function Proposal({ room, typical, goal, onChange, onTake }: {
  room: Room; typical: number; goal: number; onChange(goal: number): void; onTake(goal: number): void;
}) {
  const down = Math.max(500, goal - (goal <= 5000 ? 250 : 500)); // the steps of goal/Goal.tsx
  const up = Math.min(40000, goal + (goal < 5000 ? 250 : 500));
  const narrow = room.width < 360;
  const round = narrow ? 44 : 56;
  const low = room.height < LOW;
  // The number is as large as there is room for between the two buttons.
  const size = Math.min(56, Math.floor((Math.min(room.width, WIDEST + 2 * SIDE) - 2 * SIDE - 32 - 2 * round) / (steps(goal).length * 0.56)));
  return (
    <Paper
      room={room} title={w.goal.head} foot={<Go onPress={() => onTake(goal)}>{words.goal.take}</Go>}
      text={<>{w.goal.usual[0]}<T strong>{w.goal.count(typical)}</T>{w.goal.usual[1]}</>}
    >
      <View style={[styles.aim, low && styles.closer]}>
        <View
          style={styles.picker} accessible accessibilityRole="adjustable" accessibilityLabel={words.goal.title} accessibilityValue={{ text: `${steps(goal)} ${words.goal.unit}` }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={({ nativeEvent: { actionName } }) => onChange(actionName === 'increment' ? up : down)}
        >
          <Round icon="minus" label={words.goal.less} size={round} floats disabled={down === goal} onPress={() => onChange(down)} />
          <T as="day" centre numberOfLines={1} maxFontSizeMultiplier={1} style={[styles.fits, { fontSize: size, lineHeight: size + 6, letterSpacing: -size / 40 }]}>{steps(goal)}</T>
          <Round icon="plus" label={words.goal.more} size={round} floats disabled={up === goal} onPress={() => onChange(up)} />
        </View>
        <T as={low ? 'small' : 'body'} soft centre>{w.goal.more(goal - typical)}</T>
      </View>
      <T as="small" soft style={styles.stays}>{w.goal.stays}</T>
    </Paper>
  );
}

const CHOICES = [['leaf', C.leaf], ['person-simple-walk', C.green], ['sneaker-move', C.time.sign]] as const;

/** Fewer than seven days are known: nothing is said of a usual one. */
function Goals({ room, goal, onChange, onTake }: { room: Room; goal: number; onChange(goal: number): void; onTake(): void }) {
  return (
    <Paper room={room} title={w.goal.head} text={w.choose.text} foot={<Go onPress={onTake}>{words.goal.take}</Go>}>
      <View style={styles.options}>
        {w.choose.of.map(([value, name], i) => (
          <Option key={value} room={room} icon={CHOICES[i][0]} colour={CHOICES[i][1]} name={name} about={w.choose.aDay(value)} on={goal === value} onPress={() => onChange(value)} />
        ))}
      </View>
    </Paper>
  );
}

export const TIMES = [
  ['morning', 'sun', C.gold.sign, 8, 0], ['noon', 'sun', C.energy.sign, 12, 30], ['work', 'clock', C.distance.sign, 18, 0], ['evening', 'moon', C.time.sign, 20, 0],
] as const;

/** A touch is the answer: the phone is asked, and whatever it says the start goes on. */
function Remind({ room, onDone }: { room: Room; onDone(): void }) {
  const { reminder } = useKeep();
  const [busy, setBusy] = useState(false);
  const here = useRef(true); // one may have gone back while the phone asked
  useEffect(() => { here.current = true; return () => { here.current = false; }; }, []);
  const choose = async (time: { hour: number; minute: number } | null) => {
    setBusy(true);
    if (time) keep.set({ reminder: { ...keep.get().reminder, ...time } });
    try { await reminding.turn(time !== null); } catch (error) { console.warn('Bream could not ask to send reminders', error); }
    if (here.current) onDone();
  };
  return (
    <Paper
      room={room} title={w.remind.head} text={w.remind.text}
      foot={<Quiet disabled={busy} onPress={() => { void choose(null); }} style={styles.later}>{w.remind.none}</Quiet>}
    >
      <View style={styles.times}>
        {TIMES.map(([key, icon, colour, hour, minute]) => (
          <Press
            key={key} knock="tick" disabled={busy} onPress={() => { void choose({ hour, minute }); }} accessibilityState={{ disabled: busy }}
            accessibilityLabel={`${w.remind[key]}, ${clock(hour, minute)}`}
            style={[styles.time, reminder.on && reminder.hour === hour && reminder.minute === minute && styles.chosen]}
          >
            {room.width >= 380 && <Sign of={icon} size={24} colour={colour} />}
            <View style={styles.fits}>
              <T as="h3" maxFontSizeMultiplier={1.3} style={styles.slim}>{w.remind[key]}</T>
              <T as="small" soft>{clock(hour, minute)}</T>
            </View>
          </Press>
        ))}
      </View>
    </Paper>
  );
}

const VEIL = 24;

const styles = StyleSheet.create({
  welcome: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  leave: { position: 'absolute', left: SIDE - 2 },
  // The water falls into the white, never behind the words.
  veil: { height: VEIL, ...gradient('linear-gradient(rgba(255, 255, 255, 0), #ffffff)') },
  promise: { backgroundColor: C.page, paddingHorizontal: 28, width: '100%', maxWidth: WIDEST + 2 * SIDE, alignSelf: 'center' },
  big: { fontSize: 36, lineHeight: 41, letterSpacing: -1 },
  narrow: { fontSize: 31, lineHeight: 36 },
  under: { fontSize: 17, lineHeight: 24, marginTop: 12 },
  fine: { fontSize: 15, lineHeight: 22 },
  tight: { paddingHorizontal: SIDE },
  begin: { marginTop: 26 },
  page: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  white: { flex: 1, backgroundColor: C.page },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: SIDE - 2 },
  end: { minWidth: 20, alignItems: 'flex-end' },
  fits: { flex: 1, minWidth: 0 },
  all: { flex: 1 },
  read: { flexGrow: 1, paddingHorizontal: SIDE, paddingBottom: 12, width: '100%', maxWidth: WIDEST + 2 * SIDE, alignSelf: 'center' },
  title: { fontSize: 28, lineHeight: 34 },
  less: { fontSize: 26, lineHeight: 32 },
  little: { fontSize: 23, lineHeight: 29 },
  text: { marginTop: 6 },
  foot: { paddingHorizontal: SIDE, paddingTop: 8, width: '100%', maxWidth: WIDEST + 2 * SIDE, alignSelf: 'center' },
  two: { gap: 2, marginBottom: -12 },
  cards: { flexDirection: 'row', gap: 10, marginTop: 14 },
  card: { flex: 1, minWidth: 0, alignItems: 'center', paddingTop: 4, paddingBottom: 10, borderRadius: 20, backgroundColor: C.card, borderWidth: 2, borderColor: 'transparent' },
  drawing: { width: '100%', height: 88 },
  small: { width: '100%', height: 58 },
  name: { fontSize: 16 },
  tick: { position: 'absolute', right: 6, top: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, paddingHorizontal: 14, borderRadius: 24, backgroundColor: C.card, borderWidth: 2, borderColor: 'transparent' },
  tightly: { paddingHorizontal: 8, gap: 5 }, // two in a row still
  word: { fontSize: 15.5, lineHeight: 20 },
  smaller: { fontSize: 14.5 },
  options: { gap: 8, marginTop: 14 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 50, paddingHorizontal: 14, borderRadius: 18, backgroundColor: C.card, borderWidth: 2, borderColor: 'transparent' },
  lowest: { minHeight: 46, paddingHorizontal: 10, gap: 8 },
  chosen: { backgroundColor: C.steps.pale, borderColor: C.green },
  slim: { fontSize: 15.5 },
  reads: { flexDirection: 'row', gap: 8, marginTop: 16 },
  read1: { flex: 1, alignItems: 'center', gap: 6 },
  later: { backgroundColor: 'transparent' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 16, paddingVertical: 12, paddingHorizontal: 16, borderRadius: 20, backgroundColor: C.steps.pale },
  aim: { backgroundColor: C.card, borderRadius: ROUND, padding: 12, gap: 3, marginTop: 14, alignItems: 'stretch' },
  picker: { flexDirection: 'row', alignItems: 'center' },
  stays: { marginTop: 8 },
  times: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 14 },
  time: { flexGrow: 1, flexBasis: '45%', flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 62, paddingHorizontal: 12, borderRadius: 20, backgroundColor: C.card, borderWidth: 2, borderColor: 'transparent' },
  // For a low phone, said after what they tighten.
  near: { marginTop: 8, gap: 6 },
  closer: { marginTop: 8, paddingVertical: 8, gap: 2 },
});
