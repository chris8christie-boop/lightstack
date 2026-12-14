import { useLocalSearchParams } from 'expo-router';

import { ReadingRoom } from '@/features/monographs/ReadingRoom';

export default function MonographRoute() {
  const { author, key } = useLocalSearchParams<{ author: string; key: string }>();
  return <ReadingRoom authorId={String(author)} seriesKey={String(key)} />;
}
