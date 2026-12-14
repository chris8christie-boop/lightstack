import { StyleSheet, View } from 'react-native';

import { useSession } from '@/lib/session';
import { useTheme } from '@/theme/theme';

import { Logo } from './icons';
import { Button, T } from './ui';

function Frame({ title, body, children }: { title: string; body: string; children?: React.ReactNode }) {
  const { c } = useTheme();
  return (
    <View style={[styles.wrap, { backgroundColor: c.bg }]}>
      <Logo size={48} />
      <T size={22} weight="800" align="center" accessibilityRole="header">
        {title}
      </T>
      <T size={14} tone="ink2" align="center" style={{ maxWidth: 320 }}>
        {body}
      </T>
      {children}
    </View>
  );
}

/** Shown when the app was built without its Supabase settings. */
export function ConfigMissing() {
  return (
    <Frame
      title="LightStack is not set up yet"
      body="This build has no server settings. Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_KEY to apps/mobile/.env and start it again."
    />
  );
}

/** Shown when the account can't be loaded, usually because the phone is offline. */
export function SessionError() {
  const { refresh } = useSession();
  return (
    <Frame title="LightStack is offline right now" body="Check your connection and try again.">
      <View style={{ gap: 8, marginTop: 8, alignSelf: 'stretch', maxWidth: 320 }}>
        <Button label="Try again" kind="pri" onPress={() => void refresh()} wide />
      </View>
    </Frame>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, padding: 24 },
});
