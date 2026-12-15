/** Suggestions beside the feed on wide screens (the prototype's .rail). */
import { plural } from '@lightstack/core';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { usePostActions } from '@/api/actions';
import { useFollowing, useFounders, useSuggestions } from '@/api/people';
import { Avatar } from '@/components/Avatar';
import { Pill, Press, T } from '@/components/ui';
import { openProfile } from '@/lib/nav';
import { useMe } from '@/lib/session';
import { useTheme } from '@/theme/theme';

export function Rail() {
  const { c } = useTheme();
  const { uid, profile } = useMe();
  const following = useFollowing(uid);
  const sugg = useSuggestions(uid, following.data, true);
  const founders = useFounders().data;
  const act = usePostActions();
  const on = new Set(following.data ?? []);

  return (
    <View style={styles.rail} accessibilityLabel="Suggested photographers">
      <Press label={profile.name} accessibilityRole="link" onPress={() => router.navigate('/profile')} style={styles.rme}>
        <Avatar person={profile} size={44} />
        <View style={{ flexShrink: 1 }}>
          <View style={styles.nameRow}>
            <T size={14} weight="600" numberOfLines={1}>
              {profile.name}
            </T>
            {founders?.has(uid) ? <Pill small>Founder</Pill> : null}
          </View>
          {profile.location ? (
            <T size={12} tone="ink2" numberOfLines={1}>
              {profile.location}
            </T>
          ) : null}
        </View>
      </Press>
      {sugg.data?.length ? (
        <>
          <View style={styles.rh}>
            <T size={14} weight="600" tone="ink2">
              Suggested for you
            </T>
            <Press label="See all" onPress={() => router.navigate('/photographers')} hitSlop={10}>
              <T size={13} weight="600">
                See all
              </T>
            </Press>
          </View>
          {sugg.data.map(m => {
            const f = on.has(m.id);
            return (
              <View key={m.id} style={styles.rrow}>
                <Press label={m.name} accessibilityRole="link" onPress={() => openProfile(m.handle, profile.handle)} style={styles.who}>
                  <Avatar person={m} size={32} />
                  <View style={{ flexShrink: 1 }}>
                    <View style={styles.nameRow}>
                      <T size={14} weight="600" numberOfLines={1}>
                        {m.name || 'Member'}
                      </T>
                      {founders?.has(m.id) ? <Pill small>Founder</Pill> : null}
                    </View>
                    <T size={12} tone="ink2" numberOfLines={1}>
                      {[m.location.slice(0, 40), plural(m.posts, 'post', 'posts')].filter(Boolean).join(' · ')}
                    </T>
                  </View>
                </Press>
                <Press
                  label={f ? 'Following' : 'Follow'}
                  accessibilityState={{ selected: f }}
                  onPress={() => void act.follow({ id: m.id, name: m.name })}
                  hitSlop={12}
                >
                  <T size={13} weight="600" style={{ color: f ? c.ink2 : c.tint }}>
                    {f ? 'Following' : 'Follow'}
                  </T>
                </Press>
              </View>
            );
          })}
        </>
      ) : null}
      <T size={12} tone="ink3" style={{ marginTop: 24 }}>
        Lightstack, photo sharing for photographers
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  rail: { width: 300, paddingTop: 34 },
  rme: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 22 },
  rh: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  rrow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 7 },
  who: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
});
