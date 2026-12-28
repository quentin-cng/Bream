import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useHistory } from '../../health/history';
import { keep, useKeep } from '../../keep';
import { Card, Row, Rows } from '../../look/Card';
import { Go, Heading, Press, Quiet, Segments } from '../../look/Press';
import { Sign } from '../../look/Sign';
import { T } from '../../look/T';
import { C } from '../../look/theme';
import { clock, duration } from '../../numbers';
import { phone } from '../../phone';
import { useMay } from '../../phone/reminding';
import { typicalDay } from '../../rules/goal';
import { LAST, atLevel, beenAway, begun, dueOn, levelOf, nextWalk, staying, weekBefore, weekWalks, type Level, type Plan } from '../../rules/plan';
import { Page } from '../../shell/Page';
import { shell } from '../../shell/state';
import { usePhase } from '../../walk/use';
import { words } from '../../words';
import { Reminders } from '../profile/Reminders';
import { Start } from '../walk/Start';

const w = words.plan;
const LEVELS: Level[] = [1, 2, 3];

const set = (plan: Plan | null) => keep.set({ plan });
/** Once it was begun or stopped, the first screen offers it no more. */
const seen = (today: string) => ({ ...keep.get().seen, plan: today });

/** What the plan is, one's level, the eight weeks, and the one thing to do next with it. */
export function PlanPage() {
  const { days, example } = useHistory();
  const { plan, gentle, reminder } = useKeep();
  const may = useMay();
  const phase = usePhase();
  const today = days[days.length - 1].date;
  const typical = typicalDay(days, today);
  const [picked, setPicked] = useState(() => levelOf(typical)); // before it is begun
  const level = plan?.level ?? picked;
  const reminded = reminder.on && may !== 'no';

  return (
    <Page title={w.name} example={example} foot={foot()}>
      {w.what.map((line) => <T key={line} soft style={styles.what}>{line}</T>)}

      {plan?.over && (
        <Card style={styles.note}>
          <View style={styles.head}>
            <Sign of="check-circle" size={24} colour={C.green} />
            <T as="h3" style={styles.fits}>{w.finished}</T>
          </View>
          <T soft>{w.all(plan.walks, duration(plan.seconds / 60))}</T>
        </Card>
      )}
      {plan && beenAway(plan, today) && (
        <Card style={styles.note}>
          <T soft>{w.long_ago}</T>
          <Quiet icon="arrows-clockwise" onPress={() => set(weekBefore(plan))} style={styles.again}>{w.again(plan.week)}</Quiet>
        </Card>
      )}

      {/* After the eight weeks the buttons below are the choice. */}
      {!plan?.over && (
        <>
          <Heading>{w.level}</Heading>
          <Segments
            label={w.level}
            of={LEVELS.map((one) => ({ key: String(one), name: w.levels(one) }))}
            value={String(level)}
            onChange={(key) => (plan ? set(atLevel(plan, Number(key) as Level)) : setPicked(Number(key) as Level))}
          />
          <T as="small" soft style={styles.who}>{w.who[level]}{typical !== null && level === levelOf(typical) ? ` ${gentle ? w.suggestedGentle : w.suggested}` : ''}</T>
        </>
      )}

      {plan && !plan.over && phone.can.remind && (
        <Rows style={styles.remind}>
          <Row
            first icon="bell" colour={C.gold.sign} name={reminded ? words.reminders.name : w.remind} value={reminded ? clock(reminder.hour, reminder.minute) : undefined}
            onPress={() => shell.open(<Reminders />)}
          />
        </Rows>
      )}

      <Heading>{w.weeks}</Heading>
      <Weeks level={level} plan={plan} />
      <T as="small" soft style={styles.under}>{w.fast}</T>
      <T as="small" soft style={styles.under}>{w.pain}</T>

      {plan && <Press style={styles.stop} onPress={() => shell.sheet(<Stop today={today} />)}><T colour={C.danger}>{w.stop}</T></Press>}
    </Page>
  );

  function foot() {
    if (!plan) return <Go onPress={() => keep.set({ plan: begun(level, today), seen: seen(today) })}>{w.begin}</Go>;
    if (plan.over) {
      const up = plan.level < 3;
      return (
        <>
          {up && <Go onPress={() => set(atLevel(plan, (plan.level + 1) as Level))}>{w.up(plan.level + 1)}</Go>}
          {up
            ? <Quiet onPress={() => set(staying(plan))}>{w.stay}</Quiet>
            : <Go onPress={() => set(staying(plan))}>{w.stay}</Go>}
        </>
      );
    }
    if (phase !== 'none') return <Go icon="person-simple-walk" onPress={() => shell.walk(true)}>{w.back}</Go>;
    if (!dueOn(plan, today)) return <T soft centre>{w.waits}</T>;
    return <Go icon="person-simple-walk" onPress={() => shell.sheet(<Start />)}>{w.walk(nextWalk(plan).minutes)}</Go>;
  }
}

