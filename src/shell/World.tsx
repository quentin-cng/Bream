import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, StyleSheet } from 'react-native';

import { useIsland } from '../game/island';
import { IslandPlace, type Scene } from '../game/IslandPlace';
import { lying } from '../game/lying';
import { stillOf } from '../game/still';
import { useCalm } from '../look/calm';
import { SKY, gradient } from '../look/theme';
import type { Room } from './room';

const OVER = 400; // so long the living island takes to come over its picture
const SOON = 250; // the island is made that long after the first page stands, so that it never slows that one

/**
 * What hangs behind every screen: a sky that goes over into the white of the page, and the one living island. Until that has drawn itself
 * the picture it gave of itself the last time is in its place. `up`: how far the page above it is scrolled.
 */
export function World({ scene, room, up, evening }: {
  scene: Scene; room: Room; up: Animated.AnimatedInterpolation<number>; evening: boolean;
}) {
  const calm = useCalm();
  const picture = stillOf(useIsland());
  const [made, setMade] = useState(false);
  const [stands, setStands] = useState(false);
  const dusk = useRef(new Animated.Value(evening ? 1 : 0)).current;
  const still = useRef(new Animated.Value(1)).current; // the picture of the last time
  const deep = useRef(new Animated.Value(0)).current; // on a walk the sky goes down to its card
  const near = scene === 'walk' || scene === 'over'; // the island does not hang where its picture does
  const inside = scene === 'island';

  useEffect(() => { const later = setTimeout(() => setMade(true), SOON); return () => clearTimeout(later); }, []);
  useEffect(() => {
    Animated.timing(dusk, { toValue: evening ? 1 : 0, duration: calm ? 0 : 1500, useNativeDriver: true }).start();
  }, [dusk, evening, calm]);
  useEffect(() => {
    // The living one comes over it exactly: only then it goes, so that the sky is never seen through both. In the game that one is larger:
    // there the one goes while the other comes.
    const goes = stands && !near;
    Animated.timing(still, { toValue: stands || near ? 0 : 1, delay: goes && !inside ? OVER : 0, duration: goes && !calm ? 150 : 0, useNativeDriver: true }).start();
  }, [still, stands, near, inside, calm]);

  useEffect(() => {
    Animated.timing(deep, { toValue: near ? 1 : 0, duration: calm ? 0 : 700, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }).start();
  }, [deep, near, calm]);

  const high = room.low - 8;
  const sky = { height: high, transform: [{ scaleY: deep.interpolate({ inputRange: [0, 1], outputRange: [1, Math.max(1, (room.near.bottom + 70) / high)] }) }] };
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateY: up }] }]}>
      <Animated.View style={[styles.sky, sky, gradient(SKY.day)]} />
      <Animated.View style={[styles.sky, sky, gradient(SKY.evening), { opacity: dusk }]} />
      {picture && (
        <Animated.View style={[styles.still, lying(picture, room.width, room.island), { opacity: still }]}>
          <Image source={picture.source} fadeDuration={0} accessible={false} alt="" style={styles.fill} />
        </Animated.View>
      )}
      {(made || scene === 'island') && <IslandPlace scene={scene} room={room} onStands={setStands} />}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  sky: { position: 'absolute', left: 0, right: 0, top: 0, transformOrigin: 'top' },
  still: { position: 'absolute' },
  fill: { width: '100%', height: '100%' }, // said in so many words: a picture of the app has a size of its own
});
