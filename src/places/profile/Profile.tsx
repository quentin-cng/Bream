import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, TextInput, View } from 'react-native';

import { exportFiles } from '../../export';
import { island, useIsland } from '../../game/island';
import { speak } from '../../game/speak';
import { history, useHistory } from '../../health/history';
import { installHealth, openHealth } from '../../health/open';
import { useInstall } from '../../health/useInstall';
import { keep, useKeep } from '../../keep';
import { Row, Rows, Switch } from '../../look/Card';
import { Heading, Press, Quiet, Round } from '../../look/Press';
import { Sign, type IconName } from '../../look/Sign';
import { T } from '../../look/T';
import { C, FONT, ROUND } from '../../look/theme';
import { clock, inFull, monthName, plural, short } from '../../numbers';
import { phone } from '../../phone';
import { useMay } from '../../phone/reminding';
import { firstOf } from '../../rules/count';
import { goalOn } from '../../rules/goal';
import { streakOf } from '../../rules/streak';
import { Place } from '../../shell/Page';
import { shell } from '../../shell/state';
import { walker } from '../../walk/here';
import { source } from '../../walk/source';
import { useWalks, walks } from '../../walk/walks';
import { words } from '../../words';
import { Example } from '../Example';
import { Drawings } from '../drawings/Drawings';
import { Finds } from '../finds/Finds';
import { GoalSheet } from '../goal/Goal';
import { PlanRow } from '../plan/PlanRow';
import { WeightRow } from '../weight/WeightRow';
import { Help, Privacy, Why } from './Pages';
import { Reminders } from './Reminders';

const w = words.profile;
const TRYOUT = true; // « Pour essayer » is there as long as the app is being tried out

