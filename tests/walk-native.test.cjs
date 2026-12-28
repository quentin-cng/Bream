// The rules of the iPhone's walk (modules/bream-walk/ios/Tally.swift), compiled with this Mac's Swift and asked. Skipped where there
// is none.
const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const MAIN = `
import Foundation

var out: [String: Any] = [:]
// A walk north at a metre of latitude a metre: one place a second.
func lat(_ metres: Double) -> Double { 43.6 + metres / 111_195 }
func walk(_ t: inout Tally, seconds: Int, from: Double, at: Double, speed: Double = 1.4, accuracy: Double = 5, told: Double? = nil, noise: Double = 0) {
  for s in 0...seconds {
    let shake = noise * sin(Double(s) * 2.39)
    _ = t.take(latitude: lat(at + Double(s) * speed + shake), longitude: -30.0, accuracy: accuracy, speed: told ?? speed, at: from + Double(s))
  }
}

var paused = Tally(at: 1000, place: true)
paused.pause(1100)
paused.pause(1200)
let resting = paused.seconds(1500)
paused.resume(1700)
paused.resume(1750)
out["pauses"] = ["resting": resting, "seconds": paused.seconds(1800), "between": paused.pauses, "start": paused.start,
                 "paused": paused.paused, "steps": paused.steps as Any? ?? NSNull()]

var clock = Tally(at: 1000, place: false)
clock.bank(1010)
let setBack = clock.seconds(500)
clock.bank(500)
let after = clock.seconds(520)
clock.pause(520)
out["clock"] = ["setBack": setBack, "after": after, "stopped": clock.moving, "length": (clock.end ?? 0) - clock.start]

var night = Tally(at: 86_400 - 600, place: false)
night.pause(86_400 + 900)
out["midnight"] = night.moving

var straight = Tally(at: 0, place: true)
walk(&straight, seconds: 600, from: 0, at: 0)
out["straight"] = ["along": straight.along, "metres": straight.metres, "points": straight.route.count, "second": straight.route.last![2]]

var shaky = Tally(at: 0, place: true)
walk(&shaky, seconds: 600, from: 0, at: 0, accuracy: 10, noise: 1.5)
out["shaky"] = shaky.along

var still = Tally(at: 0, place: true)
walk(&still, seconds: 600, from: 0, at: 0, speed: 0, accuracy: 10, told: 0, noise: 8)
var unsure = Tally(at: 0, place: true) // the phone does not say how fast
walk(&unsure, seconds: 600, from: 0, at: 0, speed: 0, accuracy: 10, told: -1, noise: 2)
out["still"] = [still.along, unsure.along]

var bad = Tally(at: 100, place: true)
let taken = [
  bad.take(latitude: lat(0), longitude: -30.0, accuracy: 31, speed: 1.4, at: 101),
  bad.take(latitude: lat(0), longitude: -30.0, accuracy: -1, speed: 1.4, at: 101),
  bad.take(latitude: lat(0), longitude: -30.0, accuracy: 5, speed: 1.4, at: 99), // the place of before the walk
  bad.take(latitude: lat(0), longitude: -30.0, accuracy: 5, speed: 1.4, at: 101),
  bad.take(latitude: lat(500), longitude: -30.0, accuracy: 5, speed: 1.4, at: 102), // no one is that fast
  bad.take(latitude: lat(10), longitude: -30.0, accuracy: 30, speed: 1.4, at: 110), // nearer than half of how unsure it is
  bad.take(latitude: lat(20), longitude: -30.0, accuracy: 30, speed: 1.4, at: 120),
]
bad.pause(130)
let resting2 = bad.take(latitude: lat(60), longitude: -30.0, accuracy: 5, speed: 1.4, at: 140)
bad.resume(200)
let again = bad.take(latitude: lat(300), longitude: -30.0, accuracy: 5, speed: 1.4, at: 201)
walk(&bad, seconds: 10, from: 202, at: 301.4)
out["bad"] = ["taken": taken, "resting": resting2, "again": again, "along": bad.along]

var unwalked = Tally(at: 0, place: false)
walk(&unwalked, seconds: 100, from: 0, at: 0)
out["noPlace"] = ["metres": unwalked.metres, "points": unwalked.route.count, "seconds": unwalked.seconds(100)]

var sensed = Tally(at: 0, place: true)
walk(&sensed, seconds: 100, from: 0, at: 0)
sensed.stretches[0].steps = 150
sensed.stretches[0].metres = 120
sensed.pause(100)
sensed.resume(200)
sensed.stretches[1].steps = 30
sensed.stretches[1].metres = 21
out["sensor"] = ["steps": sensed.steps!, "metres": sensed.metres]

// The app is ended: what was written down is all there is. The walker went on.
var written = Tally(at: 0, place: true)
walk(&written, seconds: 100, from: 0, at: 0)
written.bank(100)
let data = try! JSONEncoder().encode(written)
var back = try! JSONDecoder().decode(Tally.self, from: data)
let found = back.seconds(400)
walk(&back, seconds: 10, from: 400, at: 420)
out["ended"] = ["seconds": found, "along": back.along, "stretches": back.stretches.count, "last": back.route.last![2]]

// The minutes that are asked of the sensor for the brisk ones.
var cut = Tally(at: 1000, place: false)
let early = cut.minutes(1059).count
cut.pause(1150) // two and a half minutes: two
cut.resume(2000)
cut.pause(2045) // too short to be one
cut.resume(3000)
let going = cut.minutes(3130) // the stretch that goes, up to now
let still3 = cut.pauses.count
cut.pause(3130)
out["minutes"] = ["early": early, "going": going.map { [$0.from, $0.to] }, "ended": cut.minutes(9999).count, "pauses": [still3, cut.pauses.count]]
out["brisk"] = [Tally.brisk([120, 99, 100, 0, 180]), Tally.brisk([]), Tally.brisk([120, nil])].map { $0 as Any? ?? NSNull() }

// Nobody said « Pause »: it pauses itself at the last step (Tally.shorten).
func state(_ t: Tally) -> [String: Any] {
  ["moving": t.moving, "end": t.end as Any? ?? NSNull(), "rested": t.rested as Any? ?? NSNull(), "along": t.along, "last": t.route.last?[2] ?? -1, "points": t.route.count]
}
var home = Tally(at: 0, place: true) // walked for five minutes, then driven for ten
walk(&home, seconds: 900, from: 0, at: 0)
home.bank(900)
home.shorten(to: 300, now: 2100)
let once = home.along
home.shorten(to: 100, now: 2200) // already paused
out["first"] = state(home).merging(["again": home.along == once, "seconds": home.seconds(3000)]) { a, _ in a }
home.resume(3000)
out["resumed"] = [home.rested as Any? ?? NSNull(), home.seconds(3100)]

var third = Tally(at: 0, place: true)
walk(&third, seconds: 100, from: 0, at: 0)
third.pause(100)
third.resume(200)
walk(&third, seconds: 100, from: 200, at: 1000)
third.pause(300)
third.resume(400)
walk(&third, seconds: 600, from: 400, at: 2000)
let before = third.along
third.bank(1000)
third.shorten(to: 700, now: 3000)
out["third"] = state(third).merging(["before": before, "pauses": third.pauses.count]) { a, _ in a }

var idle = Tally(at: 0, place: true) // nothing walked at all in the second stretch
walk(&idle, seconds: 100, from: 0, at: 0)
idle.pause(100)
idle.resume(500)
_ = idle.take(latitude: lat(900), longitude: -30.0, accuracy: 5, speed: 1.4, at: 501)
_ = idle.take(latitude: lat(960), longitude: -30.0, accuracy: 5, speed: 8, at: 511)
idle.bank(2000)
idle.shorten(to: 500, now: 2000)
out["idle"] = state(idle)

var wound = Tally(at: 5000, place: false) // the clock was set back by an hour after ten minutes
wound.bank(5600)
wound.bank(2000)
wound.shorten(to: 1800, now: 2100)
var part = Tally(at: 1000, place: false)
part.bank(1600)
part.bank(700)
part.shorten(to: 1400, now: 1300) // set back by less: the last step is said by the clock as it is now
out["wound"] = [[wound.moving, (wound.end ?? 0) - wound.start], [part.moving, (part.end ?? 0) - part.start]]

var old = try! JSONSerialization.jsonObject(with: JSONEncoder().encode(third)) as! [String: Any]
old["begun"] = nil
old["rested"] = nil
out["old"] = (try? JSONDecoder().decode(Tally.self, from: JSONSerialization.data(withJSONObject: old))) != nil

// The first twenty minutes without a step (Look), with a sensor that knows when somebody walked and counts what it is asked.
final class Sensor {
  var walked: [(Double, Double)]
  var asked = 0
  var fails: Set<Int> = [] // the questions, by their number, that get no answer
  init(_ walked: [(Double, Double)]) { self.walked = walked }
  func ask(_ from: Double, _ to: Double, _ told: @escaping (Int?) -> Void) {
    asked += 1
    told(fails.contains(asked) ? nil : walked.reduce(0) { $0 + Int(max(0, min(to, $1.1) - max(from, $1.0)) * 1.5) })
  }
}
func look(_ before: Look, _ sensor: Sensor, at now: Double, mark: Double? = nil) -> (Look, Double?) {
  var answer = (before, Double?.none)
  before.on(now, mark: mark ?? now, ask: sensor.ask) { answer = ($0, $1) }
  return answer
}
func found(_ walked: [(Double, Double)], at now: Double) -> Any { look(Look(from: 0), Sensor(walked), at: now).1 as Any? ?? NSNull() }
/// Once a minute, as the walker does while it is alive, until it has found the standstill or \`until\`.
func everyMinute(_ sensor: Sensor, until: Int) -> [String: Any] {
  var kept = Look(from: 0)
  var most = 0
  for now in stride(from: 60, through: until, by: 60) {
    let before = sensor.asked
    let (further, moment) = look(kept, sensor, at: Double(now))
    kept = further
    most = max(most, sensor.asked - before)
    if let moment { return ["moment": moment, "at": now, "asked": sensor.asked, "most": most] }
  }
  return ["moment": NSNull(), "asked": sensor.asked, "most": most]
}
out["stroll"] = found([(0, 1800), (3300, 4000)], at: 30_000) // 25 minutes of nothing, then on
out["short"] = [found([(0, 1800), (2940, 4000)], at: 4000), found([(0, 1800), (2940, 4000)], at: 30_000)] // 19, and then it stops
out["late"] = found([(1500, 3000)], at: 3100) // 25 minutes before the first step
out["twice"] = found([(0, 900), (2700, 3300), (5700, 6000)], at: 30_000)

let failing = Sensor([(0, 1800), (3300, 4000)])
var tries: [[Any]] = []
for number in [2, 5, 9] { // a slice, a question of the halving, the twenty minutes after
  failing.asked = 0
  failing.fails = [number]
  let (further, moment) = look(Look(from: 0), failing, at: 30_000)
  failing.fails = []
  let (_, then) = look(further, failing, at: 30_000)
  tries.append([moment as Any? ?? NSNull(), further.to, then as Any? ?? NSNull()])
}
out["failed"] = tries

let ancient = Sensor([(0, 1800)])
let (_, kept) = look(Look(from: 0), ancient, at: 8 * 86_400, mark: 3600)
out["old8"] = [kept as Any? ?? NSNull(), ancient.asked]

out["minute"] = everyMinute(Sensor([(0, 3 * 3600)]), until: 3 * 3600)
out["forgotten"] = everyMinute(Sensor([(0, 1830), (4200, 4500)]), until: 3 * 3600)

print(String(data: try! JSONSerialization.data(withJSONObject: out), encoding: .utf8)!)
`;

