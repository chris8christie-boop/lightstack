/**
 * When to offer Keep your account (SPEC section 4, step 9): once after joining, and again after the
 * first post, never forced. The offers are remembered on the device.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

const AFTER_JOIN = 'ls.keep.afterJoin';
const AFTER_POST = 'ls.keep.afterPost';

const listeners = new Set<() => void>();

/** Called as joining finishes: the feed offers the sheet once it shows. */
export async function offerAfterJoin() {
  await AsyncStorage.setItem(AFTER_JOIN, '1').catch(() => {});
}

/** True once, after joining on this device. */
export async function takeJoinOffer(): Promise<boolean> {
  const v = await AsyncStorage.getItem(AFTER_JOIN).catch(() => null);
  if (v) await AsyncStorage.removeItem(AFTER_JOIN).catch(() => {});
  return !!v;
}

/** Called after a post is shared: offers the sheet the first time only. */
export async function offerAfterPost() {
  if (await AsyncStorage.getItem(AFTER_POST).catch(() => '1')) return;
  await AsyncStorage.setItem(AFTER_POST, '1').catch(() => {});
  listeners.forEach(f => f());
}

export function onKeepOffer(f: () => void): () => void {
  listeners.add(f);
  return () => {
    listeners.delete(f);
  };
}
