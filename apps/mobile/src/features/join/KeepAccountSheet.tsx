/**
 * Keep your account (SPEC section 4, step 9 and section 5.13): links an email to the anonymous account
 * with a code, so a new phone doesn't mean a new account. Apple and Google join it once their developer
 * accounts are set up (STATUS.md, Needs Chris).
 */
import { isValidEmail } from '@lightstack/core';
import { useEffect, useRef, useState } from 'react';
import { View, type TextInputInstance } from 'react-native';

import { useFeedback } from '@/components/feedback';
import { Sheet } from '@/components/Sheet';
import { Button, Field, HeaderButton, T } from '@/components/ui';
import { errorMessage } from '@/lib/errors';
import { useSession } from '@/lib/session';
import { emailRedirect, supabase } from '@/lib/supabase';
import { useTheme } from '@/theme/theme';

import { useSheets } from '../sheets/context';

import { onKeepOffer, takeJoinOffer } from './keep';

export const KEEP_LEDE = 'Add your email so you can get back into your account on a new phone.';

function message(e: unknown): string {
  const x = e as { message?: string; code?: string } | null;
  if (x?.code === 'email_exists' || /already (been )?registered|already exists/i.test(x?.message ?? '')) {
    return 'That email is already on another account. Use a different one.';
  }
  if (x?.code === 'otp_expired' || /expired|invalid/i.test(x?.message ?? '')) {
    return 'That code is wrong or too old. Check your latest email, or get a new code.';
  }
  return errorMessage(e);
}

export function KeepAccountSheet({ visible }: { visible: boolean }) {
  const { c } = useTheme();
  const { close } = useSheets();
  const { toast } = useFeedback();
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const codeRef = useRef<TextInputInstance>(null);

  const reset = () => {
    setSentTo(null);
    setCode('');
    setErr('');
    setBusy(false);
  };

  const send = async () => {
    if (busy) return;
    const e = email.trim().toLowerCase();
    if (!isValidEmail(e)) return setErr('That email address doesn’t look right.');
    setErr('');
    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ email: e }, { emailRedirectTo: emailRedirect() });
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

  // The email has a code and a link. Tapping the link (maybe in another tab) adds the email on the
  // server, so while waiting for the code, check every few seconds whether it is already done.
  useEffect(() => {
    if (!sentTo || !visible) return;
    let stop = false;
    const timer = setInterval(async () => {
      const { data } = await supabase.auth.getUser();
      if (stop || data.user?.email?.toLowerCase() !== sentTo) return;
      stop = true;
      clearInterval(timer);
      await supabase.auth.refreshSession();
      close(() => toast('Email added. Use it to sign in on any device.'));
      reset();
    }, 4000);
    return () => {
      stop = true;
      clearInterval(timer);
    };
    // reset and close are stable for this purpose
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sentTo, visible]);

  const verify = async () => {
    if (busy || !sentTo) return;
    const token = code.replace(/\D/g, '');
    if (token.length < 6) return setErr('Enter the code from the email.');
    setErr('');
    setBusy(true);
    try {
      const { error } = await supabase.auth.verifyOtp({ email: sentTo, token, type: 'email_change' });
      if (error) throw error;
      close(() => toast('Email added. Use it to sign in on any device.'));
      reset();
    } catch (x) {
      setErr(message(x));
      setBusy(false);
    }
  };

  return (
    <Sheet
      visible={visible}
      onClose={() => close()}
      title="Keep your account"
      left={<HeaderButton label="Not now" onPress={() => close()} />}
      maxWidth={520}
    >
      <View style={{ paddingTop: 16 }}>
        <T size={15} tone="ink2" lh={21} style={{ marginBottom: 18 }}>
          {sentTo ? 'We sent an email to ' + sentTo + '. Enter the code from it, or tap the link in it.' : KEEP_LEDE}
        </T>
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
        <View style={{ gap: 8 }}>
          {sentTo ? (
            <>
              <Button label={busy ? 'Adding' : 'Add email'} kind="pri" size="lg" wide busy={busy} onPress={() => void verify()} />
              <Button label="Use another email" kind="plain" size="lg" wide disabled={busy} onPress={reset} />
            </>
          ) : (
            <Button label={busy ? 'Sending' : 'Send code'} kind="pri" size="lg" wide busy={busy} onPress={() => void send()} />
          )}
        </View>
      </View>
    </Sheet>
  );
}

/** Opens the sheet when an offer is due and the account has no way to sign in yet. */
export function KeepOffer() {
  const { open } = useSheets();
  const { isAnonymous, email } = useSession();
  const needs = isAnonymous && !email;

  useEffect(() => {
    if (!needs) return;
    let alive = true;
    const t = setTimeout(() => {
      void takeJoinOffer().then(due => {
        if (alive && due) open({ kind: 'keep' });
      });
    }, 900);
    const off = onKeepOffer(() => setTimeout(() => open({ kind: 'keep' }), 900));
    return () => {
      alive = false;
      clearTimeout(t);
      off();
    };
  }, [needs, open]);

  return null;
}
