import { Image, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { SHAPES } from './shapes';

// The paintings, as they come: { gland: require('../../../assets/app/finds/gland.webp') }. What has none is drawn simply.
const PICTURES: Record<string, number> = {};

const INK = '#3A2718';

/** hidden: it has not been found yet, and only its shade is seen. */
export function FindPicture({ id, size, hidden }: { id: string; size: number; hidden?: boolean }) {
  if (PICTURES[id] && !hidden) return <Image source={PICTURES[id]} fadeDuration={0} accessible={false} alt="" style={{ width: size, height: size }} />;
  return (
    <View aria-hidden style={hidden && { opacity: 0.13 }}>
      <Svg width={size} height={size} viewBox="0 0 100 100" accessible={false}>
        {(SHAPES[id] ?? []).map(([d, fill], i) => (
          <Path key={i} d={d} fill={hidden && fill ? INK : fill ?? 'none'} stroke={INK} strokeWidth={fill ? 3 : 2.6} strokeLinecap="round" strokeLinejoin="round" />
        ))}
      </Svg>
    </View>
  );
}
