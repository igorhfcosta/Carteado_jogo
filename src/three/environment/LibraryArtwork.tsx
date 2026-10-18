import { useEffect, useMemo } from 'react';
import { Shape, ShapeGeometry, type Texture } from 'three';
import { libraryComposition } from './libraryComposition';

const ridges = [
  { color: '#7b596b', points: [[-.82,-.05],[-.53,.49],[-.3,.22],[.03,.65],[.33,.29],[.6,.55],[.82,.19]] },
  { color: '#70504f', points: [[-.82,-.35],[-.47,.13],[-.13,-.03],[.21,.24],[.58,-.13],[.82,.05]] },
  { color: '#4b3d49', points: [[-.82,-.55],[-.51,-.3],[-.2,-.54],[.17,-.25],[.48,-.5],[.82,-.3]] },
];

/** Small geometric painting in a physical frame, never a scene backdrop. */
export function LibraryArtwork({ wood }: { wood: Texture }) {
  const geometry = useMemo(() => ridges.map(ridge => {
    const shape = new Shape();
    shape.moveTo(-.82, -1.05);
    ridge.points.forEach(([x,y]) => shape.lineTo(x,y));
    shape.lineTo(.82, -1.05); shape.closePath();
    return new ShapeGeometry(shape);
  }), []);
  useEffect(() => () => geometry.forEach(item => item.dispose()), [geometry]);
  return <group name="library-artwork" position={libraryComposition.frame}>
    <mesh><boxGeometry args={[1.94, 2.37, .12]} /><meshStandardMaterial color="#795638" map={wood} roughness={.8} /></mesh>
    <mesh position={[0,0,.065]}><planeGeometry args={[1.72,2.15]} /><meshStandardMaterial color="#876555" roughness={1} /></mesh>
    {ridges.map((ridge,index) => <mesh key={index} geometry={geometry[index]} position={[0,0,.072+index*.004]}>
      <meshStandardMaterial color={ridge.color} roughness={1} />
    </mesh>)}
  </group>;
}
