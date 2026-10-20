import { useEffect, useMemo, useRef } from "react";
import { useFrame } from '@react-three/fiber';
import { ConvexHullCollider, CuboidCollider, TrimeshCollider, RigidBody, useAfterPhysicsStep } from "@react-three/rapier";
import type { RapierRigidBody } from "@react-three/rapier";
import { Quaternion, Vector3, type Mesh } from "three";
import { useDiePresentation } from './useDiePresentation';
import { ResultOutline } from './ResultOutline';
import { dicePresentation, getDieVisualOffset } from './dicePresentation';
import type { DiceType } from "../../game/state/types";
import { readDieResult } from "../utils/diceResult.ts";
import { createDieDefinition, createDieGeometry } from "./diceGeometry.ts";
import { createDieTexture } from "./diceTexture.ts";
import { getDiceReleaseTransform, getDiceThrowImpulse, getDiceZoneColliders, isInsideDiceZone } from "./diceZone.ts";
import { handReleaseDirection, handReleaseVelocity, type DiceReleasePair, type DiceReleaseTransform } from "../firstPerson/diceRelease";
import { emitDiceCue } from "../firstPerson/diceAudio";
import { getTableRimSegments, sceneProportions } from '../sceneProportions';
import { getTableCollisionGeometry } from './tableCollision';

// Composition is static for a mounted scene; share the immutable collider data.
const tableCollisionGeometry = getTableCollisionGeometry();
const tableRimSegments = getTableRimSegments();

export interface DicePhysicsProps {
  selectedDice: DiceType[];
  rollId: number;
  rolling: boolean;
  onRollComplete: (results: [number, number]) => void;
  onRollError?: () => void;
  onMotionChange?: (stage: "rolling" | "settling") => void;
  fading?: boolean;
  resolved?: boolean;
  results?: [number, number];
  releaseTransforms?: DiceReleasePair;
}

const DICE_TYPES: DiceType[] = [4, 6, 8, 10];
const DEFINITIONS = DICE_TYPES.map(createDieDefinition);
const INITIAL_ROTATIONS = DEFINITIONS.map((definition) => {
  const direction = definition.sides === 4 ? definition.vertices[0].clone().normalize() : definition.faces[0].normal;
  return new Quaternion().setFromUnitVectors(direction, new Vector3(0, 1, 0));
});

type ActiveRoll = {
  id: number;
  dice: [DiceType, DiceType];
  launched: boolean;
  elapsed: number;
  stableFor: number;
  attempt: number;
  attemptStarted: number;
};

function toss(body: RapierRigidBody, index: number, attempt: number, release?: DiceReleaseTransform) {
  const fromHand = attempt === 0 && release;
  body.setTranslation(fromHand ? release.position : getDiceReleaseTransform(index).position, true);
  body.setLinvel(fromHand ? handReleaseDirection.clone().multiplyScalar(handReleaseVelocity) : { x: 0, y: 0, z: 0 }, true);
  body.setAngvel({ x: 0, y: 0, z: 0 }, true);
  body.resetForces(true);
  body.resetTorques(true);
  // Randomness affects the throw only. The actual resting orientation decides the value.
  const { impulse, torque } = getDiceThrowImpulse(attempt);
  body.applyImpulse(impulse, true);
  body.applyTorqueImpulse(torque, true);
}