/** What is one's own to decide, and what the app may read. */
export function Profile({ open }: { open: boolean }) {
  const { days, status, example, at, whole } = useHistory();
  const save = useKeep();
  const { state } = useIsland();
  const { walks: walked } = useWalks();
  const may = useMay();
  const install = useInstall(status);
  const field = useRef<TextInput>(null);
  // A long name is written smaller, so that it stands whole beside the photo.
  const [wide, setWide] = useState(0);
  const size = wide && save.name ? Math.max(16, Math.min(26, Math.floor(wide / (save.name.length * 0.53)))) : 26;
  const today = days[days.length - 1].date;
  const goal = goalOn(today, save.goals);
  const known = days.some((day) => day.steps !== null);
  const trying = { finger: state?.finger ?? false, big: state?.big ?? false, isles: state?.everywhere ?? false };
  // A phone linked when Bream read less was never asked for the rest.
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    if (status !== 'asked') { setMissing(false); return undefined; }
    let here = true;
    source.missing().then((more) => { if (here) setMissing(more); }, () => {});
    return () => { here = false; };
  }, [status, at, open]);
  const asks = status === 'new' || missing;

  const [sending, setSending] = useState(false);
  const send = async () => {
    setSending(true);
    try {
      await history.refresh(); // just linked, the years before are still on their way
      await phone.share(await exportFiles(history.get(), source, keep.get(), walks.get().walks, Date.now()));
    } catch (error) {
      console.warn('Bream could not export', error);
    }
    setSending(false);
  };

  // A card only where there is something to count.
  const row = known && whole ? streakOf({ today, days, goals: save.goals, rest: save.rest }) : 0;
  const total = save.gentle ? 0 : days.reduce((sum, day) => sum + (day.steps ?? 0), 0);
  const first = firstOf(days, today, 'steps') ?? today;
  const [all, unit] = inFull(total);
  const counts = ([
    ['fire', C.flame, row, String(row), '', w.series(row)],
    ['footprints', C.green, total, all, unit, w.total(unit, monthName(first), first.slice(0, 4))],
    ['person-simple-walk', C.time.sign, walked.length, short(walked.length), '', w.walks(walked.length)],
  ] as [IconName, string, number, string, string, string][]).filter(([, , n]) => n > 0);

  return (
    <Place open={open}>
      <View style={styles.who}>
        <View aria-hidden style={styles.photo}>{save.name.trim() ? <T as="h1" colour={C.steps.words}>{[...save.name.trim()][0].toUpperCase()}</T> : <Sign of="user" size={34} colour={C.green} />}</View>
        <View style={styles.name} onLayout={(e) => setWide(e.nativeEvent.layout.width)}>
          <TextInput
            ref={field}
            value={save.name}
            onChangeText={(name) => keep.set({ name: name.slice(0, 24) })}
            placeholder={w.name}
            placeholderTextColor={C.faint}
            accessibilityLabel={w.name}
            autoCorrect={false}
            autoComplete="given-name"
            textContentType="givenName"
            returnKeyType="done"
            maxFontSizeMultiplier={1.3}
            style={[styles.input, { fontSize: size }]}
          />
          <T as="small" soft>{w.since(monthName(save.first), save.first.slice(0, 4))}</T>
          {example && <View style={styles.example}><Example /></View>}
        </View>
        <Press accessibilityLabel={w.rename} onPress={() => field.current?.focus()} style={styles.pencil}>
          <Sign of="pencil-simple" size={22} colour={C.soft} />
        </Press>
      </View>

      {counts.length > 0 && (
        <View style={styles.counts}>
          {counts.map(([icon, colour, , number, unit, name]) => (
            <View key={icon} style={[styles.card, icon === 'footprints' && styles.wide]} accessible accessibilityLabel={[number, unit, name].filter(Boolean).join(' ')}>
              <Sign of={icon} size={24} colour={colour} />
              <T as="h2" centre>{number}{unit ? <T as="small" strong>{`\u00a0${unit}`}</T> : null}</T>
              <T as="small" soft centre>{name}</T>
            </View>
          ))}
        </View>
      )}

      <Drawings />
      <Finds />

      <Heading>{w.walk}</Heading>
      <Rows>
        <Row first icon="target" colour={C.green} name={w.goal} value={goal === null ? w.noGoal : save.gentle ? undefined : w.aDay(goal)} onPress={() => shell.sheet(<GoalSheet today={today} />)} />
        <PlanRow />
        {phone.can.remind && (
          <Row icon="bell" colour={C.gold.sign} name={w.reminders} value={save.reminder.on && may !== 'no' ? clock(save.reminder.hour, save.reminder.minute) : undefined} onPress={() => shell.open(<Reminders />)} />
        )}
        <WeightRow />
        <Row icon="moon" colour={C.time.sign} name={w.rest} about={w.restWhy}>
          <View style={styles.count} accessible accessibilityRole="adjustable" accessibilityLabel={w.rest} accessibilityValue={{ text: `${save.rest} ${plural(save.rest, 'jour', 'jours')}` }}
            accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
            onAccessibilityAction={({ nativeEvent: { actionName } }) => keep.set({ rest: Math.max(0, Math.min(5, save.rest + (actionName === 'increment' ? 1 : -1))) })}
          >
            <Round icon="minus" label={w.less} size={34} disabled={save.rest <= 0} onPress={() => keep.set({ rest: save.rest - 1 })} />
            <T as="h3" centre style={styles.number}>{save.rest}</T>
            <Round icon="plus" label={w.more} size={34} disabled={save.rest >= 5} onPress={() => keep.set({ rest: save.rest + 1 })} />
          </View>
        </Row>
        <Row icon="leaf" colour={C.leaf} name={w.gentle} about={w.gentleWhy}>
          <Switch label={w.gentle} on={save.gentle} onChange={(gentle) => keep.set({ gentle })} />
        </Row>
      </Rows>

      <Heading>{w.sounds}</Heading>
      <Rows>
        <Row first icon="paint-brush" colour={C.gold.sign} name={w.small} about={w.smallWhy}>
          <Switch label={w.small} on={save.sounds.on} onChange={(on) => keep.set({ sounds: { ...save.sounds, on } })} />
        </Row>
        <Row icon="sun" colour={C.leaf} name={w.air} about={w.airWhy}>
          <Switch label={w.air} on={save.sounds.air} onChange={(air) => keep.set({ sounds: { ...save.sounds, air } })} />
        </Row>
        <Row icon="footprints" colour={C.green} name={w.boots} about={w.bootsWhy}>
          <Switch label={w.boots} on={save.sounds.steps} onChange={(steps) => keep.set({ sounds: { ...save.sounds, steps } })} />
        </Row>
      </Rows>

      <Heading>{w.settings}</Heading>
      <Rows>
        <Row
          first icon="heart" colour={C.heart} name={install ? words.home.install.head : words.health}
          about={install ? words.home.install.text : status === 'none' ? w.noHealth : missing ? w.missing : w.reads}
          value={install ? words.home.install.action : status === 'new' ? w.link : missing ? w.allow : status === 'asked' && known ? w.linked : status === 'asked' && Platform.OS !== 'web' ? w.open : undefined}
          onPress={install ? installHealth : asks ? () => speak({ type: 'link' }) : status === 'asked' && Platform.OS !== 'web' ? openHealth : undefined}
        />
        {phone.can.share && (
          <Row icon="export" colour={C.time.sign} name={words.export.name} value={sending ? w.busy : undefined} onPress={() => { if (!sending) void send(); }} />
        )}
        <Row icon="question" colour={C.distance.sign} name={w.help} onPress={() => shell.open(<Help />)} />
        <Row icon="heart" colour={C.green} name={w.why} onPress={() => shell.open(<Why />)} />
        <Row icon="lock-simple" colour={C.weight.sign} name={w.privacy} onPress={() => shell.open(<Privacy />)} />
      </Rows>

      {TRYOUT && (
        <>
          <Heading>{w.tryout}</Heading>
          <Rows>
            <Row first name={w.finger} about={w.fingerWhy}><Switch label={w.finger} on={trying.finger} onChange={(on) => speak({ type: 'try', what: 'finger', on })} /></Row>
            <Row name={w.big}><Switch label={w.big} on={trying.big} onChange={(on) => speak({ type: 'try', what: 'big', on })} /></Row>
            <Row name={w.isles} about={w.islesWhy}><Switch label={w.isles} on={trying.isles} onChange={(on) => speak({ type: 'try', what: 'isles', on })} /></Row>
            <Row name={w.again} onPress={() => { keep.set({ hello: null }); shell.go('home'); }} />
          </Rows>
        </>
      )}

      <Press style={styles.erase} onPress={() => shell.sheet(<Erase />)}><T colour={C.danger}>{w.erase}</T></Press>
      <T as="small" soft centre>{w.version}</T>
    </Place>
  );
}

