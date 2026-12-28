import { useKeep } from '../../keep';
import { Row } from '../../look/Card';
import { C } from '../../look/theme';
import { shell } from '../../shell/state';
import { walker } from '../../walk/here';
import { words } from '../../words';
import { PlanPage } from './PlanPage';

const w = words.plan;

/** The plan's line in Profil. */
export function PlanRow() {
  const { plan } = useKeep();
  if (!walker.can) return null;
  return <Row icon="path" colour={C.green} name={w.name} value={plan ? (plan.over ? w.rowOver : w.row(plan.week + 1)) : undefined} onPress={() => shell.open(<PlanPage />)} />;
}
