import { useLocalSearchParams } from 'expo-router';

import { JoinScreen } from '@/features/join/JoinScreen';

export default function JoinWithInvite() {
  const { code } = useLocalSearchParams<{ code: string }>();
  return <JoinScreen code={code ? String(code) : null} />;
}