function PhysicalDie({ sides, index, bodyRef, fading, resolved, result, release, onImpact }: {
  sides: DiceType;
  index: number;
  bodyRef: (body: RapierRigidBody | null) => void;
  fading: boolean;
  resolved: boolean;
  result?: number;
  release?: DiceReleaseTransform;
  onImpact: () => void;
}) {
  const definitionIndex = DICE_TYPES.indexOf(sides);
  const definition = DEFINITIONS[definitionIndex];
  const visual = useRef<Mesh>(null);
  useEffect(() => {
    const material = visual.current?.material;
    return () => {
      if (Array.isArray(material)) material.forEach(item => item.dispose());
      else material?.dispose();
    };
  }, []);
  const scratch = useMemo(() => ({ point: new Vector3(), rotation: new Quaternion(), inverse: new Quaternion() }), []);
  useFrame(() => {
    const mesh = visual.current;
    if (!mesh?.parent) return;
    if (resolved && result !== undefined) return;
    mesh.parent.getWorldQuaternion(scratch.rotation);
    getDieVisualOffset(definition, scratch.rotation, mesh.position, scratch.point, scratch.inverse);
  });
  useDiePresentation(visual, definition, resolved ? result ?? null : null, index);
  const position = release?.position ?? getDiceReleaseTransform(index).position;
  const orientation = useMemo(() => release ? new Quaternion(release.rotation.x, release.rotation.y, release.rotation.z, release.rotation.w) : INITIAL_ROTATIONS[definitionIndex], [release, definitionIndex]);
  const geometry = useMemo(() => createDieGeometry(definition), [definition]);
  const highlightedValue = resolved && sides !== 6 ? result : undefined;
  const texture = useMemo(() => createDieTexture(definition, highlightedValue), [definition, highlightedValue]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => texture.dispose(), [texture]);

  return (
    <RigidBody
      ref={bodyRef}
      name={`physical-d${sides}`}
      position={[position.x, position.y, position.z]}
      quaternion={orientation}
      onCollisionEnter={({ other }) => { if (other.rigidBodyObject?.name === "dice-table-collider") onImpact(); }}
      colliders={false}
      ccd
      canSleep
      linearDamping={0.45}
      angularDamping={0.35}
      additionalSolverIterations={4}
    >
      <ConvexHullCollider args={[definition.hull]} mass={0.12} restitution={0.28} friction={0.85} />
      <mesh ref={visual} scale={dicePresentation.scale} geometry={geometry} castShadow receiveShadow dispose={null}>
        <meshPhysicalMaterial
          map={texture}
          roughness={0.34}
          metalness={0.08}
          clearcoat={0.3}
          emissive="#5a1980"
          emissiveIntensity={0.08}
          transparent={fading}
          opacity={fading ? 0.18 : 1}
        />
        {resolved && <ResultOutline geometry={geometry} />}
      </mesh>
    </RigidBody>
  );
}

