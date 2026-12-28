// The widgets of Bream: the island and today's steps on the home screen, the steps on the lock screen
// (docs/design/2026-12-26-app/mocks/source-widget.mjs.txt has the sizes). The words come from the app with its numbers; what stands here
// in French is only what the system's gallery shows before there is anything of one's own.
import SwiftUI
import WidgetKit

@main
struct BreamWidgets: WidgetBundle {
  var body: some Widget {
    DayWidget()
    WalkCard()
  }
}

// MARK: - the look, after src/look/theme.ts

extension Color {
  init(_ hex: UInt32) { self.init(red: Double(hex >> 16 & 255) / 255, green: Double(hex >> 8 & 255) / 255, blue: Double(hex & 255) / 255) }
  static let ink = Color(0x1C211E)
  static let soft = Color(0x525A54)
  static let green = Color(0x2A8447)
  static let leaf = Color(0x46AE63)
  static let rail = Color(0xE4EAE3)
}

extension Font {
  static func figtree(_ size: CGFloat, _ weight: String = "Medium") -> Font { .custom("Figtree-\(weight)", size: size) }
}

/// A sign of Phosphor, as the app draws it (src/look/icons.ts).
struct Sign: View {
  let name: String
  var size: CGFloat

  var body: some View { Image(name).resizable().scaledToFit().frame(width: size, height: size).accessibilityHidden(true) }
}

struct Track: View {
  let share: Double
  var height: CGFloat = 8
  var full = AnyShapeStyle(LinearGradient(colors: [.leaf, .green], startPoint: .leading, endPoint: .trailing))
  var rail = Color.rail

  var body: some View {
    GeometryReader { box in
      ZStack(alignment: .leading) {
        Capsule().fill(rail)
        if share > 0 { Capsule().fill(full).frame(width: max(height, box.size.width * min(1, share))) }
      }
    }
    .frame(height: height)
  }
}

private struct Ring: View {
  let share: Double
  let width: CGFloat
  let colour: Color
  let back: Color

  var body: some View {
    ZStack {
      Circle().stroke(back, lineWidth: width)
      Circle().trim(from: 0, to: min(1, max(0, share))).stroke(colour, style: StrokeStyle(lineWidth: width, lineCap: .round)).rotationEffect(.degrees(-90))
    }
    .padding(width / 2)
  }
}

private extension Image {
  /// Also where the phone tints its widgets, the island keeps its paint.
  @ViewBuilder func painted() -> some View {
    if #available(iOSApplicationExtension 18.0, *) {
      resizable().widgetAccentedRenderingMode(.fullColor).scaledToFit()
    } else {
      resizable().scaledToFit()
    }
  }
}

// MARK: - what there is to show

struct DayEntry: TimelineEntry {
  let date: Date
  let face: Face? // nil: the app has not told of a day yet
  let island: UIImage?
}

private func islandPicture() -> UIImage? {
  Shared.folder.flatMap { UIImage(contentsOfFile: $0.appendingPathComponent("island.png").path) } ?? UIImage(named: "first-island")
}

struct DayProvider: TimelineProvider {
  /// For the gallery, where nothing of one's own is there yet.
  static let sample = Face(Today(
    v: 1, day: "2026-12-26", at: 0, steps: 6240, goal: 8000, gentle: false, evening: false,
    drawing: .init(id: "boulangerie", name: "La boulangerie", price: 5000, missing: 1800),
    words: ["unit": "pas", "of": "pas sur ", "still": "encore {n}\u{a0}pas", "short": "{name}\u{a0}: {n}"]), day: "2026-12-26")

  func placeholder(in context: Context) -> DayEntry { DayEntry(date: Date(), face: Self.sample, island: UIImage(named: "first-island")) }

  func getSnapshot(in context: Context, completion: @escaping (DayEntry) -> Void) {
    let now = Date()
    let face = Shared.read(Today.self, "today.json").map { Face($0, day: Numbers.day(now), seen: Shared.read(Seen.self, "read.json")) }
    completion(DayEntry(date: now, face: face ?? (context.isPreview ? Self.sample : nil), island: islandPicture()))
  }

