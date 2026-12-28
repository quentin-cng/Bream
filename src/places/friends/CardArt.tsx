// The picture one sends, exactly as it is sent: 1080 × 1620, one's own island large in a sky that goes over into white. Top right a code that
// carries the island itself (src/rules/card.ts), and beside it what one does with it. On the screen it is the same drawing made small.
import { useId, type Ref } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, G, Image, LinearGradient, Path, Rect, Stop, Text } from 'react-native-svg';

import { C, drawn, LIFT } from '../../look/theme';
import { STAMP, type toldSteps } from '../../rules/card';
import { qr } from '../../rules/qr';
import { words } from '../../words';
import { HIGH, SHEET, WIDE } from './picture';

export type Face = {
  name: string;
  steps: ReturnType<typeof toldSteps>; // null: none are told
  painted: number; // drawings
  island: { uri: string; w: number; h: number; evening: boolean };
  code: string; // what the code says
  example: boolean; // the steps are made up (a browser)
};

const w = words.friends;
const ISLAND = { x: 50, y: 370, width: 980, height: 930 }; // where the island has its room
const LEFT = 75; // as far from the edge as the code is on the other side
const DAY = [['0', '#cfe4f8'], ['0.45', '#e9f2fb'], ['0.76', '#ffffff']];
const EVENING = [['0', '#3f4579'], ['0.36', '#8783b4'], ['0.63', '#ddd5ea'], ['0.79', '#ffffff']];

export const title = (name: string) => (name ? w.island(name) : w.myIsland);

export const rounded = (width: number) => width * 0.05; // its corners on the screen; the file has none

/** The picture, `width` points wide. `ref`: its drawing, for the file (picture.ts). */
export function CardArt({ ref, width, face, label, style }: { ref?: Ref<Svg>; width: number; face: Face; label: string; style?: StyleProp<ViewStyle> }) {
  const sky = `sky${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const { island, steps, painted, name } = face;
  const scale = width / SHEET.width;
  const at = fit(island.w, island.h);
  const head = island.evening ? '#ffffff' : C.ink;
  const facts: [string, string][] = [
    ...(steps ? [[w.count(steps.steps), w.steps[steps.of]] as [string, string]] : []),
    ...(painted ? [[w.count(painted), w.painted(painted)] as [string, string]] : []),
  ];

  return (
    <View style={[styles.lies, { width, height: (width * HIGH) / WIDE, borderRadius: rounded(width) }, style]} accessible accessibilityRole="image" accessibilityLabel={label}>
      <View style={[styles.sheet, { width: SHEET.width, height: SHEET.height, left: (width - SHEET.width) / 2, top: (width * 1.5 - SHEET.height) / 2, transform: [{ scale }] }]}>
        <Svg ref={ref} width={SHEET.width} height={SHEET.height} viewBox={`0 0 ${WIDE} ${HIGH}`}>
          <Defs>
            <LinearGradient id={sky} x1="0" y1="0" x2="0" y2="1">
              {(island.evening ? EVENING : DAY).map(([offset, colour]) => <Stop key={offset} offset={offset} stopColor={colour} />)}
            </LinearGradient>
          </Defs>
          <Rect width={WIDE} height={HIGH} fill={`url(#${sky})`} />
          <Image href={{ uri: island.uri }} x={at.x} y={at.y} width={at.width} height={at.height} preserveAspectRatio="xMidYMid meet" />

          <Text x={LEFT} y={158} {...drawn('bold')} fontSize={62} letterSpacing={-1} fill={head}>{w.brand}</Text>
          {w.invite.map((line, i) => <Text key={line} x={LEFT} y={224 + i * 48} {...drawn('read')} fontSize={36} fill={island.evening ? '#ffffff' : C.sky}>{line}</Text>)}
          {face.example && steps && (
            <G>
              <Rect x={LEFT} y={306} width={158} height={48} rx={24} fill={C.gold.pale} />
              <Text x={LEFT + 79} y={340} {...drawn('strong')} fontSize={29} fill={C.gold.words} textAnchor="middle">{words.example}</Text>
            </G>
          )}
          <Code text={face.code} />

          <Text x={WIDE / 2} y={facts.length > 1 || steps ? 1392 : facts.length ? 1430 : 1456} {...drawn('bold')} fontSize={sized(title(name), 84, 940)} letterSpacing={-1.5} fill={C.ink} textAnchor="middle">
            {title(name)}
          </Text>
          {!steps && painted > 0 && (
            <Text x={WIDE / 2} y={1508} {...drawn('read')} fontSize={44} fill={C.soft} textAnchor="middle">{`${w.count(painted)}\u00a0${w.painted(painted)}`}</Text>
          )}
          {steps && facts.map(([number, what], i) => {
            const x = WIDE / 2 + (i - (facts.length - 1) / 2) * 420;
            return (
              <G key={what}>
                <Text x={x} y={1492} {...drawn('bold')} fontSize={66} letterSpacing={-1} fill={C.ink} textAnchor="middle">{number}</Text>
                <Text x={x} y={1544} {...drawn('read')} fontSize={34} fill={C.soft} textAnchor="middle">{what}</Text>
              </G>
            );
          })}
          {steps && facts.length > 1 && <Rect x={WIDE / 2 - 1.5} y={1440} width={3} height={104} fill={C.line} />}
        </Svg>
      </View>
    </View>
  );
}