/** Must be mounted under the scene's single Rapier Physics provider. */
export function DicePhysics({ selectedDice, rollId, rolling, onRollComplete, onRollError, onMotionChange, fading = false, resolved = false, results, releaseTransforms }: DicePhysicsProps) {
  const bodies = useRef<Partial<Record<DiceType, RapierRigidBody>>>({});
  const active = useRef<ActiveRoll | null>(null);
  const impactEmitted = useRef(false);
  const callbacks = useRef({ onRollComplete, onRollError, onMotionChange });
  const motion = useRef<"rolling" | "settling">("rolling");
  const selectedKey = selectedDice.join(",");
  useEffect(() => { callbacks.current = { onRollComplete, onRollError, onMotionChange }; }, [onRollComplete, onRollError, onMotionChange]);

  useEffect(() => {
    if (!rolling || selectedDice.length !== 2 || selectedDice[0] === selectedDice[1]) {
      active.current = null;
      return;
    }
    active.current = {
      id: rollId, dice: [selectedDice[0], selectedDice[1]], launched: false,
      elapsed: 0, stableFor: 0, attempt: 0, attemptStarted: 0,
    };
    // Covers a suspended Canvas or a WebGL/physics interruption as well as slow devices.
    const timeout = window.setTimeout(() => {
      if (active.current?.id !== rollId) return;
      active.current = null;
      callbacks.current.onRollError?.();
    }, 18000);
    return () => { window.clearTimeout(timeout); active.current = null; };
  // The primitive key tracks selection contents without restarting on incidental renders.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rolling, rollId, selectedKey]);

  useAfterPhysicsStep((world) => {
    const run = active.current;
    if (!run) return;
    const pair = run.dice.map((die) => bodies.current[die]);
    if (!pair[0] || !pair[1]) return;
    const dieBodies = pair as [RapierRigidBody, RapierRigidBody];
    if (!run.launched) {
      dieBodies.forEach((body, index) => toss(body, index, run.attempt, releaseTransforms?.[index]));
      run.launched = true;
      run.attemptStarted = run.elapsed;
      run.stableFor = 0;
      motion.current = "rolling";
      callbacks.current.onMotionChange?.("rolling");
      return;
    }
    const dt = Math.min(world.timestep, 0.1);
    run.elapsed += dt;
    const escaped = dieBodies.some((body) => {
      const p = body.translation();
      return !isInsideDiceZone(p);
    });
    const quiet = dieBodies.every((body) => {
      const velocity = body.linvel();
      const angular = body.angvel();
      return body.isSleeping() || (
        Math.hypot(velocity.x, velocity.y, velocity.z) < 0.045 &&
        Math.hypot(angular.x, angular.y, angular.z) < 0.1
      );
    });
    run.stableFor = quiet ? run.stableFor + dt : 0;
    const nextMotion = quiet ? "settling" : "rolling";
    if (motion.current !== nextMotion) {
      motion.current = nextMotion;
      callbacks.current.onMotionChange?.(nextMotion);
    }
    if (!escaped && run.elapsed - run.attemptStarted > 0.75 && run.stableFor > 0.4) {
      const results = dieBodies.map((body, index) => readDieResult(DEFINITIONS[DICE_TYPES.indexOf(run.dice[index])], body.rotation()));
      if (results.every((result) => result.readable)) {
        active.current = null;
        dieBodies.forEach((body) => body.sleep());
        callbacks.current.onRollComplete([results[0].value, results[1].value]);
        return;
      }
      // A die resting against another die or a rim gets a real new throw.
      run.launched = false;
      run.attempt += 1;
    } else if (escaped || run.elapsed - run.attemptStarted > 5) {
      run.launched = false;
      run.attempt += 1;
    }
    if (run.attempt > 2 || run.elapsed > 14) {
      active.current = null;
      callbacks.current.onRollError?.();
    }
  });

  return <>{selectedDice.map((sides, index) => (
    <PhysicalDie
      key={sides}
      sides={sides}
      index={index}
      fading={fading}
      resolved={resolved}
      result={results?.[index]}
      release={releaseTransforms?.[index]}
      onImpact={() => { if (!impactEmitted.current) { impactEmitted.current = true; emitDiceCue("dice_hit_table", rollId); } }}
      bodyRef={(body) => {
        if (body) bodies.current[sides] = body;
        else delete bodies.current[sides];
      }}
    />
  ))}</>;
}

/** Invisible collision geometry follows the oval tabletop and its physical rim. */
export function DiceTableCollider() {
  const rim = tableRimSegments;
  const surface = tableCollisionGeometry;
  return <RigidBody type="fixed" colliders={false} name="dice-table-collider">
    <TrimeshCollider args={[surface.vertices, surface.indices]} friction={0.9} restitution={0.16} />
    <CuboidCollider args={surface.halfExtents} position={surface.position} friction={0.9} restitution={0.16} />
    {getDiceZoneColliders().map((wall, index) => <CuboidCollider key={`zone-${index}`}
      args={wall.halfExtents} position={wall.position} friction={0.65} restitution={0.18} />)}
    {rim.map((segment, index) => <CuboidCollider
      key={index}
      args={[segment.length / 2 + 0.015, 0.13, sceneProportions.safety.rimHalfWidth]}
      position={[segment.x, 0.08, segment.z]}
      rotation={[0, segment.angle, 0]}
      friction={0.7}
      restitution={0.2}
    />)}
  </RigidBody>;
}
