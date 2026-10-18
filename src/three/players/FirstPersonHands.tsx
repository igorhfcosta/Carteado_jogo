import type { ReactNode } from "react";

export type HandAction = "idle" | "drawingCard" | "playingCard" | "rollingDice";

// A GLB/AnimationMixer can occupy this socket later. No procedural human hands.
export function FirstPersonHands({ model, action = "idle" }: { model?: ReactNode; action?: HandAction }) {
  return <group name="first-person-hands" position={[0, 0.4, 3.2]} userData={{ action }}>{model}</group>;
}
