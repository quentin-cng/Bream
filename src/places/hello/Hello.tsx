import { useEffect, useLayoutEffect, useState, type ReactNode } from 'react';
import { Animated, Image, ScrollView, StyleSheet, View, type ImageSourcePropType } from 'react-native';

import { useIsland } from '../../game/island';
import { speak } from '../../game/speak';
import { useWaiting } from '../../game/useWaiting';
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
import { Back } from '../../shell/Page';
import type { Room } from '../../shell/room';
import { shell } from '../../shell/state';
import { words } from '../../words';
import { Example } from '../Example';
import { setGoal } from '../goal/Goal';

const w = words.hello;
const LOW = 600; // a phone as low as this draws its pages closer, so that nothing of them is under the button

const PAGES = ['welcome', 'why', 'health', 'goal', 'remind', 'ready'] as const;
type Step = (typeof PAGES)[number];
const SHARE: Record<Step, number> = { welcome: 0, why: 0.33, health: 0.55, goal: 0.8, remind: 0.9, ready: 1 };

/**
 * The first start, over the living island: the promise on a clear page, then white pages with one thing to decide on each. A page that
 * has nothing to ask on this phone is left out. `onCovers`: a white page hides the island, which may stand still.
 */
export function Hello({ room, onCovers }: { room: Room; onCovers(covers: boolean): void }) {
  const [step, setStep] = useState<Step>('welcome');
  const { gentle, goals } = useKeep();
  const { days, status, example } = useHistory();
  const { state } = useIsland();
  const install = useInstall(status);
  const today = days[days.length - 1];
  // Health says yes to the app before the island has begun its book: both are waited for.
  const linked = status === 'asked' && state?.linked !== false;
  const typical = linked ? typicalDay(days, today.date) : null;
  const { all } = useWaiting();
  const walked = linked ? Math.min(Math.floor(today.steps ?? 0), all) : 0; // today's steps, as far as they still wait: an island of before may have had them
  const held = goalOn(today.date, goals); // by who sees the start once more
  const [tuned, setTuned] = useState(held); // the proposal, changed by hand
  const [picked, setPicked] = useState(held ?? 5000); // or one of three, where no usual day is known
  const [goal, setAccepted] = useState<number | null>(null); // what was said yes to: it holds once the start is over

  const there = (page: Step) =>
    page === 'health' ? (status !== 'none' || install) && !linked : page === 'goal' ? !gentle : page === 'remind' ? phone.can.remind : true;
  const at = PAGES.indexOf(step);
  const next = () => setStep(PAGES.slice(at + 1).find(there)!);
  const back = () => setStep(PAGES.slice(0, at).reverse().find(there)!);
  const finish = () => {
    if (goal !== null) setGoal(goal, today.date);
    keep.set({ hello: today.date });
    shell.enter();
  };

  const leave = held === null ? undefined : () => keep.set({ hello: today.date }); // who sees the start once more goes back to the app

  useEffect(() => { if (step === 'health' && !there('health')) next(); }, [step, status, install, linked]);
  useEffect(() => { onCovers(step !== 'welcome'); }, [step, onCovers]);
  useEffect(() => () => onCovers(false), [onCovers]);
  useLayoutEffect(turned, [step]);
  // Asked anew at every drawing, so that it is the first to be asked and knows the page one is on.
  useEffect(() => onBack(() => {
    if (step !== 'welcome') back();
    else if (leave) leave();
    else return false;
    return true;
  }));

  const { away, there: covered } = useComing(step !== 'welcome', { come: 260 });
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {step === 'welcome' && <Welcome room={room} onBegin={next} onLeave={leave} />}
      {covered && (
        <Animated.View style={[StyleSheet.absoluteFill, styles.page, { opacity: away.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]}>
          {step !== 'welcome' && (
            <>
              <View style={[styles.head, { paddingTop: room.head + 2 }]}>
                <Back onPress={back} />
                <View style={styles.fits} accessible accessibilityRole="progressbar" accessibilityLabel={w.bar} accessibilityValue={{ min: 0, max: 100, now: Math.round(SHARE[step] * 100) }}>
                  <Track share={SHARE[step]} high={8} />
                </View>
                <View style={styles.end}>{example && walked > 0 && (step === 'goal' || step === 'ready') && <Example />}</View>
              </View>
              <Rise key={step}>
                {step === 'why' && <Why room={room} onNext={next} />}
                {step === 'health' && <Health room={room} install={install} onLater={next} />}
                {step === 'goal' && (typical !== null
                  ? <Proposal room={room} typical={typical} goal={tuned ?? proposeGoal(typical)} walked={walked} onChange={setTuned} onTake={(value) => { setAccepted(value); next(); }} />
                  : <Choice room={room} goal={picked} walked={walked} onChange={setPicked} onTake={() => { setAccepted(picked); next(); }} />)}
                {step === 'remind' && <Remind room={room} onDone={() => setStep((now) => (now === 'remind' ? 'ready' : now))} />}
                {step === 'ready' && <Ready room={room} walked={walked} gentle={gentle} before={Boolean(state?.seen)} onFirst={finish} />}
              </Rise>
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

/** A white page: its question, what there is to it, and its button at the bottom. */
function Paper({ room, title, text, foot, children }: { room: Room; title: string; text?: ReactNode; foot?: ReactNode; children?: ReactNode }) {
  return (
    <>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.read, !foot && { paddingBottom: room.foot + 14 }]}>
        <T as="h1">{title}</T>
        {text ? <T soft style={styles.text}>{text}</T> : null}
        {children}
      </ScrollView>
      {foot && <View style={[styles.foot, { paddingBottom: room.foot + 14 }]}>{foot}</View>}
    </>
  );
}

/** One of a few answers. `mark`: it can be seen whether it is chosen; without it a touch goes on at once. */
function Option({ room, icon, colour, name, about, end, on, mark, role = 'radio', disabled, onPress }: {
  room: Room; icon: IconName; colour: string; name: string; about?: string; end?: string; on: boolean; mark?: boolean; role?: 'radio' | 'checkbox' | 'button'; disabled?: boolean; onPress(): void;
}) {
  return (
    <Press
      knock="tick" disabled={disabled} onPress={onPress} accessibilityRole={role} accessibilityState={{ checked: role === 'button' ? undefined : on, disabled }}
      accessibilityLabel={[name, about ?? end].filter(Boolean).join(', ')} style={[styles.option, room.height < 700 && styles.low, room.height < LOW && styles.lowest, on && styles.chosen]}
    >
      <Sign of={icon} size={28} colour={colour} />
      <View style={styles.fits}>
        <T as="h3" style={room.width < 360 && styles.slim}>{name}</T>
        {about ? <T as="small" soft>{about}</T> : null}
      </View>
      {end ? <T soft>{end}</T> : null}
      {mark && (on ? <Sign of="check-circle" size={26} colour={C.green} /> : <View style={styles.ring} />)}
    </Press>
  );
}

const WHY = [
  ['weight', 'scales', C.weight.sign], ['more', 'person-simple-walk', C.green], ['heart', 'heart', C.heart], ['head', 'leaf', C.leaf], ['shape', 'sneaker-move', C.time.sign],
] as const;

function Why({ room, onNext }: { room: Room; onNext(): void }) {
  const { why } = useKeep();
  return (
    <Paper room={room} title={w.why.head} text={w.why.text} foot={<Go onPress={onNext}>{why.length ? w.next : w.skip}</Go>}>
      <View style={[styles.options, room.height < LOW && styles.near]}>
        {WHY.map(([key, icon, colour]) => (
          <Option
            key={key} room={room} icon={icon} colour={colour} name={w.why.of[key]} role="checkbox" mark on={why.includes(key)}
            onPress={() => keep.set({ why: why.includes(key) ? why.filter((one) => one !== key) : [...why, key] })}
          />
        ))}
      </View>
    </Paper>
  );
}

const READS = [['footprints', C.steps, w.health.reads.steps], ['map-pin', C.distance, w.health.reads.distance], ['lightning', C.energy, w.health.reads.energy]] as const;

/**
 * Asks Health through the island, whose book begins with it (home/Notes.tsx). The page goes on by itself once it is linked. `install`:
 * Santé Connect is to be had first.
 */
function Health({ room, install, onLater }: { room: Room; install: boolean; onLater(): void }) {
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
    <>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.read}>
        <T as="h1">{w.health.head}</T>
        <T soft style={styles.text}>{w.health.text}</T>
        <View style={[styles.reads, low && styles.near]}>
          {READS.map(([icon, tone, name]) => (
            <View key={name} style={styles.line}>
              <Badge of={icon} colour={tone.sign} ground={tone.pale} size={low ? 34 : 44} />
              <T as="h3" style={styles.fits}>{name}</T>
            </View>
          ))}
        </View>
        <View style={[styles.note, low && styles.near]}>
          <Sign of="lock-simple" size={20} colour={C.faint} />
          <T as="small" soft style={styles.fits}>{w.health.stays}</T>
        </View>
      </ScrollView>
      <View style={[styles.foot, { paddingBottom: room.foot + 8 }]}>
        <Go icon="heart" disabled={asked} onPress={() => { setAsked(true); speak({ type: 'link' }); }}>{asked ? w.health.busy : w.health.link}</Go>
        <Quiet onPress={onLater} style={styles.later}>{w.health.later}</Quiet>
      </View>
    </>
  );
}

function Waiting({ walked, gentle, low }: { walked: number; gentle?: boolean; low?: boolean }) {
  if (walked <= 0) return null;
  return (
    <View style={[styles.note, low && styles.near]}>
      <Sign of="footprints" size={20} colour={C.green} />
      <T as="small" strong colour={C.steps.words} style={styles.fits}>{gentle ? w.ready.gentle : w.goal.waiting(walked)}</T>
    </View>
  );
}

/** A little above one's own usual day. */
function Proposal({ room, typical, goal, walked, onChange, onTake }: {
  room: Room; typical: number; goal: number; walked: number; onChange(goal: number): void; onTake(goal: number): void;
}) {
  const down = Math.max(500, goal - (goal <= 5000 ? 250 : 500)); // the steps of goal/Goal.tsx
  const up = Math.min(40000, goal + (goal < 5000 ? 250 : 500));
  const narrow = room.width < 360;
  const round = narrow ? 44 : 56;
  const low = room.height < LOW;
  // The number is as large as there is room for between the two buttons.
  const size = Math.min(66, Math.floor((Math.min(room.width, WIDEST + 2 * SIDE) - 2 * SIDE - 32 - 2 * round) / (steps(goal).length * 0.56)));
  return (
    <Paper
      room={room} title={w.goal.head} foot={<Go onPress={() => onTake(goal)}>{words.goal.take}</Go>}
      text={<>{w.goal.usual[0]}<T strong>{w.goal.count(typical)}</T>{w.goal.usual[1]}</>}
    >
      <View style={[styles.aim, low && styles.closer]}>
        <T as="small" soft centre>{w.goal.aim}</T>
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
      <View style={[styles.note, low && styles.near]}>
        <Sign of="info" size={20} colour={C.faint} />
        <T as="small" soft style={styles.fits}>{w.goal.stays}</T>
      </View>
      <Waiting walked={walked} low={low} />
    </Paper>
  );
}

const CHOICES = [['leaf', C.leaf], ['person-simple-walk', C.green], ['sneaker-move', C.time.sign]] as const;

/** Fewer than seven days are known: nothing is said of a usual one. */
function Choice({ room, goal, walked, onChange, onTake }: { room: Room; goal: number; walked: number; onChange(goal: number): void; onTake(): void }) {
  return (
    <Paper room={room} title={w.choose.head} text={w.choose.text} foot={<Go onPress={onTake}>{words.goal.take}</Go>}>
      <View style={styles.options}>
        {w.choose.of.map(([value, name], i) => (
          <Option key={value} room={room} icon={CHOICES[i][0]} colour={CHOICES[i][1]} name={name} about={w.choose.aDay(value)} mark on={goal === value} onPress={() => onChange(value)} />
        ))}
      </View>
      <Waiting walked={walked} />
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
  const choose = async (time: { hour: number; minute: number } | null) => {
    setBusy(true);
    if (time) keep.set({ reminder: { ...keep.get().reminder, ...time } });
    try { await reminding.turn(time !== null); } catch (error) { console.warn('Bream could not ask to send reminders', error); }
    onDone();
  };
  return (
    <Paper room={room} title={w.remind.head} text={w.remind.text}>
      <View style={styles.options}>
        {TIMES.map(([key, icon, colour, hour, minute]) => (
          <Option
            key={key} room={room} icon={icon} colour={colour} name={w.remind[key]} end={clock(hour, minute)} role="button" disabled={busy}
            on={reminder.on && reminder.hour === hour && reminder.minute === minute} onPress={() => { void choose({ hour, minute }); }}
          />
        ))}
        <Option room={room} icon="x" colour={C.faint} name={w.remind.none} role="button" disabled={busy} on={false} onPress={() => { void choose(null); }} />
      </View>
    </Paper>
  );
}

const DRAWN = 1.45; // a drawing fills only the middle of its square
// Three of the drawings one can choose from, as they are when painted.
const DRAWINGS = [
  require('../../../modules/bream-island/game/assets/prairie.webp'),
  require('../../../modules/bream-island/game/assets/puits.webp'),
  require('../../../modules/bream-island/game/assets/etal.webp'),
] as ImageSourcePropType[];

function Ready({ room, walked, gentle, before, onFirst }: { room: Room; walked: number; gentle: boolean; before: boolean; onFirst(): void }) {
  const low = room.height < LOW;
  const size = Math.round(Math.min(low ? 80 : 150, (Math.min(room.width, WIDEST + 2 * SIDE) - 2 * SIDE) / 3));
  return (
    <Paper room={room} title={w.ready.head} text={w.ready.text} foot={<Go onPress={onFirst}>{before ? w.ready.again : w.ready.first}</Go>}>
      <View style={[styles.drawings, low && styles.near]}>
        {DRAWINGS.map((source, i) => <Image key={i} source={source} fadeDuration={0} accessible={false} alt="" resizeMode="contain" style={{ width: size, height: size, transform: [{ scale: DRAWN }] }} />)}
      </View>
      {walked > 0 && (gentle ? <Waiting walked={walked} gentle /> : (
        <View style={[styles.aim, styles.today, low && styles.closer]} accessible>
          <Sign of="footprints" size={28} colour={C.green} />
          <T as="day" centre numberOfLines={1} adjustsFontSizeToFit>{steps(walked)}</T>
          <T soft centre>{w.ready.waiting}</T>
        </View>
      ))}
    </Paper>
  );
}

const styles = StyleSheet.create({
  welcome: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  leave: { position: 'absolute', left: SIDE - 2 },
  // The water falls into the white, never behind the words.
  veil: { height: 24, ...gradient('linear-gradient(rgba(255, 255, 255, 0), #ffffff)') },
  promise: { backgroundColor: C.page, paddingHorizontal: 28, width: '100%', maxWidth: WIDEST + 2 * SIDE, alignSelf: 'center' },
  big: { fontSize: 36, lineHeight: 41, letterSpacing: -1 },
  narrow: { fontSize: 31, lineHeight: 36 },
  under: { fontSize: 17, lineHeight: 24, marginTop: 12 },
  fine: { fontSize: 15, lineHeight: 22 },
  tight: { paddingHorizontal: SIDE },
  begin: { marginTop: 26 },
  page: { backgroundColor: C.page },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: SIDE - 2, paddingBottom: 14 },
  end: { minWidth: 20, alignItems: 'flex-end' },
  fits: { flex: 1, minWidth: 0 },
  all: { flex: 1 },
  read: { flexGrow: 1, paddingHorizontal: SIDE, paddingBottom: 20, width: '100%', maxWidth: WIDEST + 2 * SIDE, alignSelf: 'center' },
  text: { marginTop: 8 },
  foot: { paddingHorizontal: SIDE, paddingTop: 10, gap: 6, width: '100%', maxWidth: WIDEST + 2 * SIDE, alignSelf: 'center' },
  options: { gap: 10, marginTop: 20 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 68, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, backgroundColor: C.card, borderWidth: 2, borderColor: 'transparent' },
  low: { minHeight: 54, paddingVertical: 4 },
  lowest: { minHeight: 50, paddingVertical: 2, paddingHorizontal: 12, gap: 10 },
  chosen: { backgroundColor: C.steps.pale, borderColor: C.green },
  slim: { fontSize: 15.5 },
  ring: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: '#d5dbd3' },
  reads: { gap: 16, marginTop: 28 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  later: { backgroundColor: 'transparent' },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginTop: 20 },
  aim: { backgroundColor: C.card, borderRadius: ROUND, padding: 16, gap: 6, marginTop: 22, alignItems: 'stretch' },
  picker: { flexDirection: 'row', alignItems: 'center' },
  drawings: { flexDirection: 'row', justifyContent: 'center', marginTop: 26, marginBottom: 6 },
  today: { alignItems: 'center' },
  // For a low phone, said after what they tighten.
  near: { marginTop: 10, gap: 7 },
  closer: { marginTop: 12, paddingVertical: 10, gap: 3 },
});
