// The card of a walk that goes, on the lock screen and in the Dynamic Island. The app starts it and tells it the numbers
// (modules/bream-walk/ios/Walker.swift); the time counts here by itself.
import ActivityKit
import SwiftUI
import WidgetKit

private let openWalk = URL(string: "bream://marche")!
private let lit = Color(0x6FD28A) // green on the black of the island

struct WalkCard: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: BreamWalkAttributes.self) { context in
      LockCard(walk: context.attributes, state: context.state, stale: context.isStale)
        .activityBackgroundTint(Color.white.opacity(0.96))
        .activitySystemActionForegroundColor(.ink)
        .widgetURL(openWalk)
    } dynamicIsland: { context in
      let state = context.state
      let walk = context.attributes
      return DynamicIsland {
        DynamicIslandExpandedRegion(.leading) { Picture(side: 44) }
        DynamicIslandExpandedRegion(.trailing) {
          Time(state: state).font(.figtree(20, "SemiBold")).foregroundColor(lit).multilineTextAlignment(.trailing)
            .frame(maxWidth: 84, maxHeight: 44, alignment: .trailing)
        }
        DynamicIslandExpandedRegion(.center) {
          Text(note(walk, state, context.isStale) ?? walk.name ?? "").font(.figtree(14)).foregroundColor(.white.opacity(0.75)).lineLimit(1)
        }
        DynamicIslandExpandedRegion(.bottom) {
          if !walk.gentle, let steps = state.steps {
            VStack(alignment: .leading, spacing: 8) {
              HStack(alignment: .firstTextBaseline, spacing: 6) {
                count(steps, walk, size: 28, ink: .white, soft: .white.opacity(0.7))
                Spacer()
                Text(Numbers.far(state.metres)).font(.figtree(14, "SemiBold")).foregroundColor(.white)
              }
              if let target = walk.target { Track(share: Double(steps) / Double(max(1, target)), height: 7, full: AnyShapeStyle(lit), rail: .white.opacity(0.22)) }
            }
            .padding(.horizontal, 4)
          }
        }
      } compactLeading: {
        Sign(name: state.stopped == nil ? "person-simple-walk" : "pause", size: 19).foregroundColor(lit)
      } compactTrailing: {
        Group {
          if !walk.gentle, let steps = state.steps { Text(Numbers.whole(steps)).monospacedDigit() }
          else { Time(state: state).multilineTextAlignment(.trailing).frame(maxWidth: 52) }
        }
        .font(.figtree(15, "SemiBold")).foregroundColor(lit)
      } minimal: {
        Sign(name: state.stopped == nil ? "person-simple-walk" : "pause", size: 18).foregroundColor(lit)
      }
      .widgetURL(openWalk)
      .keylineTint(lit)
    }
  }
}

/// « En pause », or from when the steps are, where the app cannot go on telling: no place to keep it awake, or nothing for two minutes.
private func note(_ walk: BreamWalkAttributes, _ state: BreamWalkAttributes.ContentState, _ stale: Bool) -> String? {
  if state.stopped != nil { return walk.words["paused"] }
  if walk.gentle || state.steps == nil || (state.live && !stale) { return nil }
  return Numbers.at(state.told, walk.words)
}

/// The time of the walk, its pauses left out: it counts by itself, and stands while the walk is paused.
private struct Time: View {
  let state: BreamWalkAttributes.ContentState

  var body: some View {
    if let stopped = state.stopped {
      Text(Numbers.time(stopped)).monospacedDigit()
    } else {
      Text(timerInterval: state.since...state.since.addingTimeInterval(86_400), countsDown: false).monospacedDigit()
    }
  }
}

/// The drawing, as the app laid it beside the widgets' files.
private struct Picture: View {
  let side: CGFloat

  var body: some View {
    ZStack {
      LinearGradient(colors: [Color(0xD5E7F8), Color(0xF1F7FC)], startPoint: .top, endPoint: .bottom)
      if let picture = Shared.folder.flatMap({ UIImage(contentsOfFile: $0.appendingPathComponent("walk.png").path) }) {
        Image(uiImage: picture).resizable().scaledToFit().padding(side * 0.07)
      }
    }
    .frame(width: side, height: side)
    .clipShape(RoundedRectangle(cornerRadius: side * 0.24, style: .continuous))
    .accessibilityHidden(true)
  }
}

/// « 1 240 pas sur 2 140 »
private func count(_ steps: Int, _ walk: BreamWalkAttributes, size: CGFloat, ink: Color, soft: Color) -> some View {
  var line = Text(Numbers.whole(steps)).font(.figtree(size, "Bold")).foregroundColor(ink)
    + Text(" ").font(.figtree(14))
    + Text(walk.words[walk.target == nil ? "unit" : "of"] ?? "").font(.figtree(14)).foregroundColor(soft)
  if let target = walk.target { line = line + Text(Numbers.whole(target)).font(.figtree(14, "SemiBold")).foregroundColor(ink) }
  return line.monospacedDigit().lineLimit(1).minimumScaleFactor(0.6)
}

private struct LockCard: View {
  let walk: BreamWalkAttributes
  let state: BreamWalkAttributes.ContentState
  let stale: Bool // nothing was told of it for two minutes

  var body: some View {
    let steps = walk.gentle ? nil : state.steps
    let paused = state.stopped != nil
    HStack(spacing: 14) {
      Picture(side: 74)
      VStack(alignment: .leading, spacing: 0) {
        if let steps {
          count(steps, walk, size: 36, ink: .ink, soft: .soft)
          if let target = walk.target { Track(share: Double(steps) / Double(max(1, target))).padding(.top, 7) }
        } else {
          Time(state: state).font(.figtree(36, "Bold")).foregroundColor(.ink).lineLimit(1)
        }
        HStack(spacing: 14) {
          if steps != nil {
            HStack(spacing: 4) {
              Sign(name: "timer", size: 15).foregroundColor(Color(0x7359C0))
              // A timer takes all the width it can get: it is given that of its figures.
              Text(state.since.timeIntervalSinceNow < -3300 ? "0:00:00" : "00:00").monospacedDigit().hidden()
                .overlay(alignment: .leading) { Time(state: state).minimumScaleFactor(0.6) }
            }
            .layoutPriority(1)
          }
          if !walk.gentle && (state.metres > 0 || state.steps != nil) {
            HStack(spacing: 4) {
              Sign(name: "map-pin", size: 15).foregroundColor(Color(0x2F74C8))
              Text(Numbers.far(state.metres))
            }
            .layoutPriority(1)
          }
          if steps != nil || (!walk.gentle && (state.metres > 0 || state.steps != nil)) { Spacer(minLength: 0) }
          Text(note(walk, state, stale) ?? walk.name ?? "").font(.figtree(14, paused ? "SemiBold" : "Medium")).foregroundColor(paused ? .ink : .soft)
        }
        .font(.figtree(14, "SemiBold"))
        .foregroundColor(.ink)
        .lineLimit(1)
        .minimumScaleFactor(0.8)
        .padding(.top, 9)
      }
      .fixedSize(horizontal: false, vertical: true) // or its letters shrink to the height of the picture
      .frame(maxWidth: .infinity, alignment: .leading)
    }
    .padding(.init(top: 15, leading: 18, bottom: 17, trailing: 18))
    .dynamicTypeSize(...DynamicTypeSize.large)
    .accessibilityElement(children: .combine)
  }
}
