import type { ReactNode } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { useHistory } from '../../health/history';
import { useKeep } from '../../keep';
import { Heading, Press } from '../../look/Press';
import { Track } from '../../look/Ring';
import { T } from '../../look/T';
import { C, ROUND } from '../../look/theme';
import { Page } from '../../shell/Page';
import { shell } from '../../shell/state';
import { piece, words } from '../../words';
import { nameOf } from '../album/folk';
import { pictureHere } from './here';
import { DrawingSheet } from './Sheet';
import type { Drawing } from './shelf';
import { nameOfPiece, useShelf } from './use';

const w = words.drawings;

/** All the drawings: the one that is being painted, those that are, and pale those that can still be, now or later. */
export function All() {
  const shelf = useShelf();
  const { example } = useHistory();
  const { gentle } = useKeep();
  if (!shelf) return null;
  const { painted, now, next, toCome, of, isle } = shelf;
  const open = toCome.filter((one) => !one.after);
  const later = toCome.filter((one) => one.after).sort((a, b) => a.after - b.after);
  const left = !next || gentle ? '' : next.finishes ? w.soon : w.still(next.missing);
  return (
    <Page title={w.title} example={example}>
      {now && next && (
        <>
          <Heading>{w.now}</Heading>
          <Press accessibilityLabel={[nameOfPiece(now.id), left].filter(Boolean).join(', ')} onPress={() => shell.sheet(<DrawingSheet id={now.id} toCome />)} style={styles.now}>
            <Image source={pictureHere(now.id)} fadeDuration={0} accessible={false} alt="" style={styles.small} />
            <View style={styles.far}>
              <T as="h3">{nameOfPiece(now.id)}</T>
              {left ? <T as="small" soft>{left}</T> : null}
              <Track share={1 - next.missing / now.steps} />
            </View>
          </Press>
        </>
      )}

      <Heading more={w.count(painted.length, of, isle)}>{w.painted}</Heading>
      <Grid>
        {painted.map((one) => <One key={one.id} drawing={one} line={one.who.length ? w.lives(one.who.map(nameOf)) : ''} />)}
      </Grid>

      {open.length > 0 && (
        <>
          <Heading>{w.toCome}</Heading>
          <Grid>
            {open.map((one) => (
              <One key={one.id} drawing={one} pale line={one.placed ? w.waits(piece(one.id).done === 'peinte') : gentle ? '' : w.price(one.steps)} />
            ))}
          </Grid>
        </>
      )}

      {later.length > 0 && (
        <>
          <Heading>{w.later}</Heading>
          <Grid>{later.map((one) => <One key={one.id} drawing={one} pale line={gentle ? '' : w.after(one.after)} />)}</Grid>
        </>
      )}
    </Page>
  );
}

function Grid({ children }: { children: ReactNode }) {
  return <View style={styles.grid}>{children}</View>;
}

function One({ drawing: { id }, line, pale }: { drawing: Drawing; line: string; pale?: boolean }) {
  return (
    <Press accessibilityLabel={[nameOfPiece(id), line].filter(Boolean).join(', ')} onPress={() => shell.sheet(<DrawingSheet id={id} toCome={pale} />)} style={styles.one}>
      <View style={styles.card}>
        <Image source={pictureHere(id)} fadeDuration={0} accessible={false} alt="" style={[styles.picture, pale && styles.pale]} />
      </View>
      <T as="small" strong centre>{nameOfPiece(id)}</T>
      {line ? <T as="small" soft centre>{line}</T> : null}
    </Press>
  );
}

const styles = StyleSheet.create({
  now: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: ROUND, backgroundColor: C.card, paddingVertical: 6, paddingLeft: 6, paddingRight: 16 },
  small: { width: 96, height: 96 },
  far: { flex: 1, minWidth: 0, gap: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 18 },
  one: { width: '48%' },
  card: { aspectRatio: 1, borderRadius: ROUND, backgroundColor: C.card, marginBottom: 7 },
  picture: { width: '100%', height: '100%' },
  pale: { opacity: 0.4 },
});
