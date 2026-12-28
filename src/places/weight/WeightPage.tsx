import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useHistory } from '../../health/history';
import { keep, useKeep } from '../../keep';
import { Row, Rows, Switch } from '../../look/Card';
import { Go, Quiet } from '../../look/Press';
import { T } from '../../look/T';
import { dayOf } from '../../rules/day';
import { adult, aimsUnder, leastAim } from '../../rules/weight';
import { Page } from '../../shell/Page';
import { shell } from '../../shell/state';
import { words } from '../../words';
import { AimSheet, dropAim } from './AimSheet';
import { Field } from './inputs';
import { Start } from './Start';
import { useWeighings } from './weighings';

const w = words.weight;

/** The weight's page from Profil. */
export function WeightPage() {
  const { example } = useHistory();
  const { weight } = useKeep();
  return (
    <Page title={w.row} example={example}>
      {weight.on ? <Settings /> : (
        <View style={styles.off}>
          <T soft>{w.invite.curve} {w.invite.stays}</T>
          <Go onPress={() => shell.open(<Start />)}>{w.invite.follow}</Go>
        </View>
      )}
    </Page>
  );
}

function Settings() {
  const { weight, body, gentle } = useKeep();
  const { points } = useWeighings();
  const trend = points[points.length - 1]?.kg;
  const hidden = weight.hidden || gentle;
  const aim = body.cm !== null && weight.aim !== null && weight.aim >= leastAim(body.cm) ? weight.aim : null;
  const room = trend !== undefined && body.cm !== null && aimsUnder(trend, body.cm) !== null;
  return (
    <>
      <Rows>
        <Row first name={w.page.hide} about={gentle ? w.page.gentle : w.page.hideWhy}>
          <Switch label={w.page.hide} on={hidden} disabled={gentle} onChange={(on) => keep.set({ weight: { ...keep.get().weight, hidden: on } })} />
        </Row>
        <Row name={w.page.cm} value={body.cm === null ? undefined : w.centimetres(body.cm)} onPress={() => shell.sheet(<BodySheet of="cm" />)} />
        <Row name={w.page.born} value={body.born === null ? undefined : String(body.born)} onPress={() => shell.sheet(<BodySheet of="born" />)} />
        {!hidden && trend !== undefined && (room || aim !== null) && (
          <Row name={w.page.aim} value={aim === null ? w.page.noAim : w.aimed(aim)} onPress={() => shell.sheet(<AimSheet />)} />
        )}
      </Rows>
      <Quiet gone onPress={() => shell.sheet(<Stop />)} style={styles.stop}>{w.page.stop}</Quiet>
    </>
  );
}

const stopFollowing = () => keep.set({ weight: { ...keep.get().weight, on: false, aim: null } });

function Stop() {
  const { health } = useWeighings();
  return (
    <>
      <T as="h2" centre>{w.page.stopAsk}</T>
      <T soft centre style={styles.why}>{health ? w.page.staysInHealth : w.page.staysHere}</T>
      <Quiet onPress={() => shell.sheet(null)}>{w.page.carryOn}</Quiet>
      <Quiet gone onPress={() => { stopFollowing(); shell.sheet(null); }}>{w.page.stopYes}</Quiet>
    </>
  );
}

/** Height or year of birth, set right. A year that is no adult's ends the following. */
function BodySheet({ of }: { of: 'cm' | 'born' }) {
  const { body } = useKeep();
  const [text, setText] = useState(String(body[of] ?? ''));
  const [young, setYoung] = useState(false);
  const today = dayOf(new Date());
  const n = Number(text);
  const fits = of === 'cm' ? n >= 100 && n <= 250 : n >= 1900 && n <= Number(today.slice(0, 4));
  const save = () => {
    keep.set({ body: { ...keep.get().body, [of]: n } });
    if (of === 'born' && adult(n, today) === false) {
      stopFollowing();
      setYoung(true);
      return;
    }
    if (of === 'cm' && (keep.get().weight.aim ?? Infinity) < leastAim(n)) dropAim();
    shell.sheet(null);
  };
  if (young) {
    return (
      <>
        <T as="h2" centre>{w.start.off}</T>
        <T soft centre style={styles.why}>{w.start.young}</T>
        <Quiet onPress={() => shell.sheet(null)}>{w.start.ok}</Quiet>
      </>
    );
  }
  return (
    <>
      <Field label={of === 'cm' ? w.start.cm : w.start.born} value={text} onChange={setText} digits={of === 'cm' ? 3 : 4} />
      <Go disabled={!fits} onPress={save}>{w.page.save}</Go>
    </>
  );
}

const styles = StyleSheet.create({
  off: { gap: 18 },
  stop: { marginTop: 24, backgroundColor: 'transparent' },
  why: { marginBottom: 8 },
});
