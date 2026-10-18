import fs from 'node:fs';
import { Bone, BufferGeometry, BufferAttribute, Group, Matrix4, MeshStandardMaterial, Skeleton, SkinnedMesh } from 'three';
export function loadRigAsset(filename='meu-personagem.glb'){
 const bytes=fs.readFileSync(`public/models/characters/${filename}`);
 const length=bytes.readUInt32LE(12),g=JSON.parse(bytes.subarray(20,20+length)),bin=bytes.subarray(28+length);
 const accessor=index=>{const a=g.accessors[index],v=g.bufferViews[a.bufferView],arity={VEC3:3,VEC4:4,SCALAR:1,MAT4:16}[a.type];const T=a.componentType===5126?Float32Array:a.componentType===5121?Uint8Array:Uint16Array;const start=(v.byteOffset??0)+(a.byteOffset??0);const copy=bin.subarray(start,start+a.count*arity*T.BYTES_PER_ELEMENT);return new BufferAttribute(new T(copy.buffer.slice(copy.byteOffset,copy.byteOffset+copy.byteLength)),arity);};
 const jointSet=new Set(g.skins[0].joints),nodes=g.nodes.map((n,i)=>{const node=jointSet.has(i)?new Bone():new Group();node.name=n.name;node.position.fromArray(n.translation??[0,0,0]);node.quaternion.fromArray(n.rotation??[0,0,0,1]);node.scale.fromArray(n.scale??[1,1,1]);return node;});
 g.nodes.forEach((n,i)=>(n.children??[]).forEach(child=>nodes[i].add(nodes[child])));
 const scene=new Group();g.scenes[0].nodes.forEach(i=>scene.add(nodes[i]));scene.updateMatrixWorld(true);
 const geometry=new BufferGeometry();geometry.setAttribute('position',accessor(0));geometry.setAttribute('skinIndex',accessor(3));geometry.setAttribute('skinWeight',accessor(4));
 const inverse=accessor(6),skeleton=new Skeleton(g.skins[0].joints.map(i=>nodes[i]),Array.from({length:inverse.count},(_,i)=>new Matrix4().fromArray(inverse.array,i*16)));
 const mesh=new SkinnedMesh(geometry,new MeshStandardMaterial());scene.add(mesh);mesh.bind(skeleton,new Matrix4());scene.updateMatrixWorld(true);return scene;
}
