import ExpoModulesCore

public final class BreamIslandModule: Module {
  public func definition() -> ModuleDefinition {
    Name("BreamIsland")

    // Is what lies under the phone's clock dark? Said by the app from its first screen on, before there is an island.
    Function("clock") { (light: Bool) in
      DispatchQueue.main.async { BreamIslandView.wantsLightClock = light }
    }

    View(BreamIslandView.self) {
      // What the page asks the app for: { data: JSON }. Saves and haptics do not come this far, the view does them itself.
      Events("onMessage")

      // Is the game on the screen? The app keeps one island and says how much of it is seen.
      Prop("front") { (view: BreamIslandView, front: Bool?) in
        view.front = front ?? false
      }

      AsyncFunction("send") { (view: BreamIslandView, json: String) in
        view.send(json)
      }
    }
  }
}
