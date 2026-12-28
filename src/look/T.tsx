import { PixelRatio, Platform, StyleSheet, Text, type TextProps, type TextStyle } from 'react-native';

import { C, FONT } from './theme';

// Text grows with the phone's own setting, but not past what a page can hold.
const GROW = { day: 1.15, count: 1.2, h1: 1.3, h2: 1.35, h3: 1.4, body: 1.6, small: 1.6, tiny: 1.4 };

type Hand = keyof typeof GROW;

/** Every word of the app. day: the one number of a screen. count: a large number. h1: a page. h2: a part of it. h3: a card. body, small, tiny: to read. */
export function T({ as = 'body', soft, strong, centre, colour, style, ...rest }: TextProps & {
  as?: Hand; soft?: boolean; strong?: boolean; centre?: boolean; colour?: string;
}) {
  const all = [styles[as], soft && styles.soft, strong && styles.strong, centre && styles.centre, colour ? { color: colour } : null, style];
  // Android lets the space between letters go on growing where the letters stop: there it is given smaller by as much.
  const over = Platform.OS === 'android' ? PixelRatio.getFontScale() / (rest.maxFontSizeMultiplier ?? GROW[as]) : 1;
  return (
    <Text
      maxFontSizeMultiplier={GROW[as]}
      accessibilityRole={as === 'h1' || as === 'h2' ? 'header' : undefined}
      {...rest}
      style={over > 1 ? [all, { letterSpacing: (StyleSheet.flatten<TextStyle>(all).letterSpacing ?? 0) / over }] : all}
    />
  );
}

const styles = StyleSheet.create({
  day: { fontFamily: FONT.bold, fontSize: 66, lineHeight: 70, letterSpacing: -1.6, color: C.ink, fontVariant: ['tabular-nums'] },
  count: { fontFamily: FONT.bold, fontSize: 36, lineHeight: 42, letterSpacing: -1, color: C.ink },
  h1: { fontFamily: FONT.bold, fontSize: 30, lineHeight: 36, letterSpacing: -0.6, color: C.ink },
  h2: { fontFamily: FONT.bold, fontSize: 20, lineHeight: 26, letterSpacing: -0.3, color: C.ink },
  h3: { fontFamily: FONT.strong, fontSize: 17, lineHeight: 22, letterSpacing: -0.1, color: C.ink },
  body: { fontFamily: FONT.read, fontSize: 16, lineHeight: 22, color: C.ink },
  small: { fontFamily: FONT.read, fontSize: 14, lineHeight: 19, color: C.ink },
  tiny: { fontFamily: FONT.read, fontSize: 13, lineHeight: 17, color: C.ink },
  soft: { color: C.soft },
  strong: { fontFamily: FONT.strong },
  centre: { textAlign: 'center' },
});
