// The files of the islands. Only Foundation, so that tests/island-native.test.cjs can try it on a Mac.
import Foundation

/// Each island in a file of its own, written whole or not at all. Before the first new save after a start, the last one is put aside.
final class IslandSaves {
  private let folder: URL
  private var putAside = Set<String>()

  init(folder: URL = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("islands", isDirectory: true)) {
    self.folder = folder
  }

  private func file(_ slot: String, _ ending: String = "json") -> URL? {
    guard !slot.isEmpty, slot.allSatisfy({ $0.isASCII && $0.isLetter }) else { return nil }
    return folder.appendingPathComponent("\(slot).\(ending)")
  }

  /// { "saves": { "own": "…" }, "before": { "own": "…" } } as JSON.
  func all() -> String {
    var found: [String: [String: String]] = ["saves": [:], "before": [:]]
    for file in files() {
      let name = file.lastPathComponent.split(separator: ".")
      guard name.count == 2, let text = try? String(contentsOf: file, encoding: .utf8) else { continue }
      if name[1] == "json" { found["saves"]?[String(name[0])] = text }
      if name[1] == "before" { found["before"]?[String(name[0])] = text }
    }
    guard let data = try? JSONSerialization.data(withJSONObject: found) else { return "{}" }
    return String(decoding: data, as: UTF8.self)
  }

  func keep(_ island: String, in slot: String) {
    guard let file = file(slot), let before = self.file(slot, "before") else { return }
    do {
      try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
      if putAside.insert(slot).inserted, let last = try? Data(contentsOf: file) { try last.write(to: before, options: .atomic) }
      try Data(island.utf8).write(to: file, options: .atomic)
    } catch {
      NSLog("Bream could not keep the island: %@", error.localizedDescription)
    }
  }

  /// « Tout effacer »: no file of before stays, neither a save nor one put aside. What the page saves from now on belongs to the new
  /// island, so nothing is put aside before the next start.
  func erase() {
    for file in files() { try? FileManager.default.removeItem(at: file) }
    putAside.formUnion(["own", "big"])
  }

  private func files() -> [URL] {
    (try? FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: nil)) ?? []
  }
}
