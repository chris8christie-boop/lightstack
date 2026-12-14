/**
 * The prototype's web protections: photos aren't hit targets, there is no context menu or dragging,
 * and printing and the save and print shortcuts are blocked. No app can stop a screenshot, and the copy
 * never claims otherwise.
 */
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { useFeedback } from '@/components/feedback';

const CSS = `
img{pointer-events:none;-webkit-touch-callout:none;-webkit-user-drag:none;-webkit-user-select:none;user-select:none}
[data-photo]{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}
@media print{body>*{display:none!important}body::before{content:"Printing is turned off to protect the photographers’ work.";display:block;padding:48px 24px;font:16px/1.4 -apple-system,system-ui,sans-serif}}
`;

const editable = (t: EventTarget | null) => t instanceof Element && !!t.closest('input, textarea, [contenteditable="true"]');

export function useWebProtections() {
  const { toast } = useFeedback();
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const style = document.createElement('style');
    style.setAttribute('data-lightstack', 'protect');
    style.textContent = CSS;
    document.head.appendChild(style);
    const noMenu = (e: Event) => {
      if (!editable(e.target)) e.preventDefault();
    };
    const keys = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && /^[sp]$/i.test(e.key)) {
        e.preventDefault();
        toast('Saving and printing are turned off to protect the photographers’ work.');
      }
    };
    document.addEventListener('contextmenu', noMenu);
    document.addEventListener('dragstart', noMenu);
    document.addEventListener('keydown', keys);
    return () => {
      style.remove();
      document.removeEventListener('contextmenu', noMenu);
      document.removeEventListener('dragstart', noMenu);
      document.removeEventListener('keydown', keys);
    };
  }, [toast]);
}
