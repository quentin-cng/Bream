import { useState } from 'react';
import { Image, Linking, StyleSheet, View } from 'react-native';

import { keep, useKeep } from '../../keep';
import { Card, Row, Rows, Switch } from '../../look/Card';
import { Heading, Quiet, Round } from '../../look/Press';
import { T } from '../../look/T';
import { C, LIFT, ROUND } from '../../look/theme';
import { clock } from '../../numbers';
import { reminding, useMay } from '../../phone/reminding';
import { halfHour, planReminders } from '../../rules/reminders';
import { Page } from '../../shell/Page';
import { words } from '../../words';

const w = words.reminders;

/** One message a day: whether, when, what it looks like, and the way out when the phone says no. */
export function Reminders() {
  const { reminder } = useKeep();
  const may = useMay();
  const [asking, setAsking] = useState(false);
  const on = reminder.on && may !== 'no';
  const { hour, minute } = reminder;

  const turn = async (to: boolean) => {
    setAsking(true);
    try { await reminding.turn(to); } catch (error) { console.warn('Bream could not ask to send reminders', error); }
    setAsking(false);
  };
  const move = (way: -1 | 1) => keep.set({ reminder: { ...reminder, ...halfHour(hour, minute, way) } });
  // The very message that would come next.
  const next = planReminders({ now: Date.now(), on: true, hour, minute, reachedToday: false, gentle: false })[0];

  return (
    <Page title={words.profile.reminders}>
      <Rows>
        <Row first name={w.name} about={on ? w.on : w.off}>
          <Switch label={w.name} on={on} disabled={asking} onChange={(to) => { void turn(to); }} />
        </Row>
      </Rows>

      {may === 'no' && (
        <Card style={styles.refused}>
          <T as="h3">{w.refused}</T>
          <T soft>{w.allow}</T>
          <Quiet icon="gear-six" onPress={() => { Linking.openSettings().catch(() => {}); }} style={styles.settings}>{w.settings}</Quiet>
        </Card>
      )}

      {on && (
        <>
          <Heading>{w.when}</Heading>
          <Card style={styles.picker}>
            <View
              style={styles.time} accessible accessibilityRole="adjustable" accessibilityLabel={w.at} accessibilityValue={{ text: clock(hour, minute) }}
              accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
              onAccessibilityAction={({ nativeEvent: { actionName } }) => move(actionName === 'increment' ? 1 : -1)}
            >
              <Round icon="minus" label={w.earlier} size={52} floats onPress={() => move(-1)} />
              <T as="count" centre numberOfLines={1} style={styles.clock}>{clock(hour, minute)}</T>
              <Round icon="plus" label={w.later} size={52} floats onPress={() => move(1)} />
            </View>
          </Card>

          <Heading>{w.looks}</Heading>
          <View style={styles.message} accessible>
            <Image source={require('../../../assets/ui/icon-island.png')} fadeDuration={0} accessible={false} alt="" resizeMode="contain" style={styles.icon} />
            <View style={styles.fits}>
              <View style={styles.from}><T as="tiny" soft>{w.now}</T><T as="tiny" soft>{clock(hour, minute)}</T></View>
              <T as="small" strong>{next.title}</T>
              <T as="small">{next.text}</T>
            </View>
          </View>
          <T as="small" soft style={styles.week}>{w.week}</T>
        </>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  refused: { gap: 8, marginTop: 14 },
  settings: { backgroundColor: '#ffffff', marginTop: 4 },
  picker: { paddingVertical: 18 },
  time: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  clock: { flex: 1 },
  message: { flexDirection: 'row', gap: 12, padding: 14, borderRadius: ROUND, backgroundColor: C.page, boxShadow: LIFT },
  icon: { width: 40, height: 40 },
  fits: { flex: 1, minWidth: 0 },
  from: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  week: { marginTop: 14 },
});
