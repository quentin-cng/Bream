import { useKeep } from '../../keep';
import { Row } from '../../look/Card';
import { C } from '../../look/theme';
import { shell } from '../../shell/state';
import { words } from '../../words';
import { WeightPage } from './WeightPage';

const w = words.weight;

/** The weight's line in Profil. */
export function WeightRow() {
  const { weight } = useKeep();
  return <Row icon="scales" colour={C.weight.sign} name={w.row} value={weight.on ? w.on : undefined} onPress={() => shell.open(<WeightPage />)} />;
}
