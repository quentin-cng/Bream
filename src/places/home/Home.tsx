import { useEffect, useLayoutEffect, useRef } from 'react';
import { Animated, Platform, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollView } from 'react-native';

import { useArrival } from '../../game/arrival';
import { usePainted } from '../../game/painted';
import { useWaiting } from '../../game/useWaiting';
import { refresh, useHistory } from '../../health/history';
import { installHealth, openHealth } from '../../health/open';
import { useInstall } from '../../health/useInstall';
import { useKeep } from '../../keep';
import { useCalm, useGlide } from '../../look/calm';
import { Press } from '../../look/Press';
import { Track } from '../../look/Ring';
import { turned } from '../../look/settle';
import { Sign } from '../../look/Sign';
import { T } from '../../look/T';
import { C, LIFT, SIDE, WIDEST, gradient } from '../../look/theme';
import { longDay, steps } from '../../numbers';
import { phone } from '../../phone';
import { goalOn, shouldPropose } from '../../rules/goal';
import { streakOf } from '../../rules/streak';
import { offerOn } from '../../rules/today';
import type { Room } from '../../shell/room';
import { shell, useShell } from '../../shell/state';
import { walker } from '../../walk/here';
import { usePhase } from '../../walk/use';
import { words } from '../../words';
import { Example } from '../Example';
import { GoalOffer } from '../goal/Goal';
import { PlanCard } from '../plan/PlanCard';
import { WalkButton } from '../walk/WalkButton';
import { WeightCard } from '../weight/WeightCard';
import { Back } from './Back';
import { ChallengeCard } from './ChallengeCard';
import { Facts } from './Facts';
import { Finished } from './Finished';
import { MomentOffer } from './MomentOffer';
import { Link, Note } from './Notes';
import { Pill } from './Pill';
import { Streak } from './Streak';
import { WeekCard } from './WeekCard';

const w = words.home;

/**
 * The first screen. Its upper part is clear: the living island behind the whole app is seen there, and a touch on it goes in. Below it
 * the day in one number, the one thing to do, and by scrolling the week.
 */
export function Home({ open, room, scroll, away, evening, onScrolled }: {
  open: boolean; room: Room; scroll: Animated.Value; away: Animated.Value; evening: boolean; onScrolled(scrolled: boolean): void;
}) {
  const { days, status, example, whole } = useHistory();
  const save = useKeep();
  const { goals, gentle, seen, name, rest, plan } = save;
  const { tops } = useShell();
  const waiting = useWaiting();
  const walking = usePhase() !== 'none';
  const install = useInstall(status);
  const news = usePainted();
  const { steps: came, back } = useArrival();
  const welcome = back !== null && !walking && <Back steps={back} gentle={gentle} painting={waiting.next?.id ?? null} />;
  const roomy = room.height - room.bar - room.low > 280; // else « Partir en balade » would go under the bar
  const list = useRef<ScrollView>(null);

  const day = days[days.length - 1];
  const known = days.some((d) => d.steps !== null);
  const goal = goalOn(day.date, goals);
  const walked = day.steps ?? 0;
  const asks = known && shouldPropose({ days, today: day.date, goals, lastAsked: seen.goal });
  const row = known && whole ? streakOf({ today: day.date, days, goals, rest }) : 0;
  const offer = known ? offerOn(save, day.date, { goal: asks, walks: walker.can, reminds: phone.can.remind }) : null;

  // One offer put away, the next lies where it was: a second tap must not take that one too.
  const offered = useRef(offer);
  useLayoutEffect(() => {
    if (open && offered.current !== null && offer !== null && offered.current !== offer) turned();
    offered.current = offer;
  }, [open, offer]);

  const was = useRef(tops);
  useEffect(() => {
    if (open && was.current !== tops) list.current?.scrollTo({ y: 0, animated: true });
    was.current = tops;
  }, [open, tops]);

  // Once the brush has had its moment on the island.
  useEffect(() => {
    if (!news || !open) return undefined;
    const later = setTimeout(() => { if (!shell.get().sheet) shell.sheet(<Finished {...news} />); }, 1800);
    return () => clearTimeout(later);
  }, [news, open]);

  const onScroll = Animated.event([{ nativeEvent: { contentOffset: { y: scroll } } }], {
    useNativeDriver: true,
    listener: ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => onScrolled(nativeEvent.contentOffset.y > room.low - 120),
  });
  const onSky = evening ? styles.light : undefined;

  return (
    <>
      <Animated.ScrollView ref={list} onScroll={onScroll} scrollEventThrottle={16} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: room.bar + 48 }}>
        <Animated.View style={[styles.top, { height: room.low, opacity: away.interpolate({ inputRange: [0, 0.4], outputRange: [1, 0], extrapolate: 'clamp' }) }]}>
          <Press accessibilityLabel={words.bar.enter} onPress={shell.enter} style={StyleSheet.absoluteFill} />
          {/* It goes before it reaches the clock, which stands still over the page. */}
          <Animated.View pointerEvents="box-none" style={[styles.head, { marginTop: room.head, opacity: scroll.interpolate({ inputRange: [0, 28], outputRange: [1, 0], extrapolate: 'clamp' }) }]}>
            {/* The series stands beside the date, so that the name below has the whole width. */}
            <View style={styles.above} pointerEvents="box-none">
              <View style={styles.date} pointerEvents="none">
                <T as="small" style={[styles.sky, onSky]}>{w.date(longDay(day.date))}</T>
              </View>
              {row > 0 && (
                <Press accessibilityLabel={w.streak.says(row)} hitSlop={6} onPress={() => shell.sheet(<Streak />)} style={styles.streak}>
                  <Sign of="fire" size={19} colour={C.flame} />
                  <T as="small" strong maxFontSizeMultiplier={1.3}>{room.width >= 360 ? w.streak.row(row) : w.streak.days(row)}</T>
                </Press>
              )}
            </View>
            <View style={styles.name} pointerEvents="none">
              <T as="h2" numberOfLines={1} style={[styles.hello, onSky]}>{w.hello(name, new Date().getHours())}</T>
              {example && <Example onSky />}
            </View>
          </Animated.View>
          <View pointerEvents="none" style={styles.veil} />
          <View pointerEvents="box-none" style={styles.low}><Pill waiting={waiting} gentle={gentle} came={open && !walking && back === null ? came : 0} /></View>
        </Animated.View>

        <View style={styles.page}><View style={styles.read}>
          {known && (gentle
            ? <T as="h1" centre>{w.gentle(goal === null ? Math.min(0.9, walked / 10000) : walked / goal)}</T>
            : <Walked walked={walked} goal={goal} />)}
          {known && goal !== null && <View style={styles.track}><Track share={walked / goal} /></View>}
          {!known && status === 'new' && <Link />}
          {!known && status === 'asked' && <Note {...w.nothing} onPress={Platform.OS === 'web' ? undefined : openHealth} />}
          {!known && status === 'none' && !install && <Note {...w.none} />}
          {install && <Note {...w.install} onPress={installHealth} />}
          {status === 'error' && <Note {...w.error} onPress={() => { void refresh(); }} />}
          {roomy && welcome}

          {offer === 'goal' && goal === null && <GoalOffer today={day.date} />}
          {(known || status === 'asked' || walking) && <WalkButton />}
          {!roomy && welcome}
          {offer === 'goal' && goal !== null && <GoalOffer today={day.date} />}
          {known && !gentle && <Facts days={days} />}
          {known && goals.length > 0 && <WeekCard today={day} />}
          {known && <PlanCard offered={offer === 'plan'} />}
          {known && <MomentOffer offered={offer === 'moment'} />}
          {known && goals.length > 0 && !plan && <ChallengeCard />}
          {known && <WeightCard />}
        </View></View>
      </Animated.ScrollView>
      <Animated.View
        pointerEvents="none"
        style={[styles.band, { height: room.head, opacity: scroll.interpolate({ inputRange: [room.low - 150, room.low - 100], outputRange: [0, 1], extrapolate: 'clamp' }) }]}
      />
    </>
  );
}

