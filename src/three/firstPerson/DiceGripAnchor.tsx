import { useEffect, useMemo } from "react";
import type { DiceType } from "../../game/state/types";
import { createDieDefinition, createDieGeometry } from "../dice/diceGeometry";
import { createDieTexture } from "../dice/diceTexture";
import { getGripOffset, getGripRotation } from "./diceRelease";

function HeldDie({ sides, index }: { sides: DiceType; index: number }) {
  const resources = useMemo(() => {
    const definition = createDieDefinition(sides);
    return { geometry: createDieGeometry(definition), texture: createDieTexture(definition), offset: getGripOffset(sides, index), rotation: getGripRotation(sides) };
  }, [sides, index]);
  useEffect(() => () => { resources.geometry.dispose(); resources.texture.dispose(); }, [resources]);
  return <mesh name={`held-d${sides}`} position={resources.offset} quaternion={resources.rotation} geometry={resources.geometry} castShadow receiveShadow dispose={null}>
    <meshPhysicalMaterial map={resources.texture} roughness={0.34} metalness={0.08} clearcoat={0.3} emissive="#5a1980" emissiveIntensity={0.08}/>
  </mesh>;
}
/** Visual meshes only. No collider or rigid body exists while the hand owns the dice. */
export function DiceGripAnchor({ dice }: { dice: [DiceType, DiceType] }) {
  return <>{dice.map((sides, index) => <HeldDie key={sides} sides={sides} index={index}/>)}</>;
}
