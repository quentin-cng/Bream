import { Image, StyleSheet, View } from 'react-native';

import { Sign, type IconName } from '../look/Sign';
import { Press } from '../look/Press';
import { T } from '../look/T';
import { C, FONT, gradient } from '../look/theme';
import { words } from '../words';
import type { Room } from './room';
import { shell, type PlaceKey } from './state';

export type Tab = { key: PlaceKey; name: string; icon: IconName };

/** The places, and in their middle, raised, the way onto the island. */
export function Bar({ tabs, place, room }: { tabs: Tab[]; place: PlaceKey; room: Room }) {
  const half = Math.ceil(tabs.length / 2);
  const tab = ({ key, name, icon }: Tab) => {
    const here = key === place;
    return (
      <Press key={key} knock="tick" accessibilityRole="tab" accessibilityLabel={name} accessibilityState={{ selected: here }} onPress={() => shell.go(key)} style={styles.tab}>
        <Sign of={icon} size={26} colour={here ? C.green : C.faint} />
        <T as="tiny" numberOfLines={1} maxFontSizeMultiplier={1.2} style={[styles.name, here && styles.here]}>{name}</T>
      </Press>
    );
  };
  return (
    <View accessibilityRole="tablist" style={[styles.bar, { height: room.bar }]}>
      {tabs.slice(0, half).map(tab)}
      {/* The picture stands out over the bar: a finger that moves a little up there has not left the button. */}
      <Press accessibilityLabel={words.bar.enter} onPress={shell.enter} pressRetentionOffset={{ top: 62, bottom: 30, left: 20, right: 20 }} style={styles.middle}>
        <View style={styles.island}>
          <Image source={require('../../assets/ui/icon-island.png')} fadeDuration={0} accessible={false} alt="" resizeMode="contain" style={styles.picture} />
        </View>
        <T as="tiny" numberOfLines={1} maxFontSizeMultiplier={1.2} style={[styles.name, styles.dark]}>{words.bar.island}</T>
      </Press>
      {tabs.slice(half).map(tab)}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', backgroundColor: '#ffffff', borderTopWidth: 1, borderColor: '#eceee9', paddingHorizontal: 6, paddingTop: 8 },
  tab: { flex: 1, alignItems: 'center', gap: 2 },
  name: { fontFamily: FONT.strong, fontSize: 12, lineHeight: 15, color: C.faint },
  here: { color: C.steps.words },
  dark: { color: C.ink },
  middle: { flex: 1.2, alignItems: 'center', paddingTop: 28 },
  island: {
    position: 'absolute', top: -42, width: 68, height: 68, borderRadius: 34, borderWidth: 4, borderColor: '#ffffff', backgroundColor: '#bfdef7', overflow: 'visible',
    alignItems: 'center', justifyContent: 'center', boxShadow: '0px 6px 18px rgba(30, 60, 90, 0.2)', ...gradient('linear-gradient(#9ccbf3, #ddeefb)'),
  },
  picture: { width: 56, height: 56 },
});
