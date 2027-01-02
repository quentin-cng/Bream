import ExpoModulesCore
import ImageIO
import PhotosUI
import UniformTypeIdentifiers
import UserNotifications
import WidgetKit

private struct SharedFile: Record {
  @Field var name: String = ""
  @Field var base64: String?
  @Field var text: String?
  @Field var file: String? // where it lies already; it is taken from there
}

private struct Reminder: Record {
  @Field var id: String = ""
  @Field var at: Double = 0 // milliseconds since 1970
  @Field var title: String = ""
  @Field var text: String = ""
}

public final class BreamPhoneModule: Module {
  private lazy var knocks = Knocks() // made and used on the main queue only
  private var sharing = false // main queue
  private var picker: Picker? // main queue; the sheet holds its delegate only weakly
  private var observer: NSObjectProtocol?

  public func definition() -> ModuleDefinition {
    Name("BreamPhone")

    Events("onRemind")

    OnStartObserving {
      self.observer = NotificationCenter.default.addObserver(forName: BreamPhoneAppDelegate.touched, object: nil, queue: .main) { [weak self] _ in
        self?.sendEvent("onRemind")
      }
    }

    OnStopObserving {
      if let observer = self.observer { NotificationCenter.default.removeObserver(observer) }
      self.observer = nil
    }

    // What Health says may not go into iCloud (App Review 5.1.3): a folder that no backup takes along, made and marked when it is asked
    // for. nil when it cannot be: then the app keeps everything in its documents.
    Function("privateFolder") { () -> String? in
      var folder = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("private", isDirectory: true)
      var values = URLResourceValues()
      values.isExcludedFromBackup = true
      do {
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        try folder.setResourceValues(values)
      } catch {
        NSLog("Bream could not set its folder apart: %@", error.localizedDescription)
        return nil
      }
      return folder.absoluteString
    }

    // What the widgets show (ios/BreamWidget): today.json, and beside it the island and the drawing that is painted, made small. island
    // nil: the one that is there stays. drawing nil: nothing is painted. Out of the backup, as what Health says must be.
    AsyncFunction("today") { (json: String, island: String?, drawing: String?) in
      guard var folder = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: "group.com.bream.app")?
        .appendingPathComponent("widget", isDirectory: true) else {
        throw Exception(name: "BreamWidget", description: "This build has no app group")
      }
      var values = URLResourceValues()
      values.isExcludedFromBackup = true
      try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
      try folder.setResourceValues(values)
      // A widget reads them on a locked phone too.
      let write = { (data: Data, name: String) in try data.write(to: folder.appendingPathComponent(name), options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication]) }
      if let island, let small = Self.small(island, wide: 600) { try write(small, "island.png") }
      if let drawing, let small = Self.small(drawing, wide: 240) { try write(small, "drawing.png") }
      else { try? FileManager.default.removeItem(at: folder.appendingPathComponent("drawing.png")) }
      try write(Data(json.utf8), "today.json")
      WidgetCenter.shared.reloadAllTimelines()
    }

    // 'light' under a button, 'tick' for one step of a choice, 'done' when something is achieved. A phone that cannot knock stays silent.
    Function("feel") { (kind: String) in
      DispatchQueue.main.async { self.knocks.play(kind) }
    }

    // Resolves true when the files went somewhere, false when the sheet was closed without that.
    AsyncFunction("share") { (files: [SharedFile], promise: Promise) in
      guard !self.sharing, let host = self.appContext?.utilities?.currentViewController() else {
        promise.resolve(false)
        return
      }
      let folder = FileManager.default.temporaryDirectory.appendingPathComponent("bream-share", isDirectory: true)
      let urls: [URL]
      do {
        try? FileManager.default.removeItem(at: folder) // left over when the app was ended under an open sheet
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        urls = try files.map { file in
          let url = folder.appendingPathComponent(file.name)
          if let made = file.file {
            try FileManager.default.moveItem(at: URL(fileURLWithPath: made), to: url)
            return url
          }
          guard let data = file.base64.map({ Data(base64Encoded: $0) }) ?? file.text.map({ Data($0.utf8) }) else {
            throw Exception(name: "BreamShare", description: "\(file.name) has no content")
          }
          try data.write(to: url)
          return url
        }
      } catch {
        promise.reject(error)
        return
      }
      let sheet = UIActivityViewController(activityItems: urls, applicationActivities: nil)
      sheet.excludedActivityTypes = [.assignToContact]
      // An iPad shows the sheet as a bubble and must be told where it comes from.
      sheet.popoverPresentationController?.sourceView = host.view
      sheet.popoverPresentationController?.sourceRect = CGRect(x: host.view.bounds.midX, y: host.view.bounds.maxY, width: 0, height: 0)
      var over = false
      let end = { (sent: Bool) in
        if over { return }
        over = true
        self.sharing = false
        try? FileManager.default.removeItem(at: folder)
        promise.resolve(sent)
      }
      sheet.completionWithItemsHandler = { activity, completed, _, _ in
        if completed || activity == nil { return end(completed) }
        // What was chosen was given up again: the sheet may still be there.
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.6) {
          if sheet.presentingViewController == nil { end(false) }
        }
      }
      self.sharing = true
      host.present(sheet, animated: true)
    }.runOnQueue(.main)

    // One picture of the library as a data: address, or nil. The system's picker shows the library itself: no permission is needed.
    AsyncFunction("pick") { (promise: Promise) in
      guard self.picker == nil, let host = self.appContext?.utilities?.currentViewController() else {
        promise.resolve(nil)
        return
      }
      var configuration = PHPickerConfiguration()
      configuration.filter = .images
      configuration.preferredAssetRepresentationMode = .current
      let picker = Picker(promise) { [weak self] in self?.picker = nil }
      let sheet = PHPickerViewController(configuration: configuration)
      sheet.delegate = picker
      sheet.presentationController?.delegate = picker
      self.picker = picker
      host.present(sheet, animated: true)
    }.runOnQueue(.main)

    AsyncFunction("mayRemind") { (promise: Promise) in
      UNUserNotificationCenter.current().getNotificationSettings { settings in
        switch settings.authorizationStatus {
        case .notDetermined: promise.resolve("new")
        case .denied: promise.resolve("no")
        default: promise.resolve("yes")
        }
      }
    }

    // Banners only: no sound and no number on the icon.
    AsyncFunction("askToRemind") { (promise: Promise) in
      UNUserNotificationCenter.current().requestAuthorization(options: [.alert]) { granted, error in
        if let error { NSLog("Bream could not ask to send reminders: %@", error.localizedDescription) }
        promise.resolve(granted ? "yes" : "no")
      }
    }

    // Replaces everything that was planned. The time is the one on the wall: it stays 18 h 00 in another time zone.
    AsyncFunction("plan") { (list: [Reminder], promise: Promise) in
      let center = UNUserNotificationCenter.current()
      center.removeAllPendingNotificationRequests()
      let group = DispatchGroup()
      for reminder in list {
        let content = UNMutableNotificationContent()
        content.title = reminder.title
        content.body = reminder.text
        let when = Calendar.current.dateComponents([.year, .month, .day, .hour, .minute], from: Date(timeIntervalSince1970: reminder.at / 1000))
        group.enter()
        center.add(UNNotificationRequest(identifier: reminder.id, content: content, trigger: UNCalendarNotificationTrigger(dateMatching: when, repeats: false))) { error in
          if let error { NSLog("Bream could not plan a reminder: %@", error.localizedDescription) }
          group.leave()
        }
      }
      group.notify(queue: .main) { promise.resolve() }
    }
  }

  /// A picture of the app (a file, or in a build for developers an address of Metro) as a PNG at most so wide, its ground see-through.
  private static func small(_ address: String, wide: CGFloat) -> Data? {
    guard let url = URL(string: address), let data = try? Data(contentsOf: url), let source = CGImageSourceCreateWithData(data as CFData, nil),
          let size = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [CFString: Any],
          let width = size[kCGImagePropertyPixelWidth] as? CGFloat, let height = size[kCGImagePropertyPixelHeight] as? CGFloat else { return nil }
    let wanted = [
      kCGImageSourceCreateThumbnailFromImageAlways: true,
      kCGImageSourceThumbnailMaxPixelSize: wide * max(1, height / width), // the measure is that of the long side
    ] as CFDictionary
    return CGImageSourceCreateThumbnailAtIndex(source, 0, wanted).flatMap { UIImage(cgImage: $0).pngData() }
  }
}

