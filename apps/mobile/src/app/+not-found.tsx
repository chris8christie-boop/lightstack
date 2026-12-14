import { router, Stack } from 'expo-router';
import { View } from 'react-native';

import { Button, Empty } from '@/components/ui';
import { useTheme } from '@/theme/theme';

export default function NotFound() {
  const { c } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, justifyContent: 'center' }}>
      <Stack.Screen options={{ title: 'Not found' }} />
      <Empty icon="photo" title="This page isn’t here" body="The link may be broken, or the post may have been removed.">
        <Button label="Go to the feed" kind="pri" onPress={() => router.replace('/')} />
      </Empty>
    </View>
  );
}
