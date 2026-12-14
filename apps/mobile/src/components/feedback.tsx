/**
 * Toasts and the confirm dialog, as the prototype's #toast and #dlg.
 * A toast lasts 3.2 s, or 8 s when it offers an action such as Undo.
 * On phones the confirm is the system alert and the toast sits in a window overlay, so both show
 * above sheets and full screen views; the web uses the prototype's dialog.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Alert, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FullWindowOverlay } from 'react-native-screens';

import { useLayout, useTheme } from '@/theme/theme';
import { radius, size } from '@/theme/tokens';

import { Press, T } from './ui';

type ToastOptions = { action?: string; onAction?: () => void; onExpire?: () => void };
type ConfirmOptions = { title: string; body?: string; yes?: string };

type Feedback = {
  toast: (text: string, opts?: ToastOptions) => void;
  confirm: (opts: ConfirmOptions) => Promise<boolean>;
};

const FeedbackContext = createContext<Feedback | null>(null);

type ToastState = { id: number; text: string } & ToastOptions;
type DialogState = ConfirmOptions & { resolve: (v: boolean) => void };

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toastState, setToast] = useState<ToastState | null>(null);
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const expire = useRef<(() => void) | null>(null);
  const seq = useRef(0);

  const finish = useCallback((runExpire: boolean) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const f = expire.current;
    expire.current = null;
    setToast(null);
    if (runExpire && f) f();
  }, []);

  const toast = useCallback(
    (text: string, opts: ToastOptions = {}) => {
      // a new toast lets the previous one finish its work first, like Undo expiring
      const prev = expire.current;
      expire.current = null;
      if (prev) prev();
      if (timer.current) clearTimeout(timer.current);
      seq.current += 1;
      expire.current = opts.onExpire ?? null;
      setToast({ id: seq.current, text, ...opts });
      AccessibilityInfo.announceForAccessibility?.(text);
      timer.current = setTimeout(() => finish(true), opts.action ? 8000 : 3200);
    },
    [finish],
  );

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const confirm = useCallback(
    (opts: ConfirmOptions) =>
      new Promise<boolean>(resolve => {
        if (Platform.OS === 'web') {
          setDialog({ ...opts, resolve });
          return;
        }
        let done = false;
        const end = (v: boolean) => {
          if (done) return;
          done = true;
          resolve(v);
        };
        Alert.alert(
          opts.title,
          opts.body,
          [
            { text: 'Cancel', style: 'cancel', onPress: () => end(false) },
            { text: opts.yes ?? 'Confirm', style: 'destructive', onPress: () => end(true) },
          ],
          { cancelable: true, onDismiss: () => end(false) },
        );
      }),
    [],
  );

  const value = useMemo(() => ({ toast, confirm }), [toast, confirm]);

  return (
    <FeedbackContext.Provider value={value}>
      {children}
      {toastState ? (
        <Toast
          key={toastState.id}
          state={toastState}
          onAction={() => {
            const a = toastState.onAction;
            expire.current = null;
            finish(false);
            a?.();
          }}
        />
      ) : null}
      <ConfirmDialog
        state={dialog}
        onDone={v => {
          dialog?.resolve(v);
          setDialog(null);
        }}
      />
    </FeedbackContext.Provider>
  );
}

function Toast(props: { state: ToastState; onAction: () => void }) {
  if (Platform.OS === 'ios') {
    return (
      <FullWindowOverlay>
        <ToastBody {...props} />
      </FullWindowOverlay>
    );
  }
  return <ToastBody {...props} />;
}

function ToastBody({ state, onAction }: { state: ToastState; onAction: () => void }) {
  const { c } = useTheme();
  const { wide } = useLayout();
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, styles.toastHost]}>
      <Animated.View
        entering={FadeInDown.duration(300)}
        exiting={FadeOut.duration(200)}
        accessibilityRole={Platform.OS === 'web' ? ('status' as never) : undefined}
        accessibilityLiveRegion="polite"
        style={[
          styles.toast,
          {
            backgroundColor: c.toastBg,
            bottom: wide ? 28 : 84 + insets.bottom,
            marginLeft: wide ? size.sideBar : 0,
          },
        ]}
      >
        <T size={14} weight="500" style={{ color: c.toastInk, paddingRight: 10, flexShrink: 1 }}>
          {state.text}
        </T>
        {state.action ? (
          <Press label={state.action} onPress={onAction} style={styles.toastBtn}>
            <T size={14} weight="700" tone="tint">
              {state.action}
            </T>
          </Press>
        ) : null}
      </Animated.View>
    </View>
  );
}

function ConfirmDialog({ state, onDone }: { state: DialogState | null; onDone: (v: boolean) => void }) {
  const { c } = useTheme();
  return (
    <Modal visible={!!state} transparent animationType="none" onRequestClose={() => onDone(false)} statusBarTranslucent>
      {state ? (
        <Animated.View entering={FadeIn.duration(160)} style={[styles.dlg, { backgroundColor: c.scrim }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => onDone(false)} accessibilityLabel="Cancel" />
          <Animated.View
            entering={ZoomIn.duration(220)}
            accessibilityRole="alert"
            accessibilityViewIsModal
            style={[styles.dp, { backgroundColor: c.elev }]}
          >
            <T size={17} weight="700" align="center" style={{ paddingTop: 22, paddingHorizontal: 16, paddingBottom: 4 }} accessibilityRole="header">
              {state.title}
            </T>
            {state.body ? (
              <T size={14} tone="ink2" align="center" lh={20} style={{ paddingTop: 2, paddingHorizontal: 18, paddingBottom: 20 }}>
                {state.body}
              </T>
            ) : (
              <View style={{ height: 16 }} />
            )}
            <View style={{ borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.sep }}>
              <Press label={state.yes ?? 'Confirm'} onPress={() => onDone(true)} style={styles.dbtn}>
                <T size={15} weight="700" tone="red">
                  {state.yes ?? 'Confirm'}
                </T>
              </Press>
              <Press
                label="Cancel"
                onPress={() => onDone(false)}
                style={[styles.dbtn, { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.sep }]}
              >
                <T size={15}>Cancel</T>
              </Press>
            </View>
          </Animated.View>
        </Animated.View>
      ) : null}
    </Modal>
  );
}

export function useFeedback(): Feedback {
  const v = useContext(FeedbackContext);
  if (!v) throw new Error('useFeedback needs FeedbackProvider');
  return v;
}

const styles = StyleSheet.create({
  toastHost: { alignItems: 'center', zIndex: 70 },
  toast: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingLeft: 16,
    paddingRight: 6,
    borderRadius: radius.card,
    maxWidth: '92%',
    shadowColor: '#000',
    shadowOpacity: 0.22,
    shadowRadius: 15,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
  toastBtn: { height: 44, paddingHorizontal: 10, justifyContent: 'center' },
  dlg: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  dp: {
    width: '100%',
    maxWidth: 300,
    borderRadius: 14,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.28,
    shadowRadius: 35,
    shadowOffset: { width: 0, height: 24 },
    elevation: 12,
  },
  dbtn: { height: 48, alignItems: 'center', justifyContent: 'center' },
});