// Roughly how long a line is in Figtree: there is no way to ask before it is drawn. Narrow signs, wide ones, capitals, emoji and the rest.
const long = (text: string, size: number) =>
  Array.from(text).reduce((sum, sign) => sum + (/[\s.,’'!:;ilIj|]/.test(sign) ? 0.29 : /[frt()1-]/.test(sign) ? 0.41 : /[mwMW]/.test(sign) ? 0.9 : sign.codePointAt(0)! > 0x2e80 ? 1.25 : /\p{Lu}/u.test(sign) ? 0.69 : 0.57), 0) * size;
const sized = (text: string, size: number, room: number) => Math.floor(Math.min(size, (size * room) / Math.max(1, long(text, size))));

// The island as large as its room lets it be, whole, and in the middle of it.
function fit(wide: number, high: number) {
  const k = Math.min(ISLAND.width / wide, ISLAND.height / high);
  return { x: ISLAND.x + (ISLAND.width - wide * k) / 2, y: ISLAND.y + (ISLAND.height - high * k) / 2, width: wide * k, height: high * k };
}

// The code in ink on white, nothing inside it and four clear modules round it. Its place is known to whoever reads it (STAMP).
function Code({ text }: { text: string }) {
  const square = qr(text);
  const m = Math.floor(STAMP.box / (square.length + 8)); // whole pixels in the file
  const [left, top] = [STAMP.cx - (square.length * m) / 2, STAMP.cy - (square.length * m) / 2].map(Math.round);
  // One stroke of the pen for each run of ink in a row.
  const ink = square.map((row, y) => row.map((on) => (on ? '1' : '0')).join('').replace(/1+|0+/g, (run, x: number) =>
    (run[0] === '1' ? `M${left + x * m} ${top + y * m}h${run.length * m}v${m}h${-run.length * m}z` : ''))).join('');
  const ground = { x: STAMP.cx - STAMP.box / 2, y: STAMP.cy - STAMP.box / 2, width: STAMP.box, height: STAMP.box, rx: 30 };
  return (
    <G>
      <Rect {...ground} y={ground.y + 8} fill="#14283c" opacity={0.1} />
      <Rect {...ground} fill="#ffffff" />
      <Path d={ink} fill={C.ink} />
    </G>
  );
}

const styles = StyleSheet.create({
  lies: { overflow: 'hidden', boxShadow: LIFT },
  sheet: { position: 'absolute' },
});
