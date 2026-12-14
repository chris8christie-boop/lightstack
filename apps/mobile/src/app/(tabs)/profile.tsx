import { ProfileScreen } from '@/features/profile/ProfileScreen';
import { useMe } from '@/lib/session';

export default function MyProfile() {
  const { profile } = useMe();
  return <ProfileScreen handle={profile.handle} />;
}
