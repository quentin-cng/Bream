// The files of the iPhone's islands (modules/bream-island/ios/IslandSaves.swift), compiled with this Mac's Swift and asked. Skipped where
// there is none.
const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const MAIN = `
import Foundation

let folder = URL(fileURLWithPath: CommandLine.arguments[1], isDirectory: true)
func names() -> [String] { ((try? FileManager.default.contentsOfDirectory(atPath: folder.path)) ?? []).sorted() }
func text(_ name: String) -> String { (try? String(contentsOf: folder.appendingPathComponent(name), encoding: .utf8)) ?? "" }
var out: [String: Any] = [:]

let first = IslandSaves(folder: folder)
first.keep("old own", in: "own")
first.keep("old big", in: "big")
let second = IslandSaves(folder: folder) // the app once more: the last one is put aside
second.keep("older no more", in: "own")
out["kept"] = names()
second.erase() // and the app is ended at once
out["erased"] = names()

let third = IslandSaves(folder: folder)
third.keep("old own", in: "own")
let fourth = IslandSaves(folder: folder)
fourth.erase()
fourth.keep("late old", in: "own") // the page had sent it before it heard
fourth.keep("new own", in: "own")
out["after"] = ["files": names(), "own": text("own.json")]

let fifth = IslandSaves(folder: folder)
fifth.keep("newer", in: "own")
out["next"] = text("own.before")
print(String(data: try! JSONSerialization.data(withJSONObject: out), encoding: .utf8)!)
`;

const none = spawnSync('xcrun', ['--find', 'swiftc']).status !== 0;

test('« Tout effacer » leaves no file of the old island, also when the app is ended at once', { skip: none && 'no Swift on this machine' }, () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'bream-island-'));
  try {
    fs.writeFileSync(path.join(folder, 'main.swift'), MAIN);
    execFileSync('xcrun', ['swiftc', path.join(__dirname, '../modules/bream-island/ios/IslandSaves.swift'), path.join(folder, 'main.swift'), '-o', path.join(folder, 'saves')], { stdio: 'pipe' });
    const said = JSON.parse(execFileSync(path.join(folder, 'saves'), [path.join(folder, 'islands')], { encoding: 'utf8' }));
    assert.deepEqual(said, {
      kept: ['big.json', 'own.before', 'own.json'],
      erased: [],
      after: { files: ['own.json'], own: 'new own' },
      next: 'new own', // the start after that puts aside again
    });
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
});
