import { useLocalSearchParams } from 'expo-router';

import { ProfileScreen } from '@/features/profile/ProfileScreen';

export default function MemberProfile() {
  const { handle } = useLocalSearchParams<{ handle: string }>();
  return <ProfileScreen handle={String(handle ?? '').replace(/^@/, '').toLowerCase()} showBack />;
}
