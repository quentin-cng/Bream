// In a browser react-native-svg draws its picture without the page's letters and without pictures that are not in the drawing itself. So the
// drawing is copied, its letters and pictures are put inside it as data: addresses, and it is drawn once more.
import type Svg from 'react-native-svg';

export const WIDE = 1080;
export const HIGH = 1620;
export const SHEET = { width: WIDE, height: HIGH };

const asData = async (url: string) => {
  if (url.startsWith('data:')) return url;
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`${url}: ${answer.status}`);
  const blob = await answer.blob();
  return new Promise<string>((done, failed) => {
    const reader = new FileReader();
    reader.onload = () => done(String(reader.result));
    reader.onerror = () => failed(reader.error);
    reader.readAsDataURL(blob);
  });
};

// The letters the card is written in: tools/studio/web.mjs puts them into the page.
const letters = () => Object.entries((window as { LETTERS?: Record<string, string> }).LETTERS ?? {})
  .map(([name, file]) => `@font-face { font-family: '${name}'; src: url(${file}); }`).join('\n');

export async function cardPng(svg: Svg): Promise<string> {
  const copy = (svg as unknown as { elementRef: { current: SVGSVGElement } }).elementRef.current.cloneNode(true) as SVGSVGElement;
  copy.removeAttribute('style');
  copy.setAttribute('width', String(WIDE));
  copy.setAttribute('height', String(HIGH));
  for (const image of copy.querySelectorAll('image')) {
    try {
      image.setAttribute('href', await asData(image.getAttribute('href') ?? ''));
    } catch (error) {
      console.warn('A picture is missing on the card', error); // the paint under it is still there
      image.remove();
    }
  }
  const style = document.createElementNS('http://www.w3.org/2000/svg', 'style');
  style.textContent = letters();
  copy.prepend(style);

  const drawn = new Image();
  drawn.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
  await drawn.decode();
  const canvas = document.createElement('canvas');
  canvas.width = WIDE;
  canvas.height = HIGH;
  const paint = canvas.getContext('2d')!;
  // WebKit draws the first time before the pictures and letters inside are ready: draw, wait, draw again.
  paint.drawImage(drawn, 0, 0, WIDE, HIGH);
  await new Promise((go) => setTimeout(go, 250));
  paint.drawImage(drawn, 0, 0, WIDE, HIGH);
  return canvas.toDataURL('image/png').replace('data:image/png;base64,', '');
}
