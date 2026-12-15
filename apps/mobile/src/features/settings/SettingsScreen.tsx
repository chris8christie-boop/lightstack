/**
 * Settings (SPEC section 5.13), the phase 1 part: Keep your account, Handle, Your feed (the genres Everyone shows), the public profile page,
 * Appearance and Sign out. Notifications and Blocked accounts arrive with push and blocking (phase 2);
 * Download my data and Delete account with their server functions (phase 2); the guidelines, terms and
 * privacy pages with the legal work (phase 3).
 */
import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useFeedPrefs, useSetFeedPrefs } from '@/api/feedPrefs';
import { saveProfile } from '@/api/profile';
import { useFeedback } from '@/components/feedback';
import { Icon } from '@/components/icons';
import { Press, Switch, T } from '@/components/ui';
import { errorMessage } from '@/lib/errors';
import { goBack } from '@/lib/nav';
import { meKey, useMe } from '@/lib/session';
import { useLayout, useTheme, type AppearancePref } from '@/theme/theme';

import { SeeField } from '../feed/GenreChips';

import { KEEP_LEDE } from '../join/KeepAccountSheet';
import { useSheets } from '../sheets/context';

const APPEARANCE: { key: AppearancePref; label: string }[] = [
  { key: 'system', label: 'System' },
  { key: 'light', label: 'Light' },
  { key: 'dark', label: 'Dark' },
];

export function SettingsScreen() {
  const { c, pref, setPref } = useTheme();
  const { wide } = useLayout();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const { toast, confirm } = useFeedback();
  const { uid, profile, email, signOut } = useMe();
  const sheets = useSheets();
  const [publicPage, setPublicPage] = useState(profile.public_page);
  const prefs = useFeedPrefs(uid);
  const setPrefs = useSetFeedPrefs(uid);

  const togglePublic = async (on: boolean) => {
    setPublicPage(on);
    try {
      const saved = await saveProfile(uid, { public_page: on });
      qc.setQueryData(meKey(uid), (old: { profile: unknown; roles: unknown } | undefined) => (old ? { ...old, profile: saved } : old));
    } catch (e) {
      setPublicPage(!on);
      toast(errorMessage(e));
    }
  };

  const leave = async () => {
    const go = async () => {
      await signOut();
      router.replace('/welcome');
    };
    const body = email
      ? 'Sign in again with ' + email + '.'
      : 'This account has no email yet, so you won’t be able to get back into it after signing out. Add an email first.';
    if (await confirm({ title: 'Sign out?', body, yes: 'Sign out' })) await go();
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={[styles.top, { paddingTop: wide ? 16 : insets.top, borderBottomColor: wide ? 'transparent' : c.sep }]}>
        <Press label="Back" onPress={goBack} style={styles.back} hitSlop={6}>
          <Icon name="left" size={24} />
          <T size={16} weight="600">
            Back
          </T>
        </Press>
        <T size={16} weight="700" accessibilityRole="header" style={styles.title}>
          Settings
        </T>
      </View>
      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 48 }]}>
        <Group title="Account">
          <Row
            icon="lock"
            label="Keep your account"
            detail={email ?? KEEP_LEDE}
            onPress={email ? undefined : () => sheets.open({ kind: 'keep' })}
            done={!!email}
          />
          <Row icon="person" label="Handle" detail={'@' + profile.handle} onPress={() => sheets.open({ kind: 'profile' })} />
        </Group>

        <Group title="Your feed">
          <SeeField value={prefs.data?.genres ?? []} onChange={g => setPrefs({ genres: g }).catch(e => toast(errorMessage(e)))} />
        </Group>

        <Group title="Profile">
          <View style={[styles.row, { borderBottomColor: c.sep }]}>
            <Icon name="share" size={22} />
            <View style={{ flex: 1 }}>
              <T size={16}>Public profile page</T>
              <T size={13} tone="ink2" lh={18}>
                Anyone can see your profile and posts on the Lightstack website.
              </T>
            </View>
            <Switch value={publicPage} onValueChange={v => void togglePublic(v)} label="Public profile page" />
          </View>
        </Group>

        <Group title="Appearance">
          <View style={[styles.seg, { backgroundColor: c.fill }]} accessibilityRole="radiogroup" accessibilityLabel="Appearance">
            {APPEARANCE.map(a => {
              const on = pref === a.key;
              return (
                <Press
                  key={a.key}
                  label={a.label}
                  role="radio"
                  accessibilityState={{ checked: on }}
                  onPress={() => setPref(a.key)}
                  style={[styles.segBtn, on && { backgroundColor: c.elev, ...styles.segOn }]}
                >
                  <T size={14} weight={on ? '700' : '500'} tone={on ? 'ink' : 'ink2'}>
                    {a.label}
                  </T>
                </Press>
              );
            })}
          </View>
        </Group>

        <Group>
          <Press label="Sign out" onPress={() => void leave()} style={[styles.row, { borderBottomColor: c.sep }]}>
            <T size={16} style={{ color: c.red }}>
              Sign out
            </T>
          </Press>
        </Group>
      </ScrollView>
    </View>
  );
}

function Group({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <View style={{ marginTop: 22 }}>
      {title ? (
        <T size={13} weight="600" tone="ink2" style={{ paddingHorizontal: 2, marginBottom: 4 }}>
          {title}
        </T>
      ) : null}
      {children}
    </View>
  );
}

function Row({
  icon,
  label,
  detail,
  onPress,
  done,
}: {
  icon: 'lock' | 'person';
  label: string;
  detail: string;
  onPress?: () => void;
  done?: boolean;
}) {
  const { c } = useTheme();
  const inner = (
    <>
      <Icon name={icon} size={22} />
      <View style={{ flex: 1 }}>
        <T size={16}>{label}</T>
        <T size={13} tone="ink2" lh={18} numberOfLines={2}>
          {detail}
        </T>
      </View>
      {done ? <Icon name="check" size={20} color={c.green} /> : onPress ? <Icon name="chevR" size={18} color={c.ink3} /> : null}
    </>
  );
  if (!onPress) {
    return (
      <View style={[styles.row, { borderBottomColor: c.sep }]} accessible accessibilityLabel={label + ', ' + detail}>
        {inner}
      </View>
    );
  }
  return (
    <Press label={label} onPress={onPress} style={[styles.row, { borderBottomColor: c.sep }]}>
      {inner}
    </Press>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', height: undefined, minHeight: 52, paddingHorizontal: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  back: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 44, paddingHorizontal: 6, zIndex: 1 },
  title: { position: 'absolute', left: 0, right: 0, bottom: 15, textAlign: 'center' },
  body: { width: '100%', maxWidth: 600, alignSelf: 'center', paddingHorizontal: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  seg: { flexDirection: 'row', borderRadius: 10, padding: 3, marginTop: 6 },
  segBtn: { flex: 1, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
  segOn: { shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
});
