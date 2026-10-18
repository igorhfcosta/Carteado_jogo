import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { MathUtils, Vector3, type Group } from "three";
import { diceZoneBounds } from "../dice/diceZone";
import { tableLayout } from "../utils/tableLayout";
import { advanceCharacterPlayback, characterPoses, createCharacterPlayback, type AvatarAnimationState, type CharacterSnapshot } from "./characterAnimations";

const targets = {
  table: new Vector3(0, 0.1, 0),
  dice: new Vector3((diceZoneBounds.minX + diceZoneBounds.maxX) / 2, 0.1, (diceZoneBounds.minZ + diceZoneBounds.maxZ) / 2),
  discard: new Vector3(...tableLayout.discard),
  deck: new Vector3(...tableLayout.numericDeck),
};

/** Few transform pivots; cards share the arms pivot, so gestures cannot leave them floating. */
export function useCharacterAnimator(visualIndex: number, fallback: AvatarAnimationState, snapshot?: CharacterSnapshot, lowQuality = false, staticPose = false) {
  const root = useRef<Group>(null), body = useRef<Group>(null), head = useRef<Group>(null), arms = useRef<Group>(null);
  const eyes = useRef<Group>(null), mouth = useRef<Group>(null), leftArm = useRef<Group>(null), rightArm = useRef<Group>(null);
  const playback = useRef(createCharacterPlayback());
  const target = useRef(new Vector3());
  const accumulated = useRef(0);
  useFrame(({ clock, scene }, delta) => {
    if (staticPose) {
      if (root.current) root.current.userData.animationState = "idle";
      if (body.current) { body.current.position.y = 0; body.current.rotation.set(0.015, 0, 0); }
      if (head.current) head.current.rotation.set(0.05, 0, 0);
      if (arms.current) arms.current.rotation.set(0, 0, 0);
      for (const arm of [leftArm, rightArm]) {
        arm.current?.rotation.set(0, 0, 0);
        arm.current?.getObjectByName("Forearm")?.rotation.set(0, 0, 0);
      }
      if (eyes.current) eyes.current.scale.y = 1;
      if (mouth.current) mouth.current.scale.y = 1;
      return;
    }
    accumulated.current += delta;
    if (lowQuality && accumulated.current < 1 / 30) return;
    const step = Math.min(accumulated.current, 0.1);
    const ease = 1 - Math.exp(-step * 7);
    const bodyEase = 1 - Math.exp(-step * 4.5);
    const armEase = 1 - Math.exp(-step * 5.5);
    accumulated.current = 0;
    const now = clock.elapsedTime;
    const t = now * (0.88 + visualIndex * 0.07) + visualIndex * 1.7;
    const animation = snapshot ? advanceCharacterPlayback(playback.current, snapshot, now) : fallback;
    const pose = characterPoses[animation];
    const micro = (lowQuality ? 0.3 : 1) * (animation === "finishedIdle" ? 0.55 : 1);
    const thinkingAtTable = animation === "thinking" && Math.sin(t * 0.85) > 0.2;
    const look = thinkingAtTable ? "table" : pose.look;
    if (root.current) root.current.userData.animationState = animation;
    const smooth = (a: number, b: number) => MathUtils.lerp(a, b, ease);
    let yaw = 0;
    if (look !== "hand" && root.current) {
      const movingCard = animation === "drawingCard" ? scene.getObjectByName("card-motion") : undefined;
      if (movingCard?.visible) movingCard.getWorldPosition(target.current);
      else if (look === "active") target.current.set(...(snapshot?.activeTarget ?? [0, 0.1, 0]));
      else target.current.copy(targets[look]);
      root.current.worldToLocal(target.current);
      yaw = MathUtils.clamp(Math.atan2(target.current.x, target.current.z), -0.26, 0.26);
    }
    const cheerful = animation === "happy" || animation === "winning";
    if (body.current) {
      body.current.position.y = MathUtils.lerp(body.current.position.y, Math.sin(t * 1.5) * (0.006 + visualIndex * 0.0007) * micro, bodyEase);
      body.current.rotation.x = MathUtils.lerp(body.current.rotation.x, MathUtils.clamp(pose.lean + 0.015 + Math.sin(t * 0.52) * 0.004 * micro, -0.02, 0.035), bodyEase);
      body.current.rotation.y = MathUtils.lerp(body.current.rotation.y, yaw * 0.15, bodyEase);
    }
    if (head.current) {
      const pitch = thinkingAtTable ? 0.07 : pose.head;
      head.current.rotation.x = smooth(head.current.rotation.x, MathUtils.clamp(pitch + Math.sin(t * (cheerful ? 4 : 0.6)) * (cheerful ? 0.02 : 0.014 * micro), -0.09, 0.22));
      head.current.rotation.y = smooth(head.current.rotation.y, yaw);
      head.current.rotation.z = smooth(head.current.rotation.z, pose.tilt + Math.sin(t * 0.47) * 0.008 * micro);
    }
    if (arms.current) arms.current.rotation.x = MathUtils.lerp(arms.current.rotation.x, MathUtils.clamp(pose.arm * 0.12 + Math.sin(t * 1.1 + 0.4) * 0.005 * micro, -0.025, 0.015), armEase);
    for (const [arm, sign] of [[leftArm, -1], [rightArm, 1]] as const) {
      if (arm.current) arm.current.rotation.z = MathUtils.lerp(arm.current.rotation.z, pose.open * sign * 0.12, armEase);
      const elbow = arm.current?.getObjectByName("Forearm");
      if (elbow) elbow.rotation.x = MathUtils.lerp(elbow.rotation.x, MathUtils.clamp(pose.arm * 0.035, -0.008, 0.008), armEase);
    }
    if (mouth.current) mouth.current.scale.y = smooth(mouth.current.scale.y, pose.mouth);
    if (eyes.current) {
      const blink = t % (5.2 + visualIndex * 0.43);
      const openness = animation === "surprised" ? 1.14 : animation === "disappointed" ? 0.85 : 1;
      eyes.current.scale.y = blink < 0.14 ? Math.max(0.08, Math.abs(blink - 0.07) / 0.07) : openness;
    }
  });
  return { root, body, head, arms, eyes, mouth, leftArm, rightArm };
}