/** The eight weeks: what each asks, what is behind, where one is. */
function Weeks({ level, plan }: { level: Level; plan: Plan | null }) {
  return (
    <Rows style={styles.weeks}>
      <View style={styles.row} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={[styles.name, styles.rapid]}>
          <Sign of="sneaker-move" size={14} colour={C.time.sign} />
          <T as="tiny" colour={C.time.words} maxFontSizeMultiplier={1.3}>{w.rapid}</T>
        </View>
        <T as="tiny" soft style={styles.col}>{w.two}</T>
        <T as="tiny" soft style={styles.col}>{w.long}</T>
      </View>
      {Array.from({ length: LAST + 1 }, (_, week) => {
        const state = plan && (plan.over || week < plan.week) ? 'past' : plan && week === plan.week ? 'now' : 'next';
        const [short, long] = weekWalks(level, week);
        return (
          <View key={week} accessible accessibilityLabel={w.says(week + 1, state === 'now' ? w.states.now(plan!.done.length, plan!.done.some((one) => one.small)) : w.states[state], short.minutes, short.brisk, long.minutes, long.brisk)} style={[styles.row, styles.line]}>
            <View style={styles.name}>
              <View style={styles.title}>
                <T strong={state === 'now'} numberOfLines={1} maxFontSizeMultiplier={1.3}>{w.week(week + 1)}</T>
                {state === 'past' && <Sign of="check-circle" size={17} colour={C.green} />}
              </View>
              {state === 'now' && (
                <View style={styles.dots}>
                  {[0, 1, 2].map((i) => <View key={i} style={[styles.dot, i < plan!.done.length && styles.full, plan!.done[i]?.small && styles.little]} />)}
                </View>
              )}
            </View>
            {[short, long].map(({ minutes, brisk }, i) => (
              <View key={i} style={styles.col}>
                <T strong={state === 'now'} maxFontSizeMultiplier={1.3}>{w.minutes(minutes)}</T>
                {brisk > 0 && (
                  <View style={styles.rapid}>
                    <Sign of="sneaker-move" size={14} colour={C.time.sign} />
                    <T as="tiny" colour={C.time.words} maxFontSizeMultiplier={1.3}>{w.minutes(brisk)}</T>
                  </View>
                )}
              </View>
            ))}
          </View>
        );
      })}
    </Rows>
  );
}

function Stop({ today }: { today: string }) {
  const stop = () => {
    keep.set({ plan: null, seen: seen(today) });
    shell.sheet(null);
  };
  return (
    <>
      <T as="h2" centre>{w.stopAsk}</T>
      <T soft centre style={styles.why}>{w.stopWhy}</T>
      <Quiet onPress={() => shell.sheet(null)}>{w.keep}</Quiet>
      <Quiet gone onPress={stop}>{w.stop}</Quiet>
    </>
  );
}

const styles = StyleSheet.create({
  what: { marginBottom: 8 },
  note: { marginTop: 10, gap: 6 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  fits: { flexShrink: 1 },
  again: { marginTop: 4, backgroundColor: '#ffffff' },
  who: { marginTop: 8, paddingHorizontal: 4 },
  remind: { marginTop: 20 },
  rapid: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  weeks: { paddingVertical: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 },
  line: { borderTopWidth: 1, borderColor: C.line, minHeight: 50 },
  name: { flex: 1.5, minWidth: 0 },
  title: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dots: { flexDirection: 'row', gap: 4, marginTop: 3 },
  dot: { width: 8, height: 8, borderRadius: 4, borderWidth: 1.5, borderColor: C.green },
  full: { backgroundColor: C.green },
  little: { width: 5, height: 5, margin: 1.5 }, // a short walk: it takes the room of the others
  col: { flex: 1, minWidth: 0 },
  under: { marginTop: 12, paddingHorizontal: 4 },
  stop: { alignSelf: 'center', minHeight: 48, justifyContent: 'center', paddingHorizontal: 16, marginTop: 20 },
  why: { marginBottom: 8 },
});
