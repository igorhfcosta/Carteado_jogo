import { useSyncExternalStore } from 'react';
import { toggleDocumentFullscreen } from './fullscreen';

function subscribe(update: () => void) {
  document.addEventListener('fullscreenchange', update);
  return () => document.removeEventListener('fullscreenchange', update);
}
const snapshot = () => Boolean(document.fullscreenElement);
export function useFullscreen() {
  const isFullscreenMode = useSyncExternalStore(subscribe, snapshot, () => false);
  return { isFullscreenMode, toggleFullscreenMode: toggleDocumentFullscreen };
}