function Erase() {
  const erase = async () => {
    speak({ type: 'renew' });
    island.forget();
    keep.erase();
    walks.erase();
    history.erase();
    shell.go('home');
    await walker.drop();
  };
  return (
    <>
      <T as="h2" centre>{w.eraseAsk}</T>
      <T soft centre style={styles.what}>{w.eraseWhat}</T>
      <Quiet onPress={() => shell.sheet(null)}>{w.keep}</Quiet>
      <Quiet gone onPress={() => { void erase(); }}>{w.erase}</Quiet>
    </>
  );
}

const styles = StyleSheet.create({
  who: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  photo: { width: 68, height: 68, borderRadius: 34, backgroundColor: C.steps.pale, alignItems: 'center', justifyContent: 'center' },
  name: { flex: 1, minWidth: 0 },
  input: { fontFamily: FONT.bold, color: C.ink, paddingVertical: 2, paddingHorizontal: 0, width: '100%' },
  example: { alignSelf: 'flex-start', marginTop: 4 },
  pencil: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginLeft: -8, marginRight: -10 },
  counts: { flexDirection: 'row', gap: 10, marginTop: 20 },
  card: { flex: 1, minWidth: 0, alignItems: 'center', gap: 2, paddingVertical: 16, paddingHorizontal: 4, borderRadius: ROUND, backgroundColor: C.card },
  wide: { flex: 1.4 }, // « 2,3 millions » needs more than the two beside it
  count: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  number: { minWidth: 20 },
  erase: { alignSelf: 'center', minHeight: 48, justifyContent: 'center', paddingHorizontal: 16, marginTop: 20 },
  what: { marginBottom: 8 },
});
