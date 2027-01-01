import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Image, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useIsland } from '../../game/island';
import { painted, usePainted } from '../../game/painted';
import { PRICES, useWaiting } from '../../game/useWaiting';
import { useHistory } from '../../health/history';
import { keep, useKeep } from '../../keep';
import { Chip, Go, Press, Quiet, Round } from '../../look/Press';
import { Gain, Track } from '../../look/Ring';
import { Sign, type IconName } from '../../look/Sign';
import { T } from '../../look/T';
import { C, HIGH } from '../../look/theme';
import { distance, duration, steps } from '../../numbers';
import { ENOUGH, briskWeek } from '../../rules/brisk';
import { brought, unfinished, type Brought } from '../../rules/brought';
import { dayOf } from '../../rules/day';
import { goalOn } from '../../rules/goal';
import { NEAR, againstPlan, news } from '../../rules/news';
import { LAST, offerOf, timeWalked, withWalk, type Felt, type Next, type Plan, type Session } from '../../rules/plan';
import { kept as islandKeeps, type Room } from '../../shell/room';
import { shell } from '../../shell/state';
import { line, spotsOf } from '../../walk/draw';
import { pace } from '../../walk/facts';
import { walker } from '../../walk/here';
import type { Walk } from '../../walk/walker';
import { useWalks, walks } from '../../walk/walks';
import { words } from '../../words';
import { nameOf } from '../album/folk';
import { pictureHere } from '../drawings/here';
import { Example } from '../Example';
import { Send } from '../friends/Send';
import { PlanPage } from '../plan/PlanPage';
import { WalkPage } from '../progress/Walks';

const w = words.walk.done;
const COME = 800; // so long the island glides to the drawing, then its colour climbs
const CLIMB = 2400; // and the bar with it (REPLAY in game.js)

/**
 * A walk that is over: the best of what it brought, the drawing it painted, what it was in numbers. It is kept when one goes on. A walk of
 * the plan says which one of its week it was and asks how it felt. live: the brisk minutes seen while it went, for when the sensor tells
 * none. away, down: how it comes and goes.
 */
