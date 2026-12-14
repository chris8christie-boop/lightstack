/** Where taps go: profiles, posts, hashtag searches and monographs. */
import { router } from 'expo-router';

/**
 * The post view, the reading room and Create sit above the tabs. Going to a tab closes them first,
 * as the prototype closes the post view before it shows a profile or a search.
 */
function leaveModals() {
  if (router.canDismiss()) router.dismissAll();
}

/** Your own profile is the Profile tab; anyone else's opens on top of the current tab. */
export function openProfile(handle: string, myHandle?: string | null) {
  if (!handle) return;
  leaveModals();
  if (myHandle && handle === myHandle) router.navigate('/profile');
  else router.push(`/u/${encodeURIComponent(handle)}`);
}

/** The posts the post view steps through with Next and Previous: the list it was opened from. */
let postList: string[] = [];
export const getPostList = () => postList;

export function openPost(id: string, photo = 0, list?: string[]) {
  postList = list && list.includes(id) ? list.slice(0, 1000) : [id];
  router.push(photo ? `/post/${id}?photo=${photo}` : `/post/${id}`);
}

/** A hashtag opens Search with the tag filled in. */
export function searchTag(tag: string) {
  leaveModals();
  router.navigate(`/search?q=${encodeURIComponent('#' + tag)}`);
}

export function openMonograph(authorId: string, seriesKey: string) {
  leaveModals();
  router.push(`/monograph/${authorId}/${encodeURIComponent(seriesKey)}`);
}

/** Back where possible, otherwise home: a shared link can open a screen with nothing behind it. */
export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}
