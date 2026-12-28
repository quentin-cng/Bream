import ExpoModulesCore
import UserNotifications

/// Hears a touch on a reminder. It must be there before the app has finished launching, so it cannot be the module.
public class BreamPhoneAppDelegate: ExpoAppDelegateSubscriber, UNUserNotificationCenterDelegate {
  static let touched = Notification.Name("BreamReminderTouched")

  public func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
    UNUserNotificationCenter.current().delegate = self
    return true
  }

  // A touch that starts the app is not passed on: it opens on Aujourd’hui anyway.
  public func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse,
                                     withCompletionHandler completionHandler: @escaping () -> Void) {
    if response.actionIdentifier == UNNotificationDefaultActionIdentifier {
      NotificationCenter.default.post(name: Self.touched, object: nil)
    }
    completionHandler()
  }
}
