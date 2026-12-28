internal import BreamIsland
internal import Expo
import React
import ReactAppDependencyProvider

@main
class AppDelegate: ExpoAppDelegate, ExpoReactNativeFactoryProvider {
  var window: UIWindow?

  var reactNativeDelegate: ExpoReactNativeFactoryDelegate?
  var reactNativeFactory: RCTReactNativeFactory?

  public override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    let delegate = ReactNativeDelegate()
    let factory = ExpoReactNativeFactory(delegate: delegate)
    delegate.dependencyProvider = RCTAppDependencyProvider()

    reactNativeDelegate = delegate
    reactNativeFactory = factory

    // The window and React Native start in SceneDelegate.

    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }

  // Linking API
  public override func application(
    _ app: UIApplication,
    open url: URL,
    options: [UIApplication.OpenURLOptionsKey: Any] = [:]
  ) -> Bool {
    return super.application(app, open: url, options: options) || RCTLinkingManager.application(app, open: url, options: options)
  }

  // Universal Links
  public override func application(
    _ application: UIApplication,
    continue userActivity: NSUserActivity,
    restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void
  ) -> Bool {
    let result = RCTLinkingManager.application(application, continue: userActivity, restorationHandler: restorationHandler)
    return super.application(application, continue: userActivity, restorationHandler: restorationHandler) || result
  }
}

/// iOS 27 ends an app at once that has no scene delegate. Info.plist names this one.
class SceneDelegate: ExpoAppSceneDelegate {}

/// The clock is white where the app says that what is under it is dark: in the game and over an evening sky. In the game the bar at the
/// bottom also goes away while nobody touches the screen. React Native's StatusBar cannot do this here.
private class IslandController: UIViewController {
  private var asked = false // the first screen comes with its clock

  init() {
    super.init(nibName: nil, bundle: nil)
    NotificationCenter.default.addObserver(self, selector: #selector(look), name: BreamIslandView.screenChanged, object: nil)
  }

  required init?(coder: NSCoder) { nil }

  override var preferredStatusBarStyle: UIStatusBarStyle { BreamIslandView.wantsLightClock ? .lightContent : .darkContent }
  override var prefersHomeIndicatorAutoHidden: Bool { BreamIslandView.isInFront }

  @objc private func look() {
    UIView.animate(withDuration: asked ? 0.25 : 0) { self.setNeedsStatusBarAppearanceUpdate() }
    asked = true
    setNeedsUpdateOfHomeIndicatorAutoHidden()
  }
}

class ReactNativeDelegate: ExpoReactNativeFactoryDelegate {
  // Extension point for config-plugins

  /// The white of the launch screen, until the first screen is drawn on it.
  override func customize(_ rootView: UIView) {
    super.customize(rootView)
    rootView.backgroundColor = .white
  }

  override func createRootViewController() -> UIViewController { IslandController() }

  override func sourceURL(for bridge: RCTBridge) -> URL? {
    // needed to return the correct URL for expo-dev-client.
    bridge.bundleURL ?? bundleURL()
  }

  override func bundleURL() -> URL? {
#if DEBUG
    return RCTBundleURLProvider.sharedSettings().jsBundleURL(forBundleRoot: ".expo/.virtual-metro-entry")
#else
    return Bundle.main.url(forResource: "main", withExtension: "jsbundle")
#endif
  }
}