export function Done({ walk, room, live, away, down }: { walk: Walk; room: Room; live: number | null; away: Animated.Value; down: object }) {
  const { days, example } = useHistory();
  const { goals, name, gentle } = useKeep();
  const { walks: all } = useWalks();
  const { state } = useIsland();
  const waiting = useWaiting();
  const arrived = usePainted();
  const [told, setBrisk] = useState<number | null>(null);
  useEffect(() => { walker.brisk(walk).then(setBrisk, () => {}); }, [walk]);

  // As they were when the walk ended: keeping it changes all of them while this is still seen going away.
  const [held] = useState(() => ({ plan: keep.get().plan, aim: walks.get().aim }));
  const [came, setCame] = useState(arrived);
  if (arrived && arrived !== came) setCame(arrived);
  const ofPlan = held.plan && held.aim?.plan ? { plan: held.plan, session: held.aim.plan } : null;
  const brisk = told ?? (ofPlan ? live : null);
  const [felt, setFelt] = useState<Felt | null>(null);
  const [picked, setPicked] = useState<Next | null>(null);
  const tried = { id: walk.id, day: dayOf(new Date(walk.start)), seconds: walk.seconds, felt, small: ofPlan?.session.small };
  const counts = ofPlan !== null && withWalk(ofPlan.plan, tried, ofPlan.session.minutes) !== ofPlan.plan;
  const offer = counts && ofPlan.plan.done.length === 2 ? offerOf([...ofPlan.plan.done.map((one) => one.felt), felt], ofPlan.plan.week) : null;
  const goesOn: Next = picked ?? (offer === 'again' ? 'again' : 'next'); // a hard week is offered once more, the further one only asked for
  const finishes = counts && withWalk(ofPlan.plan, tried, ofPlan.session.minutes, goesOn).over;

  const low = room.height < 700;
  const short = ofPlan !== null && low; // the question has to fit under the rest
  const day = days[days.length - 1];
  const goal = goalOn(day.date, goals);
  const today = day.steps === null ? null : Math.floor(day.steps);
  const others = all.filter(({ id }) => id !== walk.id);
  const minutes = brisk === null ? null : briskWeek({ today: day.date, days, walks: [...others, { ...walk, brisk }] });
  const drawing = state && brought(state.pieces, held.aim?.paint, PRICES, waiting.steps);
  const spare = drawing ? 0 : waiting.all;
  const who = drawing?.whole && came?.order === drawing.order ? came.who : null;
  // Nothing waits to be painted, or the last that does is about to be, and the island has room for another.
  const free = state !== null && state.places > 0 && Object.keys(unfinished(state.pieces, PRICES)).length <= (waiting.next?.finishes ? 1 : 0);

  const best = news({
    walk, others, plan: counts ? { nth: ofPlan.plan.done.length + 1, over: finishes } : null,
    drawing: drawing && { whole: drawing.whole, missing: drawing.price - drawing.to },
    moved: who !== null, reserve: spare, aim: held.aim, goal, today: today ?? 0,
  });
  const say = w.news({
    id: drawing?.id ?? null, nth: (ofPlan?.plan.done.length ?? 0) + 1, aim: held.aim?.steps ?? 0, time: duration(walk.seconds / 60), gentle,
  });
  const second = best.under === 'moved' ? w.moved(nameOf(who!)) : best.under === 'soon' ? w.soon(drawing!.id) : best.under && say[best.under][1];

  // Everything is kept before the page goes; only Health may still ask whether it may be told.
  const leave = async (to?: 'island') => {
    walks.add({ ...walk, brisk });
    walks.over(walk.steps, Date.now());
    painted.seen();
    const { plan } = keep.get();
    if (plan && ofPlan) keep.set({ plan: withWalk(plan, tried, ofPlan.session.minutes, goesOn) });
    shell.walk(false);
    if (to === 'island') shell.enter();
    else if (finishes) shell.open(<PlanPage />); // the eight weeks are over: what comes is chosen there
    await walker.drop();
    await walker.save(walk);
  };

  const narrow = room.width < 360; // the longer button is one line without its sign
  const buttons = free ? (
    <>
      <Go icon={narrow ? undefined : 'paint-brush'} onPress={() => { void leave('island'); }} style={[styles.go, low && styles.goTight, narrow && styles.goNarrow]}>{w.choose}</Go>
      <Quiet onPress={() => { void leave(); }} style={low && styles.laterTight}>{w.later}</Quiet>
    </>
  ) : <Go onPress={() => { void leave(); }} style={[styles.go, low && styles.goTight]}>{w.next}</Go>;

  return (
    <>
      {!short && (
        <Animated.View style={[styles.share, { top: room.head + 2, opacity: away.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]}>
          <Round icon="share-fat" label={words.friends.show} floats onPress={() => shell.open(<Send />)} />
        </Animated.View>
      )}
      <Animated.View style={[styles.low, down]}>
        {/* The island gets what is above the card. What does not fit under that is scrolled to, the buttons stay. */}
        <View
          onLayout={({ nativeEvent }) => shell.measured(Math.round(nativeEvent.layout.height))}
          style={[styles.card, { paddingBottom: room.foot + (low ? 0 : 12), maxHeight: room.height - room.head - islandKeeps(room.height) }, low && styles.cardTight]}
        >
          <ScrollView bounces={false} showsVerticalScrollIndicator={false} style={styles.scroll} contentContainerStyle={[styles.inside, low && styles.insideTight]}>
            <View style={[styles.head, low && styles.headTight]}>
              <View style={styles.hello}>
                <T as="small" soft centre style={styles.fits}>{w.hello(name)}</T>
                {example && <Example />}
              </View>
              <T as={low ? 'h2' : 'h1'} centre>{say[best.head][0]}</T>
              {second ? <T as={low ? 'small' : 'body'} soft centre>{second}</T> : null}
            </View>
            <Drawing drawing={drawing} spare={spare} gentle={gentle} low={low} told={best.under === 'soon'} />
            {!gentle && short && (
              <T as="small" soft centre>
                {[duration(walk.seconds / 60), walk.steps !== null && `${steps(walk.steps)}\u00a0${words.walk.unit}`, words.walk.far(walk.metres, walk.about)].filter(Boolean).join(' · ')}
              </T>
            )}
            {/* The question of the plan before the numbers: under them it would not be in sight. */}
            {ofPlan && (
              <OfPlan
                {...ofPlan} short={short} counts={counts} tooShort={!timeWalked(walk.seconds, ofPlan.session.minutes)} brisk={brisk} finishes={finishes}
                felt={felt} onFelt={(one) => { setFelt(one); setPicked(null); }} offer={offer} goesOn={goesOn} onPick={setPicked}
              />
            )}
            {!gentle && !short && <Facts walk={walk} brisk={brisk} today={today} goal={goal} minutes={minutes} />}
            {!gentle && walk.route.length > 1 && (
              <Press accessibilityLabel={w.way} onPress={() => shell.open(<WalkPage id={walk.id} ended={{ ...walk, brisk }} />)} style={[styles.way, low && styles.wayTight]}>
                <Svg width={WAY} height={WAY} accessible={false}>
                  <Path d={line(spotsOf(walk.route, walk.metres, WAY, WAY))} fill="none" stroke={C.green} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
                </Svg>
                <T as="h3" style={styles.fill}>{w.way}</T>
                <Sign of="caret-right" size={16} colour={C.faint} bold />
              </Press>
            )}
          </ScrollView>
          {buttons}
        </View>
      </Animated.View>
    </>
  );
}

/**
 * The drawing the walk painted: what was there before pale, what the walk brought growing with the island's colour. Or the reserve.
 * told: the head of the card has said already that the next steps finish it.
 */
function Drawing({ drawing, spare, gentle, low, told }: { drawing: Brought | null; spare: number; gentle: boolean; low: boolean; told: boolean }) {
  if (!drawing) {
    if (!spare) return null;
    return (
      <View accessible style={[styles.drawing, low && styles.drawingTight]}>
        <View style={styles.picture}><Sign of="sparkle" size={28} colour={C.gold.sign} /></View>
        <View style={styles.fill}>
          <T as="h3">{gentle ? w.kept : w.spare(spare)}</T>
          <T as="small" soft>{w.forNext}</T>
        </View>
      </View>
    );
  }
  const { id, from, to, price, whole } = drawing;
  return (
    <View accessible style={[styles.drawing, low && styles.drawingTight]}>
      <Image source={pictureHere(id)} accessible={false} alt="" style={styles.picture} />
      <View style={[styles.fill, styles.painting]}>
        <View style={styles.named}>
          <T as="h3" style={styles.fits}>{w.name(id)}</T>
          {whole ? (
            <View style={styles.row}>
              <Sign of="check-circle" size={16} colour={C.green} />
              <T as="small" soft>{w.painted(id)}</T>
            </View>
          ) : !gentle && <T as="small" soft>{w.left(Math.ceil(price - to - HAIR))}</T>}
        </View>
        {from === null ? <Track share={to / price} /> : <Gain key={id} was={from / price} share={to / price} wait={COME} ms={CLIMB} />}
        {!whole && !told && price - to <= NEAR && <T as="small" soft>{w.soon(id)}</T>}
      </View>
    </View>
  );
}

const HAIR = 1e-6; // paint is poured in parts of a step (paper.js of the page has the same)
const WAY = 44;

/** What the walk was in numbers, three beside each other, and what it did for the day and the week. What is not known is not there. */
function Facts({ walk, brisk, today, goal, minutes }: { walk: Walk; brisk: number | null; today: number | null; goal: number | null; minutes: number | null }) {
  const each = walk.metres >= 100 && walk.seconds >= 60 ? pace(walk.seconds, walk.metres) : null;
  const about = walk.about ? words.walk.reckoned : undefined;
  const facts: [name: string, value: string, before?: string, after?: string][] = [];
  if (walk.steps !== null) facts.push([w.steps, steps(walk.steps)]);
  facts.push([words.walk.time, duration(walk.seconds / 60)]);
  if (walk.metres > 0 || walk.steps !== null) facts.push([words.walk.distance, distance(walk.metres), about]);
  if (each) facts.push([w.pace, each, about, w.perKm]);
  if (walk.kcal !== null) facts.push([w.energy, steps(walk.kcal)]);
  if (brisk !== null) facts.push([w.quick, duration(brisk)]);
  const across = facts.length === 4 ? 2 : Math.min(3, facts.length);
  return (
    <View style={styles.facts}>
      <View style={styles.grid}>
        {facts.map(([name, value, before, after], i) => (
          <View key={name} accessible accessibilityLabel={[name, before, value, after].filter(Boolean).join(' ')} style={[styles.fact, { width: `${100 / across}%` }, i % across > 0 && styles.beside]}>
            {before && <T as="tiny" soft>{before}</T>}
            <T as="h3" numberOfLines={1} maxFontSizeMultiplier={1.2} style={styles.value}>
              {value}{after && <T as="tiny" soft style={styles.after}>{`\u00a0${after}`}</T>}
            </T>
            <T as="tiny" soft numberOfLines={1} maxFontSizeMultiplier={1.2}>{name}</T>
          </View>
        ))}
      </View>
      {(today !== null || minutes !== null) && (
        <View style={styles.days}>
          {today !== null && <Line icon="target" colour={C.green}>{w.today(today, goal)}</Line>}
          {minutes !== null && <Line icon="sneaker-move" colour={C.time.sign}>{w.week(minutes, ENOUGH)}</Line>}
        </View>
      )}
    </View>
  );
}

const Line = ({ icon, colour, children }: { icon: IconName; colour: string; children: string }): ReactNode => (
  <View accessible style={styles.line}>
    <Sign of={icon} size={18} colour={colour} />
    <T as="small" soft style={styles.fits}>{children}</T>
  </View>
);

/** Which walk of its week it was, its brisk minutes, how it felt, and at the end of a week how to go on. */
function OfPlan({ plan, session, short, counts, tooShort, brisk, finishes, felt, onFelt, offer, goesOn, onPick }: {
  plan: Plan; session: Session; short: boolean; counts: boolean; tooShort: boolean; brisk: number | null; finishes: boolean;
  felt: Felt | null; onFelt(felt: Felt | null): void; offer: 'again' | 'further' | null; goesOn: Next; onPick(next: Next): void;
}) {
  const t = words.walk.plan;
  const week = plan.week + 1;
  if (!counts) {
    return <View style={styles.plan}><T soft>{tooShort ? t.short : t.extra}</T></View>;
  }
  const nth = plan.done.length + 1;
  const ways: [Next, string][] = offer === 'again'
    ? [['again', t.redo], ['next', week > LAST ? t.finish : t.week(week + 1)]]
    : [['next', t.week(week + 1)], ['further', t.week(week + 2)]];
  return (
    <View style={[styles.plan, short && styles.planTight]}>
      <View accessible>
        <View style={styles.row}>
          <Sign of="check-circle" size={18} colour={C.green} />
          <T as={short ? 'small' : 'h3'} strong={short} style={styles.fits}>{nth < 3 ? t.counted(week, nth) : t.whole(week)}</T>
        </View>
        {brisk !== null && session.brisk > 0 && <T as="small" soft>{t[againstPlan(brisk, session.brisk)](brisk, session.brisk)}</T>}
        {finishes && <T as="small" soft>{t.over}</T>}
      </View>
      {!session.small && (
        <Ask of={t.felt} why={t.why}>
          {(['easy', 'good', 'hard'] as const).map((one) => (
            <Chip key={one} on={felt === one} onPress={() => onFelt(felt === one ? null : one)} style={[styles.chip, felt !== one && styles.white]}>{t.felts[one]}</Chip>
          ))}
        </Ask>
      )}
      {offer && (
        <Ask of={offer === 'again' ? t.hard : t.easy}>
          {ways.map(([way, label]) => <Chip key={way} on={goesOn === way} onPress={() => onPick(way)} style={[styles.chip, goesOn !== way && styles.white]}>{label}</Chip>)}
        </Ask>
      )}
    </View>
  );
}

const Ask = ({ of, why, children }: { of: string; why?: string; children: ReactNode }) => (
  <View style={styles.ask}>
    <T as="small" strong>{of}</T>
    <View accessibilityRole="radiogroup" accessibilityLabel={of} style={styles.chips}>{children}</View>
    {why && <T as="tiny" soft>{why}</T>}
  </View>
);

const styles = StyleSheet.create({
  low: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  share: { position: 'absolute', right: 18 },
  card: { backgroundColor: '#ffffff', borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingTop: 18, paddingHorizontal: 20, gap: 10, width: '100%', maxWidth: 520, alignSelf: 'center', boxShadow: HIGH },
  scroll: { flexGrow: 0, flexShrink: 1 },
  inside: { gap: 10 },
  head: { gap: 2, marginBottom: 4 },
  hello: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  drawing: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.card, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 11 },
  picture: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  painting: { gap: 7 },
  named: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  fill: { flex: 1, minWidth: 0 },
  fits: { flexShrink: 1 },
  facts: { backgroundColor: C.card, borderRadius: 20, paddingHorizontal: 4, paddingVertical: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  // From the bottom up: « environ » above a number leaves it in line with those beside it.
  fact: { alignItems: 'center', justifyContent: 'flex-end', gap: 1, paddingVertical: 7, borderColor: C.line },
  beside: { borderLeftWidth: 1 },
  value: { fontSize: 18 },
  after: { lineHeight: 22 }, // that of the line it stands in: a smaller one would cut the whole line
  days: { borderTopWidth: 1, borderColor: C.line, marginHorizontal: 10, paddingTop: 9, paddingBottom: 6, gap: 6 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  way: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.card, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8 },
  go: { marginTop: 8 },
  plan: { backgroundColor: C.card, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 12, gap: 10 },
  ask: { gap: 6 },
  chips: { flexDirection: 'row', gap: 8 },
  chip: { flex: 1, paddingHorizontal: 6 },
  white: { backgroundColor: '#ffffff' },
  cardTight: { paddingTop: 12, gap: 8 },
  headTight: { marginBottom: 0 },
  insideTight: { gap: 6 },
  drawingTight: { paddingVertical: 6 },
  wayTight: { minHeight: 48, paddingVertical: 2 },
  planTight: { paddingVertical: 8, gap: 8 },
  goTight: { marginTop: 0, minHeight: 50 },
  goNarrow: { paddingHorizontal: 10 },
  laterTight: { minHeight: 44 },
});
