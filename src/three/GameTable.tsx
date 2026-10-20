import { useEffect, useMemo } from "react";
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";
import { useRenderLifecycle } from './renderDiagnostics';
import { sceneProportions, tableSurface } from './sceneProportions';

/** Procedural felt, generated once and released with the scene. No downloaded assets. */
function useFeltTexture() {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const context = canvas.getContext("2d")!;
    const pixels = context.createImageData(128, 128);
    let seed = 417;
    for (let index = 0; index < pixels.data.length; index += 4) {
      seed = (seed * 16807) % 2147483647;
      const grain = 186 + (seed % 54);
      pixels.data[index] = grain;
      pixels.data[index + 1] = grain;
      pixels.data[index + 2] = grain;
      pixels.data[index + 3] = 255;
    }
    context.putImageData(pixels, 0, 0);
    const result = new CanvasTexture(canvas);
    result.wrapS = result.wrapT = RepeatWrapping;
    result.repeat.set(18, 12);
    result.colorSpace = SRGBColorSpace;
    return result;
  }, []);
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}

/** Visual table only. DicePhysics owns the single matching collision surface at y=0. */
export function GameTable() {
  useRenderLifecycle('Table');
  const felt = useFeltTexture();
  const scale = sceneProportions.table;
  return (
    <group name="game-table">
      <mesh position={[0, -0.25, 0]} scale={[5.65*scale.outer, 1, 3.85*scale.outer]} castShadow receiveShadow>
        <cylinderGeometry args={[1, 1, 0.44, 96]} />
        <meshStandardMaterial color="#191518" roughness={0.58} metalness={0.06} />
      </mesh>
      <mesh position={[0, -0.085, 0]} scale={[5.43*scale.trim, 1, 3.63*scale.trim]} receiveShadow>
        <cylinderGeometry args={[1, 1, 0.13, 96]} />
        <meshStandardMaterial color="#2a2023" roughness={0.6} />
      </mesh>
      <mesh position={[0, -0.025, 0]} scale={[tableSurface.radiusX, 1, tableSurface.radiusZ]} receiveShadow>
        <cylinderGeometry args={[1, 1, 0.05, 96]} />
        <meshStandardMaterial color="#3e285e" map={felt} roughness={0.98} metalness={0} />
      </mesh>
      <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[tableSurface.radiusX+.04, tableSurface.radiusZ+.04, 1]}>
        <torusGeometry args={[1, 0.004, 6, 128]} />
        <meshStandardMaterial color="#a583d7" emissive="#8651b4" emissiveIntensity={0.65} />
      </mesh>
      <mesh position={[0, -0.34, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[5.64*scale.outer, 3.84*scale.outer, 1]}>
        <torusGeometry args={[1, 0.003, 5, 96]} />
        <meshStandardMaterial color="#b68165" emissive="#bd7248" emissiveIntensity={0.6} />
      </mesh>
      <mesh position={[0, -1.21, 0]} scale={[2.9*scale.base, 1, 1.5*scale.base]} castShadow>
        <cylinderGeometry args={[0.9, 1.05, 1.7, 48]} />
        <meshStandardMaterial color="#160f1c" roughness={0.64} metalness={0.2} />
      </mesh>
      <mesh position={[0, -2.1, 0]} scale={[3.2*scale.base, 1, 1.8*scale.base]} receiveShadow>
        <cylinderGeometry args={[1, 1.05, 0.16, 48]} />
        <meshStandardMaterial color="#251c2c" roughness={0.62} metalness={0.2} />
      </mesh>
    </group>
  );
}