/// Generators that are kept ready, so that a knock comes with the touch and not after it.
private final class Knocks {
  private let light = UIImpactFeedbackGenerator(style: .light)
  private let tick = UISelectionFeedbackGenerator()
  private let done = UINotificationFeedbackGenerator()

  init() {
    light.prepare()
    tick.prepare()
    done.prepare()
  }

  func play(_ kind: String) {
    switch kind {
    case "light":
      light.impactOccurred()
      light.prepare()
    case "tick":
      tick.selectionChanged()
      tick.prepare()
    case "done":
      done.notificationOccurred(.success)
      done.prepare()
    default:
      break
    }
  }
}

/// Answers for one opening of the picture picker, once: with the picture, or with nil when it was closed.
private final class Picker: NSObject, PHPickerViewControllerDelegate, UIAdaptivePresentationControllerDelegate {
  private let promise: Promise
  private let closed: () -> Void
  private var answered = false

  init(_ promise: Promise, closed: @escaping () -> Void) {
    self.promise = promise
    self.closed = closed
  }

  func picker(_ picker: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
    if answered { return }
    answered = true
    picker.dismiss(animated: true)
    guard let chosen = results.first?.itemProvider else { return finish(nil) }
    chosen.loadDataRepresentation(forTypeIdentifier: UTType.image.identifier) { data, error in
      let address = data.flatMap(Self.address)
      DispatchQueue.main.async {
        if let address {
          self.finish(address)
        } else {
          self.closed()
          self.promise.reject("ERR_PICK", error?.localizedDescription ?? "The picture could not be read.")
        }
      }
    }
  }

  // Pulled down with a finger.
  func presentationControllerDidDismiss(_ presentationController: UIPresentationController) {
    if answered { return }
    answered = true
    finish(nil)
  }

  private func finish(_ address: String?) {
    closed()
    promise.resolve(address)
  }

  /// A JPEG of at most 1 600 pixels the long side, turned the way the camera was held, on white where it was see-through.
  private static func address(_ data: Data) -> String? {
    let wanted = [
      kCGImageSourceCreateThumbnailFromImageAlways: true,
      kCGImageSourceCreateThumbnailWithTransform: true,
      kCGImageSourceThumbnailMaxPixelSize: 1600, // never made larger than it is
    ] as CFDictionary
    guard let source = CGImageSourceCreateWithData(data as CFData, nil),
          let image = CGImageSourceCreateThumbnailAtIndex(source, 0, wanted) else { return nil }
    let size = CGSize(width: image.width, height: image.height)
    let format = UIGraphicsImageRendererFormat()
    format.scale = 1
    format.opaque = true
    let jpeg = UIGraphicsImageRenderer(size: size, format: format).jpegData(withCompressionQuality: 0.9) { context in
      UIColor.white.setFill()
      context.fill(CGRect(origin: .zero, size: size))
      UIImage(cgImage: image).draw(at: .zero)
    }
    return "data:image/jpeg;base64," + jpeg.base64EncodedString()
  }
}
