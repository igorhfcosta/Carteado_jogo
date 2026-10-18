import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AxesHelper, Color, InstancedMesh, Matrix4, Quaternion, Vector3, type BufferGeometry } from 'three';
import type { RigData } from './rigProfile';

/** One instanced marker draw + one line draw, in the existing game Canvas. */
export function RigSkeleton({rig,selected,onSelect}:{rig:RigData;selected:number;onSelect:(index:number)=>void}) {
  const markers=useRef<InstancedMesh>(null),axes=useRef<AxesHelper>(null);
  const lines=useRef<BufferGeometry>(null);
  const data=useMemo(()=>{
    const edges=rig.bones.flatMap((bone,i)=>{const parent=rig.bones.findIndex(b=>b===bone.parent);return parent<0?[]:[[parent,i]];});
    return {edges,points:rig.bones.map(()=>new Vector3()),positions:new Float32Array(edges.length*6),
      inverse:new Matrix4(),matrix:new Matrix4(),identity:new Quaternion(),scale:new Vector3(1,1,1),normal:new Color('#7de5ff'),active:new Color('#ffd075')};
  },[rig]);
  useFrame(()=>{
    if(!markers.current)return;
    rig.scene.updateWorldMatrix(true,true);
    data.inverse.copy(rig.scene.matrixWorld).invert();
    rig.bones.forEach((bone,i)=>{
      const p=data.points[i].setFromMatrixPosition(bone.matrixWorld).applyMatrix4(data.inverse);
      data.scale.setScalar(i===selected?1.5:1);
      markers.current!.setMatrixAt(i,data.matrix.compose(p,data.identity,data.scale));
      markers.current!.setColorAt(i,i===selected?data.active:data.normal);
    });
    markers.current.instanceMatrix.needsUpdate=true;
    if(markers.current.instanceColor)markers.current.instanceColor.needsUpdate=true;
    markers.current.computeBoundingSphere();
    data.edges.forEach(([a,b],i)=>{data.points[a].toArray(data.positions,i*6);data.points[b].toArray(data.positions,i*6+3);});
    const attribute=lines.current?.getAttribute('position');
    if(attribute)attribute.needsUpdate=true;
    if(axes.current&&rig.bones[selected])axes.current.matrix.multiplyMatrices(data.inverse,rig.bones[selected].matrixWorld);
  });
  return <group name="rig-debug-skeleton">
    <lineSegments frustumCulled={false} renderOrder={1000}>
      <bufferGeometry ref={lines}><bufferAttribute attach="attributes-position" args={[data.positions,3]}/></bufferGeometry>
      <lineBasicMaterial color="#7de5ff" depthTest={false} depthWrite={false} transparent opacity={.9}/>
    </lineSegments>
    <instancedMesh ref={markers} args={[undefined,undefined,rig.bones.length]} frustumCulled={false} renderOrder={1001}
      onPointerDown={event=>{if(event.instanceId!==undefined){event.stopPropagation();onSelect(event.instanceId);}}}>
      <sphereGeometry args={[.012,8,6]}/><meshBasicMaterial depthTest={false} depthWrite={false} toneMapped={false}/>
    </instancedMesh>
    <axesHelper ref={axes} args={[.065]} matrixAutoUpdate={false} renderOrder={1002} onUpdate={a=>{for(const material of Array.isArray(a.material)?a.material:[a.material]){material.depthTest=false;material.depthWrite=false;}}}/>
  </group>;
}