function Walked({ walked, goal }: { walked: number; goal: number | null }) {
  const calm = useCalm();
  const at = useGlide(walked, calm ? 0 : 700);
  const done = goal !== null && walked >= goal;
  return (
    <View accessible accessibilityLabel={w.says(walked, goal)}>
      <T as="day" centre numberOfLines={1} adjustsFontSizeToFit>{steps(at)}</T>
      {done ? (
        <View style={styles.done}>
          <Sign of="check-circle" size={20} colour={C.green} />
          <T strong colour={C.steps.words}>{w.reached}</T>
          <T soft>{w.over(goal)}</T>
        </View>
      ) : goal === null
        ? <T soft centre>{w.today}</T>
        : <T soft centre>{w.of[0]}<T strong>{steps(goal)}</T>{w.of[1]}</T>}
    </View>
  );
}

const styles = StyleSheet.create({
  top: { zIndex: 1 }, // the shadow of the pill falls on the page below
  head: { justifyContent: 'center', minHeight: 46, paddingHorizontal: SIDE },
  above: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  date: { flexShrink: 1 },
  name: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sky: { color: C.sky },
  hello: { fontSize: 22, flexShrink: 1 },
  light: { color: '#ffffff' },
  // Up a little, so that the head ends above the island. No wider than need be: the longest date stands beside it on a narrow phone.
  streak: { marginTop: -4, minHeight: 32, borderRadius: 16, paddingLeft: 9, paddingRight: 11, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255, 255, 255, 0.92)', boxShadow: LIFT },
  low: { position: 'absolute', left: SIDE, right: SIDE, bottom: 6, alignItems: 'center' },
  // The water falls lower than the island hangs: it goes into the white of the page, never behind its words.
  veil: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 56, ...gradient('linear-gradient(rgba(255, 255, 255, 0), rgba(255, 255, 255, 0.92) 50%, #ffffff 72%)') },
  page: { backgroundColor: '#ffffff' },
  read: { paddingHorizontal: SIDE, width: '100%', maxWidth: WIDEST + 2 * SIDE, alignSelf: 'center' },
  track: { marginTop: 13 },
  done: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, flexWrap: 'wrap' },
  band: { position: 'absolute', left: 0, right: 0, top: 0, backgroundColor: 'rgba(255, 255, 255, 0.97)' },
});
