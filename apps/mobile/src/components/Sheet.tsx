/**
 * Sheets rise from the bottom on phones and sit in the centre from 700 pt (the prototype's .sheet and .panel).
 * They rise in 0.34 s with the ease out curve, close on the scrim, Escape and the Android back button,
 * and keep focus inside while open.
 */
import { type ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, FadeIn, ReduceMotion, Keyframe } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useLayout, useTheme } from '@/theme/theme';
import { MEDIUM, motion, radius, size } from '@/theme/tokens';

import { T } from './ui';

const ease = Easing.bezier(...motion.ease);

const rise = new Keyframe({
  0: { transform: [{ translateY: 56 }], opacity: 0.3 },
  100: { transform: [{ translateY: 0 }], opacity: 1, easing: ease },
})
  .duration(motion.sheetMs)
  .reduceMotion(ReduceMotion.System);

export type SheetProps = {
  visible: boolean;
  onClose: () => void;
  /** heading in the sticky header; leave out for a sheet without a header */
  title?: string;
  /** shown on the left of the header, e.g. Cancel */
  left?: ReactNode;
  /** shown on the right of the header, e.g. Done */
  right?: ReactNode;
  children: ReactNode;
  /** widest the centred panel gets on large screens */
  maxWidth?: number;
  /** render children without the scrolling body and padding, for sheets that lay out their own (comments) */
  bare?: boolean;
  /** fixed panel height for bare sheets, as a share of the screen */
  height?: number;
  panelStyle?: StyleProp<ViewStyle>;
  /** label for screen readers when there is no visible title */
  a11yLabel?: string;
  /** the grab handle at the top on phones (.handle) */
  handle?: boolean;
};

export function Sheet({
  visible,
  onClose,
  title,
  left,
  right,
  children,
  maxWidth = 600,
  bare,
  height,
  panelStyle,
  a11yLabel,
  handle,
}: SheetProps) {
  const { c } = useTheme();
  const { width, height: screenH } = useLayout();
  const insets = useSafeAreaInsets();
  const centred = width >= MEDIUM;
  const panelH = height ? Math.min(screenH * height, 760) : undefined;

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      {visible ? (
        <Animated.View
          entering={FadeIn.duration(180)}
          style={[styles.scrim, { backgroundColor: c.scrim }, centred ? styles.centre : styles.bottom]}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" accessible={false} />
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={[styles.kav, { maxWidth }, centred && { maxHeight: '92%' }]}
            pointerEvents="box-none"
          >
            <Animated.View
              entering={rise}
              accessibilityViewIsModal
              aria-modal
              role="dialog"
              aria-label={title ?? a11yLabel}
              style={[
                styles.panel,
                {
                  backgroundColor: c.elev,
                  maxHeight: centred ? '100%' : screenH * 0.94,
                  borderTopLeftRadius: centred ? radius.sheetWide : radius.sheet,
                  borderTopRightRadius: centred ? radius.sheetWide : radius.sheet,
                  borderBottomLeftRadius: centred ? radius.sheetWide : 0,
                  borderBottomRightRadius: centred ? radius.sheetWide : 0,
                },
                panelH ? { height: panelH } : null,
                centred && styles.panelShadow,
                panelStyle,
              ]}
            >
              {handle && !centred ? <View style={[styles.handle, { backgroundColor: c.ink3 }]} /> : null}
              {bare ? (
                children
              ) : (
                <>
                  {title || left || right ? (
                    <View style={[styles.sh, { backgroundColor: c.elev, borderBottomColor: c.sep }]}>
                      <View style={styles.shSide}>{left}</View>
                      <T variant="sheetTitle" align="center" numberOfLines={1} accessibilityRole="header">
                        {title ?? ''}
                      </T>
                      <View style={[styles.shSide, { alignItems: 'flex-end' }]}>{right}</View>
                    </View>
                  ) : null}
                  <ScrollView
                    keyboardShouldPersistTaps="handled"
                    contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 + (centred ? 0 : insets.bottom) }}
                    style={{ flexGrow: 0 }}
                  >
                    {children}
                  </ScrollView>
                </>
              )}
            </Animated.View>
          </KeyboardAvoidingView>
        </Animated.View>
      ) : null}
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1 },
  bottom: { justifyContent: 'flex-end', alignItems: 'center' },
  centre: { justifyContent: 'center', alignItems: 'center', padding: 24 },
  kav: { width: '100%' },
  panel: { width: '100%', overflow: 'hidden' },
  panelShadow: {
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 40,
    shadowOffset: { width: 0, height: 30 },
    elevation: 16,
  },
  sh: {
    height: size.sheetHeader,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  shSide: { flex: 1, alignItems: 'flex-start' },
  handle: { width: 38, height: 5, borderRadius: 3, marginTop: 8, alignSelf: 'center' },
});
