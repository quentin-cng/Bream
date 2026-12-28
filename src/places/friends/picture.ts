// The card as a PNG of 1080 × 1620 pixels, without the « data: » before it. In a browser: picture.web.ts.
import { PixelRatio, Platform } from 'react-native';
import type Svg from 'react-native-svg';

export const WIDE = 1080;
export const HIGH = 1620;
// An iPhone draws the picture as large as the drawing lies on the screen, in its points: it is laid out so that its pixels are those of the
// card, and then made smaller to be seen. Android takes the pixels it is asked for.
const DOT = Platform.OS === 'ios' ? PixelRatio.get() : 1;
export const SHEET = { width: WIDE / PixelRatio.get(), height: HIGH / PixelRatio.get() };

export function cardPng(svg: Svg): Promise<string> {
  return new Promise((done, failed) => {
    const late = setTimeout(() => failed(new Error('the card was not drawn')), 8000);
    svg.toDataURL((data?: string) => {
      clearTimeout(late);
      if (data) done(data.replace(/\s/g, ''));
      else failed(new Error('the card was not drawn'));
    }, { width: WIDE / DOT, height: HIGH / DOT });
  });
}