const none = spawnSync('xcrun', ['--find', 'swiftc']).status !== 0;
let said;
function ask() {
  if (said) return said;
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'bream-walk-'));
  fs.writeFileSync(path.join(folder, 'main.swift'), MAIN);
  execFileSync('xcrun', ['swiftc', path.join(__dirname, '../modules/bream-walk/ios/Tally.swift'), path.join(folder, 'main.swift'), '-o', path.join(folder, 'tally')], { stdio: 'pipe' });
  said = JSON.parse(execFileSync(path.join(folder, 'tally'), { encoding: 'utf8' }));
  fs.rmSync(folder, { recursive: true });
  return said;
}
const near = (value, wanted, share) => assert.ok(Math.abs(value - wanted) <= wanted * share, `${value} is not ${wanted}`);
const swift = (name, check) => test(name, { skip: none && 'no Swift on this machine' }, () => check(ask()));

swift('the clock counts moving time, and pausing or resuming twice changes nothing', ({ pauses }) => {
  assert.deepEqual(pauses, { resting: 100, seconds: 200, between: [[1100000, 1700000]], start: 1000, paused: false, steps: null });
});

swift('brisk minutes are asked for minute by minute of walking, never across a pause', ({ minutes }) => {
  assert.deepEqual(minutes, { early: 0, going: [[1000, 1060], [1060, 1120], [3000, 3060], [3060, 3120]], ended: 4, pauses: [2, 2] });
});

