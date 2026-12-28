import { StyleSheet, View } from 'react-native';

import { keep, useKeep } from '../../keep';
import { Press, Round } from '../../look/Press';
import { Badge, Sign } from '../../look/Sign';
import { T } from '../../look/T';
import { C, ROUND } from '../../look/theme';
import { dayOf } from '../../rules/day';
import { shell } from '../../shell/state';
import { walker } from '../../walk/here';
import { words } from '../../words';
import { PlanPage } from './PlanPage';

const w = words.plan;

const open = () => shell.open(<PlanPage />);

/** The plan offered on the first screen, or that its eight weeks are walked. Its walk of the day is said by the green button. */
export function PlanCard({ offered }: { offered: boolean }) {
  const { plan } = useKeep();
  if (!walker.can) return null;
  if (plan) return plan.over ? <Over /> : null;
  if (!offered) return null;
  return (
    <View style={styles.card}>
      <Press accessibilityLabel={`${w.offer}. ${w.offerWhy}`} onPress={open} style={styles.lead}>
        <Badge of="path" colour={C.green} ground={C.steps.pale} size={44} />
        <View style={styles.words}>
          <T as="h3">{w.offer}</T>
          <T as="small" soft>{w.offerWhy}</T>
        </View>
      </Press>
      <Round icon="x" label={w.away} size={32} onPress={() => keep.set({ seen: { ...keep.get().seen, plan: dayOf(new Date()) } })} />
    </View>
  );
}

function Over() {
  return (
    <Press accessibilityLabel={`${w.over}, ${w.overNext}`} onPress={open} style={styles.card}>
      <Badge of="check-circle" colour={C.green} ground={C.steps.pale} size={44} />
      <View style={styles.words}>
        <T as="h3">{w.over}</T>
        <T as="small" soft>{w.overNext}</T>
      </View>
      <Sign of="caret-right" size={14} colour={C.ghost} bold />
    </Press>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: 14, minHeight: 76, borderRadius: ROUND, backgroundColor: C.card, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
  lead: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  words: { flex: 1, minWidth: 0 },
});
