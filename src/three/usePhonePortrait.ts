import { useSyncExternalStore } from "react";

type NavigatorWithUserAgentData = Navigator & { userAgentData?: { mobile?: boolean } };

function isPhoneDevice() {
  const navigatorWithData = navigator as NavigatorWithUserAgentData;
  if (navigatorWithData.userAgentData?.mobile === true) return true;
  if (/iPhone|iPod|Windows Phone|Android.+Mobile/i.test(navigator.userAgent)) return true;
  const coarsePointer = window.matchMedia("(pointer: coarse)").matches;
  return coarsePointer && navigator.maxTouchPoints > 0 &&
    Math.min(window.screen.width, window.screen.height) <= 600;
}

function getSnapshot() {
  const viewport = window.visualViewport;
  const width = viewport?.width ?? window.innerWidth;
  const height = viewport?.height ?? window.innerHeight;
  return isPhoneDevice() && height > width;
}

function subscribe(callback: () => void) {
  const orientation = window.matchMedia("(orientation: portrait)");
  orientation.addEventListener("change", callback);
  window.addEventListener("resize", callback, { passive: true });
  window.addEventListener("orientationchange", callback, { passive: true });
  window.visualViewport?.addEventListener("resize", callback, { passive: true });
  return () => {
    orientation.removeEventListener("change", callback);
    window.removeEventListener("resize", callback);
    window.removeEventListener("orientationchange", callback);
    window.visualViewport?.removeEventListener("resize", callback);
  };
}

export function usePhonePortrait() {
  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}