swift('a minute is brisk from 100 steps; where the sensor cannot tell of one there is no number', ({ brisk }) => {
  assert.deepEqual(brisk, [3, 0, null]);
});

swift('a clock set back takes nothing away, and a walk does not end before it began', ({ clock, midnight }) => {
  assert.deepEqual(clock, { setBack: 10, after: 30, stopped: 30, length: 0 });
  assert.equal(midnight, 1500);
});

swift('a walk along a way gives its length within 3 %, also when the places shake a little', ({ straight, shaky }) => {
  near(straight.along, 840, 0.01);
  assert.equal(straight.metres, straight.along);
  assert.ok(straight.points > 100 && straight.points <= 601);
  assert.ok(straight.second >= 590 && straight.second <= 600);
  near(shaky, 840, 0.03);
});

swift('standing still adds nothing', ({ still }) => {
  assert.deepEqual(still, [0, 0]);
});

swift('places worse than 30 m, from before, too fast, too near or during a pause are thrown away', ({ bad }) => {
  assert.deepEqual(bad.taken, [false, false, false, true, false, false, true]);
  assert.deepEqual([bad.resting, bad.again], [false, true]);
  near(bad.along, 31.2, 0.01); // 20 m before the pause and 11.2 after it: what was walked during it is not in it
});

