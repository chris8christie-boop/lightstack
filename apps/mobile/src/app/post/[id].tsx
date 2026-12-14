import { useLocalSearchParams } from 'expo-router';

import { PostViewScreen } from '@/features/post/PostViewScreen';

export default function PostRoute() {
  const { id, photo } = useLocalSearchParams<{ id: string; photo?: string }>();
  return <PostViewScreen id={String(id)} startPhoto={photo ? Number(photo) || 0 : 0} />;
}
