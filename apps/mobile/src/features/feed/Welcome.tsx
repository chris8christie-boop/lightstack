/**
 * The feed before anything is posted (the prototype's welcomeHTML), led by the script wordmark.
 */
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icons';
import { Button, T } from '@/components/ui';
import { Wordmark } from '@/components/wordmark';
import { useSession } from '@/lib/session';

/** The welcome lines (the prototype's featsHTML). Verified with RAW is left out at Chris's request (15 December). */
export const FEATURES = [
  { icon: 'cam', title: 'Photographs only', body: 'No video, reels or stories. Up to 10 photos per post, shown uncropped.' },
  { icon: 'spark', title: 'AI is labelled', body: 'AI edits are fine and get a label. Generated images are not allowed.' },
  { icon: 'people', title: 'Your feed, your choice', body: 'Following, Friends or Everyone. You decide what you see.' },
] as const;

export function Features() {
  return (
    <View style={styles.feats}>
      {FEATURES.map(f => (
        <View key={f.title} style={styles.feat}>
          <View style={styles.fi}>
            <Icon name={f.icon} size={28} />
          </View>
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

/** The wordmark as the welcome heading (.wmh), read as "Welcome to Lightstack". */
export function WelcomeMark() {
  return (
    <View style={styles.wmh} accessibilityRole="header">
      <Wordmark width={203} label="Welcome to Lightstack" />
    </View>
  );
}

export function Welcome() {
  const { isFounder } = useSession();
  return (
    <View style={styles.welcome}>
      <WelcomeMark />
      <T size={15} tone="ink2" align="center" style={{ maxWidth: 300 }}>
        Photo sharing for photographers. Nothing has been posted yet.
      </T>
      <Features />
      <View style={styles.wact}>
        <Button label="Share your first post" kind="pri" size="lg" wide onPress={() => router.push('/compose')} />
        {isFounder ? <Button label="Invite photographers" size="lg" wide onPress={() => router.navigate('/photographers')} /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  welcome: { maxWidth: 460, width: '100%', alignSelf: 'center', alignItems: 'center', paddingTop: 40, paddingHorizontal: 24, paddingBottom: 40 },
  wmh: { marginTop: 2, marginBottom: 12 },
  feats: { marginVertical: 28, gap: 20, width: '100%' },
  feat: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  fi: { width: 38, height: 34, alignItems: 'center', justifyContent: 'center' },
  wact: { gap: 8, width: '100%' },
});