swift('without the place there is no way and no distance, the time goes on', ({ noPlace }) => {
  assert.deepEqual(noPlace, { metres: 0, points: 0, seconds: 100 });
});

swift('steps and distance are the step sensor’s where there is one, of every stretch', ({ sensor }) => {
  assert.deepEqual(sensor, { steps: 180, metres: 141 });
});

swift('an app that was ended: the time between counts, and the straight line of it', ({ ended }) => {
  assert.equal(ended.seconds, 400);
  near(ended.along, 434, 0.02);
  assert.deepEqual([ended.stretches, ended.last >= 408], [1, true]);
});

swift('a walk that nobody ended stops at its last step: its time, its way and its length lose what came after', ({ first, resumed }) => {
  assert.deepEqual([first.moving, first.seconds, first.end, first.rested, first.again], [300, 300, 300, 300, true]);
  near(first.along, 420, 0.01);
  assert.ok(first.last <= 300 && first.last > 295);
  assert.deepEqual(resumed, [null, 400]); // « Reprendre » goes on as after any pause
});

swift('only the open stretch is shortened, the earlier ones keep their time and way', ({ third }) => {
  assert.deepEqual([third.moving, third.end, third.pauses], [500, 700, 2]);
  near(third.before, 1120, 0.01);
  near(third.along, 700, 0.01); // 140 m and 140 m of before, and 420 m of the third
  assert.ok(third.last <= 500 && third.last > 495);
});

swift('with not one step in the whole stretch it ends where it began', ({ idle }) => {
  assert.deepEqual([idle.moving, idle.end, idle.rested], [100, 500, 500]);
  near(idle.along, 140, 0.01);
  assert.ok(idle.last <= 100);
});

swift('a clock set back makes no walk end before it began, and no time below nothing', ({ wound, old }) => {
  assert.deepEqual(wound, [[0, 0], [300, 300]]);
  assert.equal(old, true); // a walk written down without these fields is read
});

// The last step is found to within half a minute.
const about = (moment, step) => assert.ok(moment >= step && moment <= step + 30, `${moment} is not the step at ${step}`);

swift('the walk is cut at its first twenty minutes without a step, whatever came after', ({ stroll, late, twice }) => {
  about(stroll, 1800);
  assert.equal(late, 0); // nothing before them: it ends where it began
  about(twice, 900);
});

swift('a pause of 19 minutes is part of the walk', ({ short }) => {
  assert.equal(short[0], null);
  about(short[1], 4000);
});

swift('a question without an answer changes nothing: asked again, the same step is found', ({ failed }) => {
  assert.equal(failed.length, 3);
  for (const [moment, to, then] of failed) {
    assert.equal(moment, null);
    assert.ok(to <= 1800, `looked as far as ${to}`);
    about(then, 1800);
  }
});

swift('a stretch older than the pedometer remembers ends where it was last written down, unasked', ({ old8 }) => {
  assert.deepEqual(old8, [3600, 0]);
});

swift('once a minute only what is new is asked: three hours of walking are 18 questions', ({ minute }) => {
  assert.deepEqual(minute, { moment: null, asked: 18, most: 2 });
});

swift('looked at every minute, it is cut twenty minutes after the last step', ({ forgotten }) => {
  about(forgotten.moment, 1830);
  assert.equal(forgotten.at, 3060); // the first minute at which the twenty are over
  assert.ok(forgotten.most <= 8 && forgotten.asked <= 14, JSON.stringify(forgotten));
});
