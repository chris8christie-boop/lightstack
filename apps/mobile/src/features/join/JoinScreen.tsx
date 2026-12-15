/**
 * Joining (SPEC section 4, the prototype's #join): the welcome with the four features, then one step:
 * your name, a handle suggested from it, and the "I'm 16 or older" confirmation. Join Lightstack signs in
 * anonymously, runs the onboard step on the server (country and age), then join_lightstack makes the
 * profile and the member lands on the feed. The server decides the age status and the invite.
 */
import { isValidHandle, profileMessages, suggestHandle } from '@lightstack/core';
import * as Localization from 'expo-localization';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View, type TextInputInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useFeedback } from '@/components/feedback';
import { Button, Field, Switch, T } from '@/components/ui';
import { SeeField } from '@/features/feed/GenreChips';
import { Features, WelcomeMark } from '@/features/feed/Welcome';
import { offerAfterJoin } from '@/features/join/keep';
import { HANDLE_RULE, HANDLE_TAKEN } from '@/features/profile/EditProfileSheet';
import { errorCode, errorMessage } from '@/lib/errors';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { useLayout, useTheme } from '@/theme/theme';

/** What the onboard step can refuse, in plain words. */
const AGE_MESSAGES: Record<string, string> = {
  age_check_needed: 'You need to be 16 or older to join.',
  // Needs Chris: wording and what Australians see until the age check provider is in place (phase 3).
  age_check_unavailable: 'People in Australia need an age check to join, and it isn’t ready yet.',
  not_allowed: 'You can’t join Lightstack.',
};

const NO_INVITE = 'You need an invite to join. Open the invite link you were sent.';

/** The country signals the device can give: the device region and the phone locale. */
function signals() {
  const l = Localization.getLocales()[0];
  return { region: l?.regionCode ?? null, locale: l?.languageTag ?? null };
}

export function JoinScreen({ code }: { code: string | null }) {
  const { c } = useTheme();
  const { height } = useLayout();
  const insets = useSafeAreaInsets();
  const { toast } = useFeedback();
  const { uid, refresh } = useSession();
  const [name, setName] = useState('');
  const [handle, setHandle] = useState('');
  const [handleEdited, setHandleEdited] = useState(false);
  const [adult, setAdult] = useState(false);
  const [see, setSee] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const handleRef = useRef<TextInputInstance>(null);

  const shownHandle = handleEdited ? handle : suggestHandle(name);

  const join = async () => {
    if (busy) return;
    setErr('');
    const n = name.trim().slice(0, 60);
    if (!n) return setErr(profileMessages.noName);
    const h = shownHandle.trim().toLowerCase();
    if (!isValidHandle(h)) return setErr(HANDLE_RULE);
    if (!adult) return setErr(AGE_MESSAGES.age_check_needed!);
    setBusy(true);
    try {
      if (!uid) {
        const { error } = await supabase.auth.signInAnonymously();
        if (error) throw error;
      }
      const { data, error } = await supabase.functions.invoke<{ ok?: boolean; error?: string }>('onboard', {
        body: { age: 'declared', ...signals() },
      });
      if (error) throw error;
      if (!data?.ok) {
        setErr(AGE_MESSAGES[data?.error ?? ''] ?? errorMessage(null));
        return;
      }
      const { error: joinError } = await supabase.rpc('join_lightstack', { p_name: n, p_handle: h, p_code: code ?? undefined });
      if (joinError && joinError.message !== 'already_joined') throw joinError;
      // the genres for Everyone, saved to the account; no choice means All, which needs no row
      if (see.length) {
        const me = (await supabase.auth.getUser()).data.user?.id;
        if (me) await supabase.from('feed_prefs').upsert({ user_id: me, tab: 'everyone', genres: see });
      }
      await offerAfterJoin();
      await refresh();
      toast('Welcome to Lightstack');
    } catch (e) {
      const k = errorCode(e);
      if (k === 'handle_taken' || k === 'duplicate') {
        setErr(HANDLE_TAKEN);
        handleRef.current?.focus();
      } else if (k === 'invite_invalid' && !code) setErr(NO_INVITE);
      else setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.welcome, { paddingTop: insets.top + Math.min(90, Math.max(36, Math.round(height * 0.09))), paddingBottom: insets.bottom + 40 }]}
      >
        <WelcomeMark />
        <T size={15} tone="ink2" align="center" style={{ maxWidth: 300 }}>
          Photo sharing for photographers. Joining takes one step.
        </T>
        <Features />
        <View style={{ width: '100%' }}>
          <Field
            label="Your name"
            value={name}
            onChangeText={setName}
            maxLength={60}
            autoComplete="name"
            textContentType="name"
            returnKeyType="next"
            onSubmitEditing={() => handleRef.current?.focus()}
          />
          <Field
            ref={handleRef}
            label="Handle"
            value={shownHandle}
            onChangeText={t => {
              setHandleEdited(true);
              setHandle(t.toLowerCase().replace(/[^a-z0-9._]/g, '').slice(0, 30));
            }}
            maxLength={30}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="username-new"
            returnKeyType="go"
            onSubmitEditing={() => void join()}
            help={HANDLE_RULE}
          />
          <SeeField value={see} onChange={setSee} />
          <View style={[styles.age, { borderColor: c.sep }]}>
            <T size={16} style={{ flex: 1 }}>
              I’m 16 or older
            </T>
            <Switch value={adult} onValueChange={setAdult} label="I’m 16 or older" />
          </View>
          {err ? (
            <T size={14} style={{ color: c.red, marginBottom: 12 }} accessibilityRole="alert" accessibilityLiveRegion="polite">
              {err}
            </T>
          ) : null}
          <View style={styles.wact}>
            <Button label={busy ? 'Joining' : 'Join Lightstack'} kind="pri" size="lg" wide busy={busy} onPress={() => void join()} />
            <Button label="Sign in" kind="plain" size="lg" wide onPress={() => router.push('/sign-in')} />
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  welcome: { maxWidth: 460, width: '100%', alignSelf: 'center', alignItems: 'center', paddingHorizontal: 24 },
  age: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, marginBottom: 14 },
  wact: { gap: 8, width: '100%' },
});
