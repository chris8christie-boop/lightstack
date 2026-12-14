import { avatarColor, initials } from '@lightstack/core';
import { Image } from 'expo-image';
import { memo } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { avatarUrl } from '@/lib/supabase';
import { fontFamily } from '@/theme/tokens';

type Person = { id: string; name?: string | null; avatar_path?: string | null } | null | undefined;

/** A round avatar: the photo when there is one, otherwise initials on a muted colour (.av). */
export const Avatar = memo(function Avatar({
  person,
  size,
  ring,
  style,
  uri,
}: {
  person: Person;
  size: number;
  /** a ring in this colour, as the profile tab when selected */
  ring?: string;
  style?: StyleProp<ViewStyle>;
  /** a local picture shown instead, such as a new profile photo before it uploads */
  uri?: string;
}) {
  const src = uri ?? avatarUrl(person?.avatar_path);
  return (
    <View
      accessible={false}
      style={[
        styles.av,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: avatarColor(person?.id ?? 'me') },
        ring ? { borderWidth: 1.5, borderColor: ring } : null,
        style,
      ]}
    >
      <Text
        allowFontScaling={false}
        style={{ color: '#FFFFFF', fontWeight: '600', fontSize: Math.round(size * 0.36), fontFamily }}
      >
        {initials(person?.name ?? '')}
      </Text>
      {src ? (
        <Image
          source={{ uri: src }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={150}
          accessible={false}
          recyclingKey={src}
        />
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  av: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