  /// Now, and the empty day that begins at midnight: yesterday's number never stands under today.
  func getTimeline(in context: Context, completion: @escaping (Timeline<DayEntry>) -> Void) {
    let now = Date()
    let midnight = Calendar.current.startOfDay(for: Calendar.current.date(byAdding: .day, value: 1, to: now)!)
    let next = min(now.addingTimeInterval(15 * 60), midnight.addingTimeInterval(60))
    let picture = islandPicture()
    guard let today = Shared.read(Today.self, "today.json") else {
      return completion(Timeline(entries: [DayEntry(date: now, face: nil, island: picture)], policy: .after(next)))
    }
    let tell = { (answer: Answer?) in
      let day = Numbers.day(now)
      let face = Face(today, day: day, seen: Shared.read(Seen.self, "read.json"), answer: answer)
      if case .steps(let steps) = answer { Shared.keep(Seen(day: day, steps: steps, at: now.timeIntervalSince1970 * 1000)) }
      completion(Timeline(entries: [
        DayEntry(date: now, face: face, island: picture),
        DayEntry(date: midnight, face: Face(today, day: Numbers.day(midnight)), island: picture),
      ], policy: .after(next)))
    }
    if today.steps == nil { tell(nil) } else { askSteps(now, tell) }
  }
}

// MARK: - the home screen

private let openHome = URL(string: "bream://accueil")!
private let openIsland = URL(string: "bream://ile")!

private func sky(_ evening: Bool, wide: Bool) -> LinearGradient {
  let stops: [Gradient.Stop] = evening
    ? [.init(color: Color(0x3F4579), location: 0), .init(color: Color(0x8783B4), location: wide ? 0.25 : 0.34), .init(color: Color(0xDDD5EA), location: wide ? 0.46 : 0.62), .init(color: .white, location: wide ? 0.55 : 0.76)]
    : [.init(color: Color(0xD5E7F8), location: 0), .init(color: Color(0xEEF5FB), location: wide ? 0.45 : 0.6), .init(color: .white, location: wide ? 0.7 : 1)]
  // The drawing's « 100deg » across a card of 364 by 170.
  return LinearGradient(stops: stops, startPoint: wide ? UnitPoint(x: 0, y: 0.32) : .top, endPoint: wide ? UnitPoint(x: 1, y: 0.68) : .bottom)
}

private struct SmallDay: View {
  let entry: DayEntry

  var body: some View {
    GeometryReader { box in
      let k = box.size.height / 170
      VStack(spacing: 0) {
        if let island = entry.island { Image(uiImage: island).painted().frame(maxHeight: .infinity).accessibilityHidden(true) }
        if let face = entry.face { below(face, k) } else { Text("Bream").font(.figtree(15 * k, "Bold")).foregroundColor(.ink) }
      }
      .padding(.init(top: 7 * k, leading: 16 * k, bottom: 14 * k, trailing: 16 * k))
      .frame(width: box.size.width, height: box.size.height)
      .overlay(alignment: .topTrailing) {
        if let told = entry.face?.told, entry.face?.gentle == false {
          Text(told).font(.figtree(11 * k)).foregroundColor(entry.face!.today.evening ? .white : .soft).padding(9 * k)
        }
      }
    }
  }

  @ViewBuilder private func below(_ face: Face, _ k: CGFloat) -> some View {
    if !face.linked || face.gentle {
      Text(face.linked ? face.sentence : face.words["none"] ?? "")
        .font(.figtree(14 * k, "SemiBold")).foregroundColor(face.linked ? .ink : .soft)
        .multilineTextAlignment(.center).lineLimit(3).minimumScaleFactor(0.8).fixedSize(horizontal: false, vertical: true)
        .frame(maxWidth: .infinity)
    } else {
      VStack(alignment: .leading, spacing: 4 * k) {
        HStack(alignment: .firstTextBaseline, spacing: 5 * k) {
          Text(Numbers.whole(face.steps)).font(.figtree(28 * k, "Bold")).monospacedDigit().tracking(-0.8).foregroundColor(face.steps == nil ? .soft : .ink)
          Text(face.words["unit"] ?? "").font(.figtree(13 * k)).foregroundColor(.soft)
        }
        .lineLimit(1).minimumScaleFactor(0.6)
        if face.goal != nil { Track(share: face.share, height: 7 * k) }
      }
      .frame(maxWidth: .infinity, alignment: .leading)
      .accessibilityElement(children: .combine)
    }
  }
}

