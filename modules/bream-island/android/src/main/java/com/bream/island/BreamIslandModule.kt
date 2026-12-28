package com.bream.island

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class BreamIslandModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("BreamIsland")

    View(BreamIslandView::class) {
      // What the page asks the app for: { data: JSON }. Saves and haptics do not come this far, the view does them itself.
      Events("onMessage")

      // Can the island be seen, in part or whole? The app keeps one island and shows or hides it.
      Prop("open") { view: BreamIslandView, open: Boolean? -> view.isOpen = open ?: false }

      // Is the game on the screen? Then it is touched.
      Prop("front") { view: BreamIslandView, front: Boolean? -> view.isFront = front ?: false }

      AsyncFunction("send") { view: BreamIslandView, json: String -> view.send(json) }

      OnViewDestroys { view: BreamIslandView -> view.end() }
    }
  }
}
