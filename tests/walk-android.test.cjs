// The rules of Android's walk (modules/bream-walk/android, Tally.kt), compiled with the Kotlin that Gradle has already fetched and
// asked. Skipped where there is none. And the move of the walks and of what Health says into the folder no backup takes (SetApart.kt), and
// what « Tout effacer » leaves of the islands (IslandSaves.kt).
const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const MAIN = `
import com.bream.island.IslandSaves
import com.bream.phone.setApart
import com.bream.walk.*
import java.io.File

val out = linkedMapOf<String, Any?>()
// t seconds after the walk began, at 1000 by the clock of a phone that has been up for 100.
fun m(t: Int) = Moment(1000.0 + t, 100.0 + t, 1)
fun on(t: Tally, now: Moment) = listOf(t.paused, t.seconds(now), t.end - t.start, t.steps)
fun lat(metres: Double) = 43.6 + metres / 111_195
// Two steps a second, as the sensor tells them.
fun walked(t: Tally, from: Int, to: Int, count: Long, each: Int = 2) { for (s in from..to) t.stepped(count + (s - from) * each, m(s)) }
fun ten() = Tally(m(0), false).also { walked(it, 0, 600, 5000) }
fun json(value: Any?): String = when (value) {
  null -> "null"
  is Map<*, *> -> value.entries.joinToString(",", "{", "}") { "\\"" + it.key + "\\":" + json(it.value) }
  is List<*> -> value.joinToString(",", "[", "]") { json(it) }
  else -> value.toString()
}

fun main(args: Array<String>) {
  val forgot = ten()
  val early = forgot.rest(m(600 + 1199), true, false)
  val late = forgot.rest(m(600 + 1200), true, false)
  forgot.bank(m(5000)) // written down again, as a resting walk is when it is taken up or ended
  val rested = on(forgot, m(5000))
  forgot.resume(m(3000))
  forgot.stepped(9000, m(3000))
  forgot.stepped(9100, m(3060))
  forgot.pause(m(3060))
  out["forgot"] = listOf(early, late, rested, on(forgot, m(4000)))

  val few = ten()
  few.stepped(6210, m(3000)) // ten steps, forty minutes later
  val many = ten()
  many.stepped(8200, m(2100)) // two thousand, told at once
  val never = Tally(m(0), false)
  never.stepped(70, m(0))
  never.rest(m(1200), true, false)
  out["told"] = listOf(on(few, m(3000)), on(many, m(2100)), on(never, m(1300)))

  val blind = Tally(m(0), false)
  blind.bank(m(600))
  val hours = 3 * 3600
  out["blind"] = listOf(blind.rest(m(600 + hours), false, true), blind.rest(m(601 + hours), false, false), blind.rest(m(601 + hours), false, true), on(blind, m(20_000)))

  val there = Tally(m(0), true)
  for (s in 0..600) there.take(lat(s * 1.4), -30.0, 5.0, 1.4, m(s))
  var moved = false
  for (s in 601..1700) { there.take(lat(840.0 + (s % 7) * 3), -30.0, 5.0, 0.0, m(s)); moved = moved || there.rest(m(s), false, false) }
  for (s in 1701..1900) there.take(lat(840.0), -30.0, 5.0, 0.0, m(s))
  val stayed = there.rest(m(1900), false, false)
  val slow = Tally(m(0), true)
  var paused = false
  for (s in 0..3600 step 10) { slow.take(lat(s * 0.06), -30.0, 5.0, 0.6, m(s)); paused = paused || slow.rest(m(s), false, false) }
  out["place"] = listOf(moved, stayed, there.seconds(m(1900)), there.end - there.start, paused)

  val rest = Tally(m(0), false)
  rest.stepped(10, m(0))
  rest.stepped(110, m(60))
  rest.pause(m(60))
  val heard = rest.stepped(500, m(100))
  rest.resume(m(200))
  rest.stepped(600, m(200))
  rest.stepped(650, m(230))
  out["pause"] = listOf(heard, on(rest, m(230)))

  val off = Tally(m(0), false)
  off.stepped(100, m(0))
  off.stepped(300, m(100))
  off.bank(m(100))
  val back = Moment(1160.0, 20.0, 2) // the phone was restarted, its sensor counts from 0 again
  off.stepped(40, back)
  out["restart"] = on(off, back)

  val set = Tally(m(0), false)
  val wrong = Moment(-2500.0, 200.0, 1) // the clock was set back an hour
  set.bank(wrong)
  val before = on(set, wrong)
  val again = Moment(-9000.0, 30.0, 2) // and further, over a restart
  set.pause(again)
  out["clock"] = listOf(before, on(set, again), set.end >= set.start)

  val brisk = Tally(m(0), false)
  walked(brisk, 0, 600, 0)
  walked(brisk, 601, 900, 1201, 1)
  val averaged = listOf(720, 540).map { n -> Tally(m(0), false).also { it.stepped(0, m(0)); it.stepped(n.toLong(), m(360)) }.brisk(m(360)) }
  out["brisk"] = listOf(brisk.brisk(m(900)), averaged, Tally(m(0), false).brisk(m(600)))

  val reckoned = ten()
  val drawn = Tally(m(0), true)
  walked(drawn, 0, 100, 0)
  for (s in 0..100) drawn.take(lat(s * 1.4), -30.0, 5.0, 1.4, m(s))
  out["metres"] = listOf(reckoned.metres, reckoned.about, Math.round(drawn.metres), drawn.about)

  val written = ten()
  written.bank(m(600))
  val found = Tally.of(written.kept())
  walked(found, 601, 660, 6202)
  out["written"] = listOf(on(found, m(660)), found.brisk(m(660)))

  // Ten minutes walked, then a stop nobody said anything of, a walk of one more minute, and a « Pause ».
  val stop = ten()
  val going = stop.rested
  stop.rest(m(1800), true, false)
  stop.pause(m(1900)) // the press that found it forgotten
  val found2 = listOf(stop.rested, stop.pauses.toList())
  stop.resume(m(3000))
  val gone = stop.rested
  stop.pause(m(3060))
  val pressed = listOf(stop.rested, stop.pauses.toList())
  stop.resume(m(3100))
  val twice = Tally.of(stop.kept()).pauses
  val tardy = ten()
  tardy.stepped(6210, m(3000))
  val old = Tally.of(tardy.kept() - "rested" - "pauses")
  out["rested"] = listOf(going, found2, gone, pressed, twice, Tally.of(tardy.kept()).rested, listOf(old.rested, old.pauses.size))

  val files = File(args[0])
  setApart(files)
  setApart(files) // asked at every start
  out["apart"] = files.walk().filter { it.isFile }.map { "\\"" + it.relativeTo(files).path + " " + it.readText() + "\\"" }.sorted().toList()

  val islands = File(args[1])
  val saves = IslandSaves(islands)
  fun names() = islands.list().orEmpty().map { "\\"" + it + "\\"" }.sorted()
  islands.mkdirs()
  File(islands, "own.json").writeText("of the start before") // so that one is put aside
  for (slot in listOf("own", "big", "friend")) saves.keep("old", slot)
  val had = names()
  saves.erase()
  val left = names()
  saves.keep("late old", "own") // the page had sent it before it heard
  saves.keep("new", "own")
  out["erased"] = listOf(had, left, names(), "\\"" + File(islands, "own.json").readText() + "\\"")

  println(json(out))
}
`;
// What IslandSaves.kt takes from Android, as far as it is asked here.
const ANDROID = {
  'Log.kt': 'package android.util\nobject Log { fun e(tag: String, what: String, error: Throwable) = 0 }\n',
  'Json.kt': 'package org.json\nclass JSONObject { fun put(name: String, value: Any?) = this }\n',
};

