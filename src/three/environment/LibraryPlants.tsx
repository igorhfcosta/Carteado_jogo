import { useEffect, useMemo } from 'react';
import { Color, CylinderGeometry, Float32BufferAttribute, PlaneGeometry, Quaternion, TorusGeometry, Vector3, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { libraryComposition as layout } from './libraryComposition';

function merge(parts: BufferGeometry[]) {
  const result = mergeGeometries(parts)!;
  parts.forEach(part => part.dispose());
  return result;
}

function foliage(hanging: boolean, count: number) {
  const leaves: BufferGeometry[] = [], stems: BufferGeometry[] = [];
  for (let i=0; i<count; i++) {
    const angle = i*2.4;
    const start = hanging ? new Vector3(Math.cos(angle)*.12, .7-i*.14, .5) :
      new Vector3(Math.cos(angle)*.12, .95+i%3*.13, Math.sin(angle)*.12);
    const direction = new Vector3(Math.cos(angle)*.85, hanging ? -.65 : .85, Math.sin(angle)*.5+.25).normalize();
    const rotation = new Quaternion().setFromUnitVectors(new Vector3(0,1,0), direction);
    const leaf = new PlaneGeometry(1,1,4,8);
    const vertices = leaf.getAttribute('position');
    const length = hanging ? .6+i%3*.07 : 1.05+i%4*.12;
    const width = hanging ? .38 : .65;
    for(let v=0; v<vertices.count; v++) {
      const t=vertices.getY(v)+.5;
      vertices.setXYZ(v, vertices.getX(v)*width*Math.sin(t*Math.PI), t*length,
        Math.sin(t*Math.PI)*.12+t*t*.15);
    }
    leaf.computeVertexNormals();
    leaf.applyQuaternion(rotation); leaf.translate(start.x,start.y,start.z);
    const color = new Color(i%3===0?'#637448':i%3===1?'#49613c':'#596c43');
    const colors = new Float32Array(vertices.count*3);
    for(let v=0; v<vertices.count; v++) color.toArray(colors,v*3);
    leaf.setAttribute('color',new Float32BufferAttribute(colors,3));
    leaves.push(leaf);
    const from = new Vector3(0,.72,0), toward = start.clone().sub(from);
    const stem = new CylinderGeometry(.012,.016,Math.max(.01,toward.length()),5);
    stem.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0,1,0),toward.normalize()));
    const center=from.add(start).multiplyScalar(.5);
    stem.translate(center.x,center.y,center.z); stems.push(stem);
  }
  return { leaves: merge(leaves), stems: merge(stems) };
}

/** Curved, pointed leaves replace the old cluster of six ellipsoids. */
export function LibraryPlants({ lowQuality }: { lowQuality: boolean }) {
  const resources = useMemo(() => {
    const body = new CylinderGeometry(.44,.32,.8,12).translate(0,.4,0);
    const rim = new TorusGeometry(.425,.035,6,18).rotateX(Math.PI/2).translate(0,.79,0);
    return { pot: merge([body,rim]), floor: foliage(false,lowQuality?9:12), hanging: foliage(true,lowQuality?7:10) };
  }, [lowQuality]);
  useEffect(()=>()=>{
    resources.pot.dispose();
    resources.floor.leaves.dispose();resources.floor.stems.dispose();
    resources.hanging.leaves.dispose();resources.hanging.stems.dispose();
  },[resources]);
  const top=layout.shelf.firstShelfY+layout.shelf.rows*layout.shelf.pitch+.2;
  const plants=[{position:layout.plant, scale:layout.plantScale, foliage:resources.floor},
    ...(layout.trailingPlants?layout.backShelfX.map(x=>({
      position:[x+Math.sign(x)*1.12,top,layout.backShelfZ+.04] as [number,number,number],
      scale:.65,foliage:resources.hanging,
    })):[])];
  return <group name="library-plants">{plants.map((plant,index)=><group key={index} position={plant.position} scale={plant.scale}>
    <mesh geometry={resources.pot}><meshStandardMaterial color="#6c5039" roughness={.95} /></mesh>
    <mesh geometry={plant.foliage.stems}><meshStandardMaterial color="#405136" roughness={1} /></mesh>
    <mesh geometry={plant.foliage.leaves}><meshStandardMaterial vertexColors side={2} roughness={1} emissive="#273321" emissiveIntensity={.1} /></mesh>
  </group>)}</group>;
}

