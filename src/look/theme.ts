// The look of the app (docs/design/2026-12-26-app/CONCEPT.md): white pages, quiet cards, one green button, colour where a number means something.
import { Platform, type ViewStyle } from 'react-native';

export const C = {
  page: '#ffffff',
  card: '#f5f7f4',
  line: '#e6eae4',
  ghost: '#c5ccc4', // what cannot be pressed now, and the arrow at the end of a row
  ink: '#1c211e',
  soft: '#525a54', // small words, on white and on a card
  faint: '#5f6761', // axes, the places in the bar where one is not
  sky: '#4d5650', // small words on the sky by day

  green: '#2a8447', // steps, the goal, what is done
  leaf: '#46ae63',
  // What a colour stands for, each with its words (dark enough on its own pale ground) and that ground.
  steps: { sign: '#2a8447', words: '#217a3d', pale: '#e6f3e9' },
  distance: { sign: '#2f74c8', words: '#2866b4', pale: '#e4eefa' },
  energy: { sign: '#e2641b', words: '#b8470b', pale: '#fdeee4' },
  time: { sign: '#7359c0', words: '#6750b3', pale: '#efebfa' },
  weight: { sign: '#13808a', words: '#10707a', pale: '#e3f2f3' },
  gold: { sign: '#c98a12', words: '#8a5d00', pale: '#fff3d6' },
  heart: '#e5476b',
  flame: '#f0762b',
  danger: '#b3261e',
};

export const SIDE = 20; // from what is read to the edge of the phone
export const WIDEST = 480; // of what is read, on a wide screen
export const ROUND = 22; // of a card

/** The names are those of the files in assets/fonts, on all three systems. */
export const FONT = { read: 'Figtree-Medium', plain: 'Figtree-Regular', strong: 'Figtree-SemiBold', bold: 'Figtree-Bold' };
const HEAVY = { read: '500', plain: '400', strong: '600', bold: '700' };

/** The same for letters inside a drawing (react-native-svg): on an iPhone it takes the family's plain ones unless it is told how heavy they are. */
export const drawn = (font: keyof typeof FONT) => ({ fontFamily: FONT[font], ...(Platform.OS === 'ios' && { fontWeight: HEAVY[font] }) });

/** 'linear-gradient(#a, #b)' as every platform wants it said. */
export const gradient = (css: string): ViewStyle =>
  (Platform.OS === 'web' ? { backgroundImage: css } : { experimental_backgroundImage: css }) as ViewStyle;

// Shadows, for what floats over the island and for nothing else.
export const LIFT = '0px 1px 2px rgba(20, 40, 50, 0.06), 0px 6px 18px rgba(20, 40, 50, 0.09)';
export const HIGH = '0px -8px 40px rgba(20, 40, 50, 0.14)';

/** The sky over the first screen, down to where the page begins. */
export const SKY = {
  day: 'linear-gradient(#cfe4f8, #e9f2fb 58%, #ffffff)',
  evening: 'linear-gradient(#3f4579, #8783b4 50%, #ddd5ea 80%, #ffffff)',
};
