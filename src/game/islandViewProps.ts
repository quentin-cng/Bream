// The one shape of the island's view on every platform (IslandView.tsx, IslandView.web.tsx). It is clear where the page draws nothing.
import type { Ref } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

export type IslandHandle = { tell(message: object): void };

export type IslandViewProps = {
  ref?: Ref<IslandHandle>;
  open: boolean; // it can be seen, alone or as the game
  front: boolean; // the game is on the screen: it is touched, and the phone's own bar at the bottom goes away
  hear(message: { type: string; [key: string]: unknown }): void; // what the page says, and on a phone { type: 'gone' } of the view: the page was ended
  style?: StyleProp<ViewStyle>;
};
