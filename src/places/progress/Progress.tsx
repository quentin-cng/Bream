import { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { useHistory } from '../../health/history';
import { keep, useKeep } from '../../keep';
import { Press } from '../../look/Press';
import { Sign } from '../../look/Sign';
import { T } from '../../look/T';
import { C, FONT } from '../../look/theme';
import { Place } from '../../shell/Page';
import { useRoom } from '../../shell/room';
import { words } from '../../words';
import { WeightPanel } from '../weight/WeightPanel';
import { KINDS, Numbers, type Counted } from './Numbers';
import { Records } from './Records';
import { shown, useShown, type Shown } from './shown';
import { StampsCard, useStamps } from './Stamps';
import { LastWalks } from './Walks';

const w = words.progress;

/** How it goes: numbers over time, what was achieved, the walks. */
export function Progress({ open }: { open: boolean }) {
  const { days, example, whole } = useHistory();
  const { gentle } = useKeep();
  const asked = useShown();
  const { news } = useStamps();
  useEffect(() => { if (open && news) keep.set({ stamps: news }); }, [open, news]);

  // A kind is offered once any day has something of it.
  const kinds = useMemo(() => (Object.keys(KINDS) as Counted[]).filter((key) => days.some((day) => day[KINDS[key].of] !== null)), [days]);
  const kind = asked === 'weight' ? asked : kinds.includes(asked) ? asked : kinds[0];

  return (
    <Place title={words.bar.progress} example={example} open={open}>
      <Kinds of={[...kinds, 'weight']} value={kind} />
      {kind === 'weight' ? <WeightPanel /> : (
        <>
          {kind ? <Numbers kind={kind} /> : <T soft style={styles.none}>{w.none}</T>}
          {kind && !gentle && whole && <Records />}
          {whole && <StampsCard />}
          <LastWalks />
        </>
      )}
    </Place>
  );
}

/** What can be looked at, all of it in sight: a sign and its word, in the colour that it has everywhere. */
function Kinds({ of, value }: { of: Shown[]; value: Shown | undefined }) {
  const { width } = useRoom();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={w.kind} style={[styles.kinds, width < 360 && styles.close]}>
      {of.map((key) => {
        const on = key === value;
        const { icon, tone } = key === 'weight' ? { icon: 'scales' as const, tone: C.weight } : KINDS[key];
        return (
          <Press key={key} accessibilityRole="radio" accessibilityState={{ checked: on }} knock={on ? null : 'tick'} onPress={() => shown.set(key)} style={[styles.kind, on && { backgroundColor: tone.pale, borderColor: tone.sign }]}>
            <Sign of={icon} size={24} colour={tone.sign} />
            <T as="tiny" numberOfLines={1} maxFontSizeMultiplier={width < 390 ? 1 : 1.15} colour={on ? tone.words : C.soft} style={[styles.word, width < 360 && styles.small]}>{w.kinds[key]}</T>
          </Press>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  kinds: { flexDirection: 'row', gap: 6 },
  close: { gap: 4, marginHorizontal: -8 },
  kind: { flex: 1, minWidth: 0, maxWidth: 110, minHeight: 64, borderRadius: 18, borderWidth: 2, borderColor: C.card, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center', gap: 3 },
  word: { fontFamily: FONT.strong },
  small: { fontSize: 12, lineHeight: 15 },
  none: { marginTop: 24 },
});
