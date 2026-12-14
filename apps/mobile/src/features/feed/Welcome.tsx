/**
 * The feed before anything is posted (the prototype's welcomeHTML), and the app icon tile it opens with.
 */
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { Icon, Logo, Seal, SVG_HIDDEN } from '@/components/icons';
import { Button, T } from '@/components/ui';
import { useSession } from '@/lib/session';
import { useTheme } from '@/theme/theme';
import { track } from '@/theme/tokens';

/** The dark rounded tile with the aperture (.appicon). */
export function AppIcon({ size = 84 }: { size?: number }) {
  const r = Math.round(size * 0.226);
  return (
    <View style={[styles.appicon, { width: size, height: size, borderRadius: r }]}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill} {...SVG_HIDDEN}>
        <Defs>
          <LinearGradient id="ai" x1="0.33" y1="0" x2="0.67" y2="1">
            <Stop offset="0" stopColor="#2c2c2e" />
            <Stop offset="0.72" stopColor="#0b0b0c" />
          </LinearGradient>
        </Defs>
        <Rect width={size} height={size} rx={r} fill="url(#ai)" />
      </Svg>
      {/* a View, so on the web the mark paints above the positioned gradient */}
      <View>
        <Logo size={Math.round(size * 0.667)} color="#FFFFFF" />
      </View>
    </View>
  );
}

export const FEATURES = [
  { icon: 'cam', title: 'Photographs only', body: 'No video, reels or stories. Up to 10 photos per post, shown uncropped.' },
  { icon: 'seal', title: 'Verified with RAW', body: 'Match photos to their RAW files and they carry a verified badge.' },
  { icon: 'spark', title: 'AI is labelled', body: 'AI edits are fine and get a label. Generated images are not allowed.' },
  { icon: 'cal', title: 'One post a day', body: 'Share your best frames, not the whole shoot.' },
] as const;

export function Features() {
  return (
    <View style={styles.feats}>
      {FEATURES.map(f => (
        <View key={f.title} style={styles.feat}>
          <View style={styles.fi}>{f.icon === 'seal' ? <Seal size={28} /> : <Icon name={f.icon} size={28} />}</View>
          <View style={{ flex: 1 }}>
            <T size={15} weight="600">
              {f.title}
            </T>
            <T size={14} tone="ink2" lh={19} style={{ marginTop: 1 }}>
              {f.body}
            </T>
          </View>
        </View>
      ))}
    </View>
  );
}

export function Welcome() {
  const { isFounder } = useSession();
  const { c } = useTheme();
  return (
    <View style={styles.welcome}>
      <AppIcon />
      <T size={28} weight="800" align="center" lh={32} style={styles.h2} accessibilityRole="header">
        Welcome to LightStack
      </T>
      <T size={15} tone="ink2" align="center" style={{ maxWidth: 300 }}>
        Photo sharing for photographers. Nothing has been posted yet.
      </T>
      <Features />
      <View style={styles.wact}>
        <Button label="Share your first post" kind="pri" size="lg" wide onPress={() => router.push('/compose')} />
        {isFounder ? <Button label="Invite photographers" size="lg" wide onPress={() => router.navigate('/photographers')} /> : null}
      </View>
      {isFounder ? (
        <T size={13} tone="ink2" align="center" style={{ marginTop: 14, maxWidth: 340, color: c.ink2 }}>
          As founder you are not limited to one post a day, so you can add your own work first.
        </T>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  appicon: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 15,
    shadowOffset: { width: 0, height: 12 },
    elevation: 6,
  },
  welcome: { maxWidth: 460, width: '100%', alignSelf: 'center', alignItems: 'center', paddingTop: 40, paddingHorizontal: 24, paddingBottom: 40 },
  h2: { letterSpacing: track(28, -0.025), marginTop: 20, marginBottom: 8 },
  feats: { marginVertical: 28, gap: 20, width: '100%' },
  feat: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  fi: { width: 38, height: 34, alignItems: 'center', justifyContent: 'center' },
  wact: { gap: 8, width: '100%' },
});
