import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { ICONS, type IconName } from './icons';
import { C } from './theme';

export type { IconName } from './icons';

/** A sign beside words or on a button. For whoever cannot see it, the words say it. */
export function Sign({ of, size = 22, colour = C.ink, bold }: { of: IconName; size?: number; colour?: string; bold?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 256 256" style={styles.sign} accessible={false}>
      <Path d={ICONS[of][bold ? 1 : 0]} fill={colour} />
    </Svg>
  );
}

/** A sign on a small ground of its own, at the head of a row or a card. */
export function Badge({ of, colour, ground, size = 32, bold }: { of: IconName; colour: string; ground: string; size?: number; bold?: boolean }) {
  return (
    <View style={[styles.badge, { width: size, height: size, borderRadius: size * 0.32, backgroundColor: ground }]}>
      <Sign of={of} size={Math.round(size * 0.58)} colour={colour} bold={bold} />
    </View>
  );
}

const styles = StyleSheet.create({
  sign: { flexShrink: 0 },
  badge: { alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
});
