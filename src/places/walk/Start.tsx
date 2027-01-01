import { useRef, useState } from 'react';
import { Linking, Platform, ScrollView, StyleSheet, View } from 'react-native';

import { island } from '../../game/island';
import { useWaiting } from '../../game/useWaiting';
import { useHistory } from '../../health/history';
import { keep, useKeep } from '../../keep';
import { useCalm } from '../../look/calm';
import { Chip, Go, More, Press } from '../../look/Press';
import { Ring } from '../../look/Ring';
import { Badge, Sign } from '../../look/Sign';
import { Switch } from '../../look/Card';
import { T } from '../../look/T';
import { C, ROUND } from '../../look/theme';
import { duration, steps } from '../../numbers';
import { COUNTS, aimsOf, alsoOf, stepsIn, type Aim } from '../../rules/aims';
import { unfinished } from '../../rules/brought';
import { goalOn } from '../../rules/goal';
import { islesOf } from '../../rules/isles';
import { beenAway, dueOn, nextWalk, smallOf, weekBefore } from '../../rules/plan';
import { useRoom } from '../../shell/room';
import { sheetRoom } from '../../shell/Sheet';
import { shell } from '../../shell/state';
import { walker } from '../../walk/here';
import { useWalks, walks } from '../../walk/walks';
import { words } from '../../words';
import { PRICES } from '../../game/useWaiting';

const w = words.walk;
const p = words.plan;

let byCount = false; // a round number was chosen the last time: they are in sight at once