// The newest jar of a name in what Gradle keeps.
const cache = path.join(os.homedir(), '.gradle/caches/modules-2/files-2.1');
function jar(group, name, like) {
  const folder = path.join(cache, group, name);
  if (!fs.existsSync(folder)) return null;
  const versions = fs.readdirSync(folder).filter((version) => !like || version.startsWith(like)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  for (const version of versions.reverse()) {
    for (const hash of fs.readdirSync(path.join(folder, version))) {
      const file = path.join(folder, version, hash, `${name}-${version}.jar`);
      if (fs.existsSync(file)) return file;
    }
  }
  return null;
}
const KOTLIN = 'org.jetbrains.kotlin';
const stdlib = jar(KOTLIN, 'kotlin-stdlib', '2.1.');
const compiler = [jar(KOTLIN, 'kotlin-compiler-embeddable', '2.1.'), stdlib, jar(KOTLIN, 'kotlin-script-runtime', '2.1.'),
  jar('org.jetbrains.intellij.deps', 'trove4j'), jar('org.jetbrains.kotlinx', 'kotlinx-coroutines-core-jvm'), jar('org.jetbrains', 'annotations')];
const local = path.join(os.homedir(), '.local/share/bream/toolchains/jdk-17/Contents/Home/bin/java');
const java = process.env.JAVA_HOME ? path.join(process.env.JAVA_HOME, 'bin/java') : fs.existsSync(local) ? local : 'java';

const none = compiler.includes(null) || spawnSync(java, ['-version']).status !== 0;
let said;
function ask() {
  if (said) return said;
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'bream-walk-'));
  for (const [name, text] of Object.entries({ ...ANDROID, 'Main.kt': MAIN })) fs.writeFileSync(path.join(folder, name), text);
  const built = path.join(folder, 'tally.jar');
  execFileSync(java, ['-cp', compiler.join(path.delimiter), 'org.jetbrains.kotlin.cli.jvm.K2JVMCompiler', '-no-stdlib', '-no-reflect', '-nowarn',
    '-classpath', stdlib, '-d', built, path.join(__dirname, '../modules/bream-walk/android/src/main/java/com/bream/walk/Tally.kt'),
    path.join(__dirname, '../modules/bream-phone/android/src/main/java/com/bream/phone/SetApart.kt'),
    path.join(__dirname, '../modules/bream-island/android/src/main/java/com/bream/island/IslandSaves.kt'),
    ...['Log.kt', 'Json.kt', 'Main.kt'].map((name) => path.join(folder, name))], { stdio: 'pipe' });
  // The files of the build before, beside the rest, and one that has been written in its new place since.
  const files = path.join(folder, 'files');
  fs.mkdirSync(path.join(files, 'private'), { recursive: true });
  for (const [name, text] of [['keep.json', 'k'], ['health.json', 'h'], ['health.json.before', 'hb'], ['walks.json', 'old'], ['walks.json.new', 'wn'], ['private/walks.json', 'new']]) {
    fs.writeFileSync(path.join(files, name), text);
  }
  said = JSON.parse(execFileSync(java, ['-cp', [built, stdlib].join(path.delimiter), 'MainKt', files, path.join(folder, 'islands')], { encoding: 'utf8' }));
  fs.rmSync(folder, { recursive: true });
  return said;
}
const kotlin = (name, check) => test(name, { skip: none && 'no Kotlin on this machine' }, () => check(ask()));

