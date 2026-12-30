import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';

import { useIsland } from '../game/island';
import type { Scene } from '../game/IslandPlace';
import { history } from '../health/history';
import { useKeep } from '../keep';
import { useCalm } from '../look/calm';
import { turned } from '../look/settle';
import { C } from '../look/theme';
import '../phone/reminding'; // from here on the reminders are planned and heard
import '../places/album/met'; // and the day is written down on which someone moves in
import { Friends } from '../places/friends/Friends';
import { Hello } from '../places/hello/Hello';
import { Home } from '../places/home/Home';
import { Profile } from '../places/profile/Profile';
import { Progress } from '../places/progress/Progress';
import { WalkStrip } from '../places/walk/WalkButton';
import { Walking } from '../places/walk/Walking';
import { walker } from '../walk/here';
import { walks } from '../walk/walks';
import { words } from '../words';
import { Bar, type Tab } from './Bar';
import { useClock } from './clock';
import { onBack } from './onBack';
import { above, useRoom } from './room';
import { Sheet } from './Sheet';
import { Stack } from './Stack';
import { shell, useShell, type PlaceKey } from './state';
import { World } from './World';
import './address'; // from here on the addresses of the widgets are heard
import '../phone/outside'; // and they are told of the day and of a walk

const HOME: Tab = { key: 'home', name: words.bar.home, icon: 'house' };
const PLACES: (Tab & { Place: ComponentType<{ open: boolean }> })[] = [
  { key: 'progress', name: words.bar.progress, icon: 'chart-bar', Place: Progress },
  { key: 'friends', name: words.bar.friends, icon: 'users', Place: Friends },
  { key: 'profile', name: words.bar.profile, icon: 'user', Place: Profile },
];

const AWAY = 460; // the page goes down before the island
const BACK = 380;

export function Shell() {
  return <SafeAreaProvider initialMetrics={initialWindowMetrics}><Layers /></SafeAreaProvider>;
}

/** From back to front: the sky and the island, the first screen that is clear above, the other places, the bar, pages, a sheet. During
 *  the first start all but the island is away and that start lies over it. */
function Layers() {
  const { place, walk, over, card, island, pages, sheet } = useShell();
  const { state } = useIsland();
  const room = useRoom();
  const first = useKeep().hello === null;
  const [asks, setAsks] = useState(false); // the first start is past its promise: the island hangs a little higher, over its pages
  const calm = useCalm();
  const [opened, setOpened] = useState<PlaceKey[]>([place]);
  const [scrolled, setScrolled] = useState(false); // the sky is no longer under the clock
  const scroll = useRef(new Animated.Value(0)).current; // of the first screen: the island hangs from it
  const out = island || (walk && !pages.length) || first; // the places are away. The end of a walk has pages of its own over it.
  const away = useRef(new Animated.Value(out ? 1 : 0)).current;

  if (!opened.includes(place)) setOpened([...opened, place]);

  const up = useMemo(() => Animated.multiply(
    scroll.interpolate({ inputRange: [0, 1], outputRange: [0, -1], extrapolateLeft: 'clamp' }),
    away.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
  ), [scroll, away]);

  useEffect(() => {
    const moving = Animated.timing(away, {
      toValue: out ? 1 : 0,
      duration: calm ? 0 : out ? AWAY : BACK,
      easing: out ? Easing.in(Easing.cubic) : Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    moving.start();
    return () => moving.stop();
  }, [out, calm, away]);
  useEffect(() => { history.watchWhile(!island); }, [island]);
  // The app was ended: a walk that went goes on, and one that was over is still to be put away.
  useEffect(() => {
    if (walker.get().phase === 'none') return;
    if (walks.get().ended) walker.end().then(shell.over, () => shell.walk(true));
    else shell.walk(true);
  }, []);
  useEffect(() => onBack(shell.back), []);
  useLayoutEffect(turned, [walk, over, island, pages[pages.length - 1]?.key, sheet, first]);

  const scene: Scene = island ? 'island' : first ? 'home' : pages.length ? 'covered' : over ? 'over' : walk ? 'walk' : place === 'home' ? 'home' : 'covered';
  const evening = state?.evening ?? false;
  const dusk = useLate(evening, calm ? 0 : 700); // what is written on the sky changes when that is half way over
  useClock(island || (dusk && (scene === 'walk' || scene === 'over' || (scene === 'home' && (first || !scrolled)))));
  // In the first start the island hangs above the promise, then above what is asked, and the sky reaches down behind both. After a walk it has what the card leaves.
  const seen = useMemo(() => {
    if (first) return { ...room, island: asks ? room.start : room.hello, low: room.hello.low - 22 };
    return over && card ? { ...room, over: above(room, card) } : room;
  }, [first, asks, room, over, card]);
  const under = pages.length > 0 || sheet !== null; // something lies over the places

  return (
    <View style={styles.app}>
      <World scene={scene} room={seen} up={up} evening={evening} />
      <Animated.View
        pointerEvents={out ? 'none' : 'box-none'}
        accessibilityElementsHidden={out}
        importantForAccessibility={out ? 'no-hide-descendants' : 'auto'}
        style={[StyleSheet.absoluteFill, { transform: [{ translateY: away.interpolate({ inputRange: [0, 1], outputRange: [0, room.height + 60] }) }] }]}
      >
        <View style={[StyleSheet.absoluteFill, over && styles.closed]} accessibilityElementsHidden={under} importantForAccessibility={under ? 'no-hide-descendants' : 'auto'}>
          <View style={[StyleSheet.absoluteFill, place !== 'home' && styles.closed]}>
            <Home open={scene === 'home' && !first} room={room} scroll={scroll} away={away} evening={dusk} onScrolled={setScrolled} />
          </View>
          {PLACES.filter(({ key }) => opened.includes(key)).map(({ key, Place }) => (
            <View key={key} style={[StyleSheet.absoluteFill, styles.page, key !== place && styles.closed]}><Place open={key === place && !out && !pages.length} /></View>
          ))}
          <View style={styles.bar}><Bar tabs={[HOME, ...PLACES]} place={place} room={room} /></View>
          {place !== 'home' && <WalkStrip bottom={room.bar + 42} />}
        </View>
        <Stack pages={pages} width={room.width} />
      </Animated.View>
      <Walking open={walk && !island && !pages.length} over={over} room={room} />
      {first && <Hello room={room} onAsks={setAsks} />}
      <Sheet room={room}>{sheet}</Sheet>
    </View>
  );
}

/** The same, that much later. */
function useLate<T>(value: T, ms: number): T {
  const [late, setLate] = useState(value);
  useEffect(() => {
    const change = setTimeout(() => setLate(value), ms);
    return () => clearTimeout(change);
  }, [value, ms]);
  return late;
}

const styles = StyleSheet.create({
  app: { flex: 1, backgroundColor: C.page, overflow: 'hidden' },
  page: { backgroundColor: C.page },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  closed: { display: 'none' },
});