/** Before a walk: where it is to end. One is chosen already, so a second touch is enough to be off. */
export function Start() {
  const { days } = useHistory();
  const { goals, gentle, plan } = useKeep();
  const { draws } = useWalks();
  const { next } = useWaiting();
  const room = useRoom();
  const calm = useCalm();
  const list = useRef<ScrollView>(null);
  const opening = useRef(false); // « Un autre but » was just opened: on a small phone what came is under the button
  const day = days[days.length - 1];
  const goal = goalOn(day.date, goals);
  const toGoal = goal === null ? null : goal - (day.steps ?? 0);
  const missing = next?.missing ?? null;
  // One walk of the plan a day: after it this is a walk like any other.
  const due = plan && dueOn(plan, day.date) ? plan : null;
  const small = due && smallOf(due);
  const [little, setLittle] = useState(false); // « Pas le temps ? » was touched
  const { offers, first } = aimsOf({ missing, toGoal, plan: due && ((little && small) || nextWalk(due)) });
  const [chosen, setAim] = useState<Aim>(first);
  // Steps go on arriving under the open sheet: what is offered comes nearer, and is gone once it is reached.
  const aim = chosen.kind === 'count' ? chosen : offers.find(({ kind }) => kind === chosen.kind) ?? first;
  const [opened, setOpened] = useState<boolean | null>(byCount || null);
  const more = opened ?? offers.length === 1; // nothing but « Librement »: the round numbers are there unasked
  const short = room.height < 700; // all must still fit
  // The phone's own « no »: only its settings can change it.
  const refused = Platform.OS !== 'web' && draws === true && walker.get().place === 'no';

  const choose = (one: Aim) => {
    byCount = one.kind === 'count';
    setAim(one);
  };
  const another = () => {
    opening.current = !more;
    setOpened(!more);
    if (more && aim.kind === 'count') choose(first); // what is put away is not chosen
  };
  const again = () => {
    const before = weekBefore(plan!);
    keep.set({ plan: before });
    setLittle(false);
    choose({ kind: 'plan', steps: null, ...nextWalk(before) });
  };
  const begin = async () => {
    const session = aim.kind === 'plan' ? { minutes: aim.minutes, brisk: aim.brisk, small: aim.small } : null;
    const { state } = island.get(); // all islands: one may go to another on the way
    walks.aim({ steps: aim.steps, piece: aim.kind === 'piece' ? next!.id : null, day: day.date, base: Math.floor(day.steps ?? 0), plan: session, paint: state ? unfinished(islesOf(state).flatMap(({ pieces }) => pieces), PRICES) : undefined });
    shell.walk(true);
    await walker.begin(draws === true);
  };

  /** What a card says under its name: what the one walk brings. */
  const under = (offer: Aim) => {
    if (offer.kind === 'free') return w.freelyWhy;
    const also = alsoOf(offer, { missing, toGoal });
    if (offer.kind === 'plan') {
      if (offer.small) return p.little;
      if (!also.goal && !also.piece) return p.brisk(offer.brisk);
      const enough = (count: number | null) => w.enough(count, also.goal, also.piece ? next!.id : null);
      return offer.brisk ? `${p.brisk(offer.brisk)}, ${enough(null)}` : enough(gentle ? null : stepsIn(offer.minutes));
    }
    if (also.goal || also.piece) return w.with(w.aboutTime(offer.steps), also.piece ? next!.id : null);
    return gentle ? w.aboutTime(offer.steps) : w.about(offer.steps);
  };

  const shown = () => {
    if (opening.current) list.current?.scrollToEnd({ animated: !calm });
    opening.current = false;
  };

  return (
    <View style={{ maxHeight: sheetRoom(room) }}>
      <ScrollView ref={list} onContentSizeChange={shown} nestedScrollEnabled bounces={false} showsVerticalScrollIndicator={false} style={styles.scroll} contentContainerStyle={[styles.inside, short && styles.insideTight]}>
        <T as="h1">{w.title}</T>
        {offers.map((offer) => {
          const on = aim.kind === offer.kind;
          const piece = offer.kind === 'piece';
          const head = offer.kind === 'plan' ? p.walk(offer.minutes) : piece ? w.finish(next!.id) : offer.kind === 'free' ? w.freely : w.goal;
          return (
            <View key={offer.kind} style={[styles.card, on && styles.on]}>
              <Press accessibilityRole="radio" accessibilityState={{ checked: on }} knock={on ? null : 'tick'} onPress={() => choose(offer)} style={[styles.offer, short && styles.tight]}>
                {piece
                  ? <View style={[styles.sign, short && styles.signTight]}><Ring share={1 - offer.steps / PRICES[next!.id]} size={short ? 28 : 34} thick={short ? 4 : 5} /></View>
                  : <Badge of={offer.kind === 'plan' ? 'path' : offer.kind === 'goal' ? 'target' : 'person-simple-walk'} colour="#ffffff" ground={C.green} size={short ? 28 : 36} />}
                <View style={styles.words}>
                  <T as="h3">{head}</T>
                  <T as={short ? 'tiny' : 'small'} soft>{under(offer)}</T>
                </View>
                <View style={[styles.dot, on && styles.dotOn]}>{on && <Sign of="check" size={14} colour="#ffffff" bold />}</View>
              </Press>
              {offer.kind === 'plan' && on && small && (
                <Press onPress={() => setLittle(!little)} style={[styles.little, short && styles.littleTight]}>
                  <T as="small" strong centre colour={C.steps.words}>{little ? p.rather(nextWalk(due!).minutes) : p.noTime(small.minutes)}</T>
                </Press>
              )}
            </View>
          );
        })}
        {plan && aim.kind === 'plan' && beenAway(plan, day.date) && <More onPress={again}>{w.plan.again(plan.week)}</More>}
        {plan && aim.kind === 'plan' && plan.walks === 0 && <T as={short ? 'tiny' : 'small'} soft style={styles.pain}>{p.pain}</T>}
        <View>
          <Press aria-expanded={more} onPress={another} style={styles.another}>
            <T as="small" strong soft>{w.other}</T>
            <View style={more && styles.turned}><Sign of="caret-down" size={13} colour={C.soft} bold /></View>
          </Press>
          {more && (
            <View accessibilityRole="radiogroup" accessibilityLabel={w.other} style={[styles.chips, gentle && styles.chipsTight]}>
              {COUNTS.map((count) => (
                <Chip key={count} on={aim.kind === 'count' && aim.steps === count} onPress={() => choose({ kind: 'count', steps: count })} style={[styles.chip, gentle && styles.minutes]}>{gentle ? duration(count / 100) : steps(count)}</Chip>
              ))}
            </View>
          )}
        </View>
        <View style={styles.way}>
          <View style={styles.words}>
            <T>{w.way}</T>
            <T as="small" soft>{refused ? w.refused : w.wayWhy}</T>
          </View>
          {refused
            ? <More onPress={() => { Linking.openSettings().catch(() => {}); }}>{w.settings}</More>
            : <Switch label={w.way} on={draws === true} onChange={(on) => walks.draw(on)} />}
        </View>
      </ScrollView>
      <Go icon="person-simple-walk" onPress={() => { void begin(); }} style={[styles.go, short && styles.goTight]}>{w.begin}</Go>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0, flexShrink: 1 },
  inside: { gap: 10 },
  insideTight: { gap: 6 },
  card: { borderRadius: ROUND - 2, backgroundColor: C.card, borderWidth: 2, borderColor: C.card },
  on: { backgroundColor: C.steps.pale, borderColor: C.green },
  offer: { minHeight: 64, paddingHorizontal: 16, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12 },
  tight: { minHeight: 52, paddingVertical: 4, paddingHorizontal: 10, gap: 8 },
  little: { minHeight: 44, marginHorizontal: 10, marginBottom: 10, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: '#ffffff' },
  littleTight: { marginHorizontal: 6, marginBottom: 6 },
  signTight: { width: 28 },
  pain: { paddingHorizontal: 4 },
  sign: { width: 36, alignItems: 'center' },
  words: { flex: 1, minWidth: 0 },
  dot: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: C.ghost, alignItems: 'center', justifyContent: 'center' },
  dotOn: { backgroundColor: C.green, borderColor: C.green },
  another: { alignSelf: 'flex-start', minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 4 },
  turned: { transform: [{ rotate: '180deg' }] },
  chips: { flexDirection: 'row', gap: 7, paddingVertical: 2 },
  chip: { flexGrow: 1, paddingHorizontal: 6 },
  chipsTight: { gap: 5 }, // « 10 min » is wider than « 1 000 »
  minutes: { paddingHorizontal: 2 },
  way: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 2, paddingHorizontal: 4 },
  go: { marginTop: 10 },
  goTight: { marginTop: 6 },
});
