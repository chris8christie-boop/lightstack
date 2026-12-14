import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

/**
 * Says a short status to screen readers when it changes, like the prototype's polite live
 * regions ("12 posts"). It waits a moment so typing in a search field doesn't read every key.
 */
export function useAnnounce(text: string, delay = 700) {
  const last = useRef('');
  useEffect(() => {
    if (!text || text === last.current) return;
    const t = setTimeout(() => {
      last.current = text;
      if (Platform.OS === 'web') return; // the web build marks the count as a live region instead
      AccessibilityInfo.announceForAccessibility(text);
    }, delay);
    return () => clearTimeout(t);
  }, [text, delay]);
}
