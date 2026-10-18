import { useCallback, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { PerspectiveCamera } from "@react-three/drei";
import { Vector3, type PerspectiveCamera as Camera } from "three";
import { cameraComposition as composition, getCameraComposition, getResponsiveCameraComposition, previousCameraComposition } from './cameraComposition';

export function GameCamera({ focusDice = false }: { focusDice?: boolean }) {
  const camera = useRef<Camera>(null);
  const target = useRef(new Vector3(...composition.target));
  const responsiveTarget = useRef(new Vector3(...composition.target));
  const destination = useRef(new Vector3());
  const initialized = useRef(false);
  const size = useThree((state) => state.size);
  const aspect = size.width / Math.max(1, size.height);
  const frame = useMemo(
    () => getResponsiveCameraComposition(size.width, size.height),
    [size.width, size.height],
  );

  // Keep fog depth tied to the approved desktop composition.
  const previous = getCameraComposition(aspect, previousCameraComposition);
  const distance = Math.hypot(previous.position[1] - previous.target[1], previous.position[2] - previous.target[2]);

  useLayoutEffect(() => {
    if (!camera.current) return;
    responsiveTarget.current.fromArray(frame.target);
    if (!initialized.current) {
      target.current.copy(responsiveTarget.current);
      initialized.current = true;
    }
    camera.current.aspect = aspect;
    camera.current.fov = frame.fov;
    camera.current.position.fromArray(frame.position);
    camera.current.updateProjectionMatrix();
    camera.current.lookAt(target.current);
  }, [aspect, frame]);

  useFrame((_, delta) => {
    destination.current.copy(responsiveTarget.current);
    if (focusDice) { destination.current.x += composition.diceOffset[0]; destination.current.z += composition.diceOffset[2]; }
    target.current.lerp(destination.current, 1 - Math.exp(-Math.min(delta, 0.05) * 3));
    camera.current?.lookAt(target.current);
  });
  const orientCamera = useCallback((value: Camera) => value.lookAt(target.current), []);
  return <><fog attach="fog" args={["#241e19", distance + 9, distance + 32]} /><PerspectiveCamera ref={camera} makeDefault fov={frame.fov} aspect={aspect}
    position={frame.position} near={composition.near} far={composition.far}
    onUpdate={orientCamera} /></>;
}
