import { useMemo, useRef, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { Matrix4, Quaternion, Vector3, type Mesh, type PerspectiveCamera } from 'three';
import type { DieDefinition } from './diceGeometry';
import { getResultLayout, getResultOrientation, presentationEase, resultPresentation } from './dicePresentation';

/** Moves only the rendered mesh. Sleeping Rapier bodies and measured results stay intact. */
export function useDiePresentation(mesh: RefObject<Mesh | null>, definition: DieDefinition, value: number | null, index: number) {
  const config = useMemo(() => ({
    orientation: value === null ? null : getResultOrientation(definition, value),
    reduced: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  }), [definition, value]);
  const animation = useRef({ config: null as typeof config | null,
    started: false, elapsed: 0, from: new Vector3(), rotation: new Quaternion(),
    scale: 1, inverse: new Quaternion(), target: new Vector3(), targetRotation: new Quaternion(),
    cameraMatrix: new Matrix4(), width: 0, height: 0, targetScale: 1,
  });

  useFrame(({ camera, size }, delta) => {
    const visual = mesh.current;
    const state = animation.current;
    if (state.config !== config) {
      state.config = config; state.started = false; state.elapsed = 0; state.width = 0;
    }
    if (!visual?.parent || !config.orientation) return;
    if (!state.started) {
      visual.getWorldPosition(state.from);
      visual.getWorldQuaternion(state.rotation);
      state.scale = visual.scale.x;
      state.started = true;
    }
    if (!camera.matrixWorld.equals(state.cameraMatrix) || size.width !== state.width || size.height !== state.height) {
      const layout = getResultLayout(camera as PerspectiveCamera, size.width, size.height);
      state.target.copy(layout.positions[index]);
      state.targetRotation.copy(camera.quaternion).multiply(config.orientation);
      // Radius varies across models; use their actual bounding sphere.
      state.targetScale = layout.diameter / (2 * visual.geometry.boundingSphere!.radius);
      state.cameraMatrix.copy(camera.matrixWorld); state.width = size.width; state.height = size.height;
    }
    state.elapsed += delta;
    const t = config.reduced ? 1 : presentationEase(state.elapsed / resultPresentation.duration);
    visual.position.copy(state.from).lerp(state.target, t);
    visual.parent.worldToLocal(visual.position);
    visual.parent.getWorldQuaternion(state.inverse).invert();
    visual.quaternion.copy(state.rotation).slerp(state.targetRotation, t).premultiply(state.inverse);
    visual.scale.setScalar(state.scale + (state.targetScale - state.scale) * t);
  });
}
