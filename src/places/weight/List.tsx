import { useState } from 'react';
import { Platform, StyleSheet } from 'react-native';

import { useHistory } from '../../health/history';
import { openHealth } from '../../health/open';
import type { Weight } from '../../health/source';
import { Row, Rows } from '../../look/Card';
import { Quiet } from '../../look/Press';
import { T } from '../../look/T';
import { dayName } from '../../numbers';
import { dayOf } from '../../rules/day';
import { Page } from '../../shell/Page';
import { shell } from '../../shell/state';
import { words } from '../../words';
import { removeWeighing, useHidden, useWeighings } from './weighings';

const w = words.weight;

const nameOf = (at: number) => {
  const name = dayName(dayOf(new Date(at)), dayOf(new Date()));
  return name[0].toUpperCase() + name.slice(1);
};

/** Weighings, the newest first. A touch on one takes it away, after asking. */
export function Weighings({ list, more }: { list: Weight[]; more?: () => void }) {
  const hidden = useHidden();
  return (
    <Rows style={styles.rows}>
      {[...list].reverse().map((one, i) => (
        <Row key={`${one.at} ${i}`} first={i === 0} name={nameOf(one.at)} value={hidden ? undefined : w.kg(one.kg)} onPress={() => shell.sheet(<Remove one={one} />)} />
      ))}
      {more && <Row name={w.panel.all} onPress={more} />}
    </Rows>
  );
}

export function AllWeighings() {
  const { example } = useHistory();
  const { list } = useWeighings();
  return (
    <Page title={w.panel.list} example={example}>
      {list && list.length > 0 && <Weighings list={list} />}
    </Page>
  );
}

function Remove({ one }: { one: Weight }) {
  const hidden = useHidden();
  const [others, setOthers] = useState(false); // another app wrote it
  const which = [nameOf(one.at), !hidden && w.kg(one.kg)].filter(Boolean).join(' · ');
  const take = async () => {
    if (await removeWeighing(one.at)) shell.sheet(null);
    else setOthers(true);
  };
  if (others) {
    return (
      <>
        <T as="h2" centre>{which}</T>
        <T soft centre style={styles.why}>{w.remove.other}</T>
        {Platform.OS !== 'web' && <Quiet onPress={openHealth}>{w.remove.open}</Quiet>}
        <Quiet onPress={() => shell.sheet(null)}>{w.remove.ok}</Quiet>
      </>
    );
  }
  return (
    <>
      <T as="h2" centre>{w.remove.ask}</T>
      <T soft centre style={styles.why}>{which}</T>
      <Quiet onPress={() => shell.sheet(null)}>{w.remove.keep}</Quiet>
      <Quiet gone onPress={() => { void take(); }}>{w.remove.yes}</Quiet>
    </>
  );
}

const styles = StyleSheet.create({
  rows: { marginTop: 10 },
  why: { marginBottom: 8 },
});