private struct MediumDay: View {
  let entry: DayEntry

  var body: some View {
    GeometryReader { box in
      let k = box.size.height / 170
      HStack(spacing: 14 * k) {
        Link(destination: openIsland) {
          VStack {
            if let island = entry.island { Image(uiImage: island).painted() }
          }
          .frame(width: 152 * k, height: 154 * k)
        }
        .accessibilityLabel("Bream")
        Group {
          if let face = entry.face { beside(face, k) } else { Text("Bream").font(.figtree(17 * k, "Bold")).foregroundColor(.ink) }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
      }
      .padding(.init(top: 8 * k, leading: 10 * k, bottom: 8 * k, trailing: 18 * k))
      .frame(width: box.size.width, height: box.size.height)
    }
  }

  @ViewBuilder private func beside(_ face: Face, _ k: CGFloat) -> some View {
    if !face.linked || face.gentle {
      Text(face.linked ? face.sentence : face.words["none"] ?? "")
        .font(.figtree(18 * k, "SemiBold")).foregroundColor(face.linked ? .ink : .soft).lineLimit(4).minimumScaleFactor(0.8)
    } else {
      VStack(alignment: .leading, spacing: 0) {
        Text(Numbers.whole(face.steps)).font(.figtree(38 * k, "Bold")).monospacedDigit().tracking(-1.2).foregroundColor(face.steps == nil ? .soft : .ink)
          .lineLimit(1).minimumScaleFactor(0.6)
        goalLine(face, k).font(.figtree(14 * k)).foregroundColor(.soft).lineLimit(1).minimumScaleFactor(0.7)
        if face.goal != nil { Track(share: face.share, height: 8 * k).padding(.top, 9 * k) }
        if let drawing = face.today.drawing {
          HStack(spacing: 8 * k) {
            Ring(share: face.painted, width: 3.6 * k, colour: .green, back: Color(0xDFE6DE)).frame(width: 20 * k, height: 20 * k)
            VStack(alignment: .leading, spacing: 0) {
              Text(drawing.name).font(.figtree(13.5 * k, "SemiBold")).foregroundColor(.ink)
              Text(face.left).font(.figtree(13.5 * k)).foregroundColor(.soft)
            }
            .lineLimit(1).minimumScaleFactor(0.75)
          }
          .padding(.top, 12 * k)
        }
      }
      .accessibilityElement(children: .combine)
    }
  }

  private func goalLine(_ face: Face, _ k: CGFloat) -> Text {
    var line = Text(face.goal == nil ? face.words["today"] ?? "" : face.words["of"] ?? "")
    if let goal = face.goal { line = line + Text(Numbers.whole(goal)).font(.figtree(14 * k, "SemiBold")).foregroundColor(.ink) }
    if let told = face.told { line = line + Text(" · \(told)") }
    return line
  }
}

// MARK: - the lock screen

private struct Circular: View {
  let face: Face?

