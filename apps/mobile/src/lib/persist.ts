/** A choice remembered on the device, such as the feed tab. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

export function usePersisted<T extends string>(key: string, initial: T, allowed: readonly T[]): [T, (v: T) => void, boolean] {
  const [value, setValue] = useState<T>(initial);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(key)
      .then(v => {
        if (alive && v && (allowed as readonly string[]).includes(v)) setValue(v as T);
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setReady(true);
      });
    return () => {
      alive = false;
    };
    // the allowed list is a constant at each call site
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const set = useCallback(
    (v: T) => {
      setValue(v);
      AsyncStorage.setItem(key, v).catch(() => {});
    },
    [key],
  );
  return [value, set, ready];
}
