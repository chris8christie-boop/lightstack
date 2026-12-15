/**
 * Signing in on another device (SPEC section 4) with an email code. Apple and Google follow once their
 * developer accounts are set up (STATUS.md, Needs Chris); on iOS, Sign in with Apple has to be offered
 * whenever Google is (App Store guideline 4.8).
 */
import { isValidEmail } from '@lightstack/core';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View, type TextInputInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icons';
import { Button, Field, Press, T } from '@/components/ui';
import { Wordmark } from '@/components/wordmark';
import { errorCode, errorMessage } from '@/lib/errors';
import { useSession } from '@/lib/session';
import { emailRedirect, supabase } from '@/lib/supabase';
import { useTheme } from '@/theme/theme';
import { track } from '@/theme/tokens';

const NO_ACCOUNT = 'There’s no account with that email. Join with your invite link first.';
const BAD_CODE = 'That code is wrong or too old. Check your latest email, or get a new code.';

function message(e: unknown): string {
  const m = (e as { message?: string; code?: string } | null)?.message ?? '';
  const code = (e as { code?: string } | null)?.code ?? '';
  if (code === 'otp_disabled' || /signups not allowed/i.test(m)) return NO_ACCOUNT;
  if (code === 'otp_expired' || /expired|invalid/i.test(m)) return BAD_CODE;
  return errorCode(e) === 'unknown' ? 'Something went wrong. Try again.' : errorMessage(e);
}

export function SignInScreen() {
  const { c } = useTheme();
  const { refresh } = useSession();
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const codeRef = useRef<TextInputInstance>(null);

  const send = async () => {
    if (busy) return;
    const e = email.trim().toLowerCase();
    if (!isValidEmail(e)) return setErr('That email address doesn’t look right.');
    setErr('');
    setBusy(true);
    try {
      const { error } = await supabase.auth.signInWithOtp({ email: e, options: { shouldCreateUser: false, emailRedirectTo: emailRedirect() } });
      if (error) throw error;
      setSentTo(e);
      setCode('');
      setTimeout(() => codeRef.current?.focus(), 50);
    } catch (x) {
      setErr(message(x));
    } finally {
      setBusy(false);
    }
  };

  // Tapping the link in the email signs in (often in another tab), so while waiting for the code,
  // look for that session every few seconds; the session change then takes the member to the feed.
  useEffect(() => {
    if (!sentTo) return;
    const timer = setInterval(() => {
      void supabase.auth.getSession().then(({ data }) => {
        if (data.session && !data.session.user.is_anonymous) void refresh();
      });
    }, 3000);
    return () => clearInterval(timer);
  }, [sentTo, refresh]);

  const verify = async () => {
    if (busy || !sentTo) return;
    const token = code.replace(/\D/g, '');
    if (token.length < 6) return setErr('Enter the code from the email.');
    setErr('');
    setBusy(true);
    try {
      const { error } = await supabase.auth.verifyOtp({ email: sentTo, token, type: 'email' });
      if (error) throw error;
      // the session change takes the member to the feed
    } catch (x) {
      setErr(message(x));
    } finally {
      setBusy(false);
    }
  };

  const back = () => (router.canGoBack() ? router.back() : router.replace('/welcome'));

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={[styles.top, { paddingTop: insets.top }]}>
        <Press label="Back" onPress={back} style={styles.back}>
          <Icon name="left" size={24} />
        </Press>
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 40 }]}>
        <Wordmark width={160} />
        <T size={28} weight="800" align="center" lh={32} style={styles.h2} accessibilityRole="header">
          Sign in
        </T>
        <T size={15} tone="ink2" align="center" style={{ maxWidth: 320, marginBottom: 28 }}>
          {sentTo
            ? 'We sent an email to ' + sentTo + '. Enter the code from it, or tap the link in it.'
            : 'Enter the email on your account and we’ll send you a code. New here? Open the invite link you were sent.'}
        </T>
        <View style={{ width: '100%' }}>
          {sentTo ? (
            <Field
              ref={codeRef}
              label="Code"
              value={code}
              onChangeText={t => setCode(t.replace(/\D/g, '').slice(0, 10))}
              keyboardType="number-pad"
              textContentType="oneTimeCode"
              autoComplete="one-time-code"
              returnKeyType="go"
              onSubmitEditing={() => void verify()}
              maxLength={10}
            />
          ) : (
            <Field
              label="Email"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              textContentType="emailAddress"
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="go"
              onSubmitEditing={() => void send()}
              maxLength={100}
            />
          )}
          {err ? (
            <T size={14} style={{ color: c.red, marginBottom: 12 }} accessibilityRole="alert" accessibilityLiveRegion="polite">
              {err}
            </T>
          ) : null}
          <View style={styles.wact}>
            {sentTo ? (
              <>
                <Button label={busy ? 'Signing in' : 'Sign in'} kind="pri" size="lg" wide busy={busy} onPress={() => void verify()} />
                <Button label="Send a new code" kind="plain" size="lg" wide disabled={busy} onPress={() => void send()} />
                <Button
                  label="Use another email"
                  kind="plain"
                  size="lg"
                  wide
                  disabled={busy}
                  onPress={() => {
                    setSentTo(null);
                    setErr('');
                  }}
                />
              </>
            ) : (
              <Button label={busy ? 'Sending' : 'Send code'} kind="pri" size="lg" wide busy={busy} onPress={() => void send()} />
            )}
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  top: { paddingHorizontal: 4 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  body: { maxWidth: 460, width: '100%', alignSelf: 'center', alignItems: 'center', paddingHorizontal: 24, paddingTop: 12 },
  h2: { letterSpacing: track(28, -0.025), marginTop: 20, marginBottom: 8 },
  wact: { gap: 8, width: '100%' },
});