  var body: some View {
    GeometryReader { box in
      let k = min(box.size.width, box.size.height) / 62
      ZStack {
        AccessoryWidgetBackground()
        if let face, face.linked, !face.gentle {
          Ring(share: face.share, width: 5.5 * k, colour: .white, back: .white.opacity(0.28)).padding(3 * k).widgetAccentable()
          VStack(spacing: 0) {
            Sign(name: "footprints", size: 17 * k)
            Text(Numbers.compact(face.steps)).font(.figtree(14 * k, "Bold")).monospacedDigit().lineLimit(1).minimumScaleFactor(0.7)
          }
          .padding(.horizontal, 10 * k)
        } else {
          Sign(name: "footprints", size: 26 * k)
        }
      }
    }
    .accessibilityElement(children: .ignore)
    .accessibilityLabel(spoken(face))
  }
}

private func spoken(_ face: Face?) -> String {
  guard let face else { return "Bream" }
  if !face.linked { return face.words["none"] ?? "" }
  return face.gentle ? face.sentence : "\(Numbers.whole(face.steps)) \(face.words["unit"] ?? "")"
}

private struct Rectangular: View {
  let face: Face?

  var body: some View {
    VStack(alignment: .leading, spacing: 4) {
      if let face, face.linked, !face.gentle {
        HStack(spacing: 5) {
          Sign(name: "footprints", size: 16)
          Text("\(Numbers.whole(face.steps))\u{a0}\(face.words["unit"] ?? "")").font(.figtree(19, "Bold")).monospacedDigit()
          if let told = face.told { Text(told).font(.figtree(12)) }
        }
        .lineLimit(1).minimumScaleFactor(0.7)
        if face.goal != nil {
          Track(share: face.share, height: 6, full: AnyShapeStyle(Color.white), rail: .white.opacity(0.28)).widgetAccentable()
        }
        if let short = face.short { Text(short).font(.figtree(13.5)).opacity(0.92).lineLimit(1).minimumScaleFactor(0.75) }
      } else {
        Sign(name: "footprints", size: 17)
        Text(face == nil ? "Bream" : spoken(face)).font(.figtree(14, "SemiBold")).lineLimit(2).minimumScaleFactor(0.8)
      }
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
  }
}

private struct Inline: View {
  let face: Face?

  var body: some View {
    if let face, face.linked, !face.gentle {
      Label { Text("\(Numbers.whole(face.steps))\u{a0}\(face.words["unit"] ?? "")\(face.told.map { " \($0)" } ?? "")") } icon: { Image("footprints") }
    } else {
      Text(spoken(face))
    }
  }
}

// MARK: - the widget

private struct DayView: View {
  @Environment(\.widgetFamily) private var family
  let entry: DayEntry

  var body: some View {
    Group {
      switch family {
      case .accessoryCircular: Circular(face: entry.face).ground(nil)
      case .accessoryRectangular: Rectangular(face: entry.face).ground(nil)
      case .accessoryInline: Inline(face: entry.face).ground(nil)
      case .systemMedium: MediumDay(entry: entry).ground(sky(entry.face?.today.evening ?? false, wide: true))
      default: SmallDay(entry: entry).ground(sky(entry.face?.today.evening ?? false, wide: false))
      }
    }
    .widgetURL(openHome)
    // Its letters grow with the phone's, as far as the card can hold them.
    .dynamicTypeSize(...DynamicTypeSize.xLarge)
  }
}

private extension View {
  /// iOS 17 wants the ground said apart from what stands on it; nil: none, as on the lock screen.
  @ViewBuilder func ground(_ sky: LinearGradient?) -> some View {
    if #available(iOSApplicationExtension 17.0, *) {
      containerBackground(for: .widget) { if let sky { sky } else { Color.clear } }
    } else if let sky {
      background(sky)
    } else {
      self
    }
  }
}

private extension WidgetConfiguration {
  /// The drawing has its own margins, and dark words need their ground wherever the widget stands.
  func edged() -> some WidgetConfiguration {
    if #available(iOSApplicationExtension 17.0, *) {
      return contentMarginsDisabled().containerBackgroundRemovable(false)
    } else {
      return self
    }
  }
}

struct DayWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "BreamDay", provider: DayProvider()) { DayView(entry: $0) }
      .configurationDisplayName("Bream")
      .description("Tes pas du jour et le dessin que tu peins.")
      .supportedFamilies([.systemSmall, .systemMedium, .accessoryCircular, .accessoryRectangular, .accessoryInline])
      .edged()
  }
}
