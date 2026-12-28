import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { Animated, Keyboard, KeyboardAvoidingView, PanResponder, ScrollView, StyleSheet, View } from 'react-native';

import { useComing } from '../look/calm';
import { Press } from '../look/Press';
import { HIGH, SIDE, WIDEST } from '../look/theme';
import { words } from '../words';
import type { Room } from './room';
import { shell } from './state';

const FAR = 900; // out of every phone

/** How high what stands in a sheet may be before the sheet scrolls it: for one that keeps its button in reach and scrolls the rest itself. */
export const sheetRoom = (room: Room) => room.height - room.head - 12 - 28 - room.foot - 14; // less the grip above and the air below

/** A small page from below, over everything. A touch beside it or a pull down puts it away. */
export function Sheet({ children, room }: { children: ReactNode | null; room: Room }) {
  const open = children !== null;
  const { away, there } = useComing(open);
  const pulled = useRef(new Animated.Value(0)).current;
  const last = useRef(children); // what is seen while it goes
  useEffect(() => { if (open) { last.current = children; pulled.setValue(0); } }, [open, children, pulled]);
  useEffect(() => { if (!open) Keyboard.dismiss(); }, [open]); // Android leaves the keys up when the field they served is gone

  const pull = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, { dx, dy }) => dy > 6 && dy > Math.abs(dx),
    onPanResponderMove: (_, { dy }) => pulled.setValue(Math.max(0, dy)),
    onPanResponderRelease: (_, { dy, vy }) => {
      if (dy > 90 || vy > 0.8) shell.sheet(null);
      else Animated.spring(pulled, { toValue: 0, useNativeDriver: true, bounciness: 0 }).start();
    },
    onPanResponderTerminate: () => { Animated.spring(pulled, { toValue: 0, useNativeDriver: true, bounciness: 0 }).start(); },
  }), [pulled]);

  if (!there) return null;
  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal pointerEvents={open ? 'auto' : 'none'}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.shade, { opacity: away.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]}>
        <Press knock={null} style={StyleSheet.absoluteFill} onPress={() => shell.sheet(null)} accessibilityLabel={words.close} />
      </Animated.View>
      <KeyboardAvoidingView behavior="padding" style={styles.low} pointerEvents="box-none">
        <Animated.View style={[styles.paper, { maxHeight: room.height - room.head - 12, transform: [{ translateY: Animated.add(away.interpolate({ inputRange: [0, 1], outputRange: [0, FAR] }), pulled) }] }]}>
          <View {...pull.panHandlers} style={styles.top}><View style={styles.grab} /></View>
          <ScrollView bounces={false} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={styles.body} contentContainerStyle={[styles.inside, { paddingBottom: room.foot + 14 }]}>
            {children ?? last.current}
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  shade: { backgroundColor: 'rgba(20, 30, 28, 0.36)' },
  low: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  paper: { width: '100%', maxWidth: WIDEST + 2 * SIDE, backgroundColor: '#ffffff', borderTopLeftRadius: 30, borderTopRightRadius: 30, boxShadow: HIGH },
  top: { height: 28, alignItems: 'center', paddingTop: 10 },
  grab: { width: 38, height: 5, borderRadius: 3, backgroundColor: '#dde2dc' },
  body: { flexGrow: 0 },
  inside: { paddingHorizontal: SIDE, gap: 10 },
});