// Of each walk: paused, seconds walked, seconds from its start to its end, steps.
kotlin('without a step for 20 minutes a walk pauses itself at its last step, and « Reprendre » goes on', ({ forgot }) => {
  const [early, late, rested, after] = forgot;
  assert.deepEqual([early, late], [false, true]);
  assert.deepEqual(rested, [true, 600, 600, 1200]);
  assert.deepEqual(after, [true, 660, 3060, 1300]);
});

kotlin('a few steps long after the last one do not count the silence, many told at once were walked', ({ told }) => {
  assert.deepEqual(told, [[true, 600, 600, 1200], [false, 2100, 0, 3200], [true, 0, 0, 0]]);
});

kotlin('with neither steps nor place a walk taken up after three hours pauses at the last moment noted', ({ blind }) => {
  assert.deepEqual(blind, [false, false, true, [true, 600, 600, null]]);
});

kotlin('with the place only, 20 minutes within 50 metres pause it, and a slow walk goes on', ({ place }) => {
  const [moved, stayed, seconds, length, slow] = place;
  assert.deepEqual([moved, stayed, slow], [false, true, false]);
  assert.ok(seconds >= 560 && seconds <= 601, `${seconds}`);
  assert.equal(length, seconds);
});

kotlin('steps made in a pause do not count, and its time neither', ({ pause }) => {
  assert.deepEqual(pause, [false, [false, 90, 200, 150]]);
});

kotlin('after a restart the sensor counts from 0 again and the steps so far stay', ({ restart }) => {
  assert.deepEqual(restart, [false, 160, 100, 240]);
});

kotlin('a changed clock makes no hour out of nothing, and a walk never ends before it began', ({ clock }) => {
  assert.deepEqual(clock, [[false, 100, 100, null], [true, 100, 100, null], true]);
});

kotlin('brisk minutes are those of 100 steps, a stretch nobody looked at is judged by its average', ({ brisk }) => {
  assert.deepEqual(brisk, [10, [6, 0], null]);
});

kotlin('the distance is the way’s where one is drawn, else 0,7 m a step and said to be about', ({ metres }) => {
  assert.deepEqual(metres, [840, true, 140, false]);
});

kotlin('what was written down is the walk again', ({ written }) => {
  assert.deepEqual(written, [[false, 660, 600, 1320], 11]);
});

// Moments are seconds since 1970, from the start of the walk on.
kotlin('a walk says when it paused by itself until « Reprendre », and which pauses lie inside it', ({ rested }) => {
  const [going, found, gone, pressed, twice, few, old] = rested;
  assert.equal(going, null);
  assert.deepEqual(found, [1600, []]); // a walk that rests at its end ends there: no pause yet
  assert.equal(gone, null);
  assert.deepEqual(pressed, [null, [[1600, 4000]]]); // a « Pause » of one's own is not « rested »
  assert.deepEqual(twice, [[1600, 4000], [4060, 4100]]);
  assert.equal(few, 1600); // forgotten, and found by a few late steps
  assert.deepEqual(old, [null, 0]); // written down by the build before
});

kotlin('a save of the build before still loads: its files move into the private folder, and nothing newer is written over', ({ apart }) => {
  assert.deepEqual(apart, ['keep.json k', 'private/health.json h', 'private/health.json.before hb', 'private/walks.json new', 'private/walks.json.new wn', 'walks.json old']);
});

kotlin('« Tout effacer » leaves no file of any island, and what comes after is the new one’s', ({ erased }) => {
  assert.deepEqual(erased, [['big.json', 'friend.json', 'own.before', 'own.json'], [], ['own.json'], 'new']);
});
