import { useEffect, useMemo } from 'react';
import { BackSide, MeshBasicMaterial, type BufferGeometry } from 'three';

/** Borrow the die geometry; own and dispose only the lightweight silhouette material. */
export function ResultOutline({ geometry }: { geometry: BufferGeometry }) {
  const material = useMemo(() => new MeshBasicMaterial({
    color: '#cf9cf5', side: BackSide, transparent: true, opacity: 0.55, depthWrite: false,
  }), []);
  useEffect(() => () => material.dispose(), [material]);
  return <mesh geometry={geometry} material={material} scale={1.035} dispose={null} />;
}
