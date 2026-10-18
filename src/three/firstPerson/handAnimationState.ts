export type HandState = "rest" | "open" | "grabDice" | "holdingDice" | "throwPreparation" | "throwRelease" | "followThrough" | "returnToRest";
export const handTiming = { pickup: 0.24, grab: 0.40, hold: 0.58, windup: 0.79, release: 1.08, follow: 1.28, rest: 1.70 } as const;
export function getHandState(elapsed: number): HandState {
  if (elapsed < 0) return "rest";
  if (elapsed < handTiming.pickup) return "open";
  if (elapsed < handTiming.grab) return "grabDice";
  if (elapsed < handTiming.hold) return "holdingDice";
  if (elapsed < handTiming.windup) return "throwPreparation";
  if (elapsed < handTiming.release) return "throwRelease";
  if (elapsed < handTiming.follow) return "followThrough";
  if (elapsed < handTiming.rest) return "returnToRest";
  return "rest";
}
export function handEase(t: number) { const x = Math.max(0, Math.min(1, t)); return x * x * (3 - 2 * x); }
export function getFingerCurl(elapsed: number) {
  if (elapsed < 0) return 0.58;
  if (elapsed < handTiming.pickup) return 0.58 - handEase(elapsed / handTiming.pickup) * 0.48;
  if (elapsed < handTiming.grab) return 0.1 + handEase((elapsed - handTiming.pickup) / (handTiming.grab - handTiming.pickup)) * 0.9;
  if (elapsed < handTiming.windup) return 1;
  if (elapsed < handTiming.release) return 1 - handEase((elapsed - handTiming.windup) / (handTiming.release - handTiming.windup));
  return elapsed < handTiming.follow ? 0 : handEase((elapsed - handTiming.follow) / (handTiming.rest - handTiming.follow)) * 0.58;
}
