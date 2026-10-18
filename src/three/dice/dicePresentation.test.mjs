import test from 'node:test';
import assert from 'node:assert/strict';
import {Euler,Quaternion,Vector3,PerspectiveCamera} from 'three';
import {getResponsiveCameraComposition} from '../cameraComposition.ts';
import {getResultLayout,getResultOrientation,presentationEase} from './dicePresentation.ts';
import {createDieDefinition} from './diceGeometry.ts';
import {dicePresentation,getDieVisualOffset} from './dicePresentation.ts';
import {tableLayout} from '../utils/tableLayout.ts';
import {diceZoneBounds} from './diceZone.ts';
test('visual dice reduction preserves orientation and contact in every face orientation',()=>{
 for(const sides of [4,6,8,10]) {
  const d=createDieDefinition(sides);
  const before=Array.from(d.hull);
  const rotations=d.faces.map(f=>new Quaternion().setFromUnitVectors(f.normal,new Vector3(0,1,0)));
  rotations.push(new Quaternion().setFromEuler(new Euler(.4,.7,1.2)));
  for(const q of rotations) {
   const offset=getDieVisualOffset(d,q,new Vector3(),new Vector3(),new Quaternion());
   const bottom=Math.min(...d.vertices.map(v=>v.clone().applyQuaternion(q).y));
   const visualBottom=Math.min(...d.vertices.map(v=>v.clone().multiplyScalar(dicePresentation.scale).add(offset).applyQuaternion(q).y));
   assert(Math.abs(bottom-visualBottom)<1e-7);
   assert(offset.clone().applyQuaternion(q).setY(0).length()<1e-7);
  }
  assert.deepEqual(Array.from(d.hull),before);
 }
});
test('central piles form one separated row outside the unchanged dice zone',()=>{
 const piles=Object.values(tableLayout);
 assert(piles.every(p=>p[2]===piles[0][2]));
 assert(piles.every(p=>p[0]-.5>diceZoneBounds.maxX));
 for(let i=1;i<piles.length;i++)assert(piles[i][0]-piles[i-1][0]>1.1);
});

test('every presented value faces the camera and its label is upright, including D4 vertex convention',()=>{
 for(const sides of [4,6,8,10]) {
  const d=createDieDefinition(sides);
  const hull=Array.from(d.hull);
  for(let value=1;value<=sides;value++) {
   const q=getResultOrientation(d,value);
   const face=sides===4?d.faces.find(f=>f.indices.includes(value-1)):d.faces.find(f=>f.value===value);
   assert(face.normal.clone().applyQuaternion(q).distanceTo(new Vector3(0,0,1))<1e-7);
   const up=sides===4?d.vertices[value-1].clone().sub(face.center).normalize():sides===6
    ?d.vertices[face.indices[1]].clone().sub(d.vertices[face.indices[2]]).normalize()
    :d.vertices[face.indices[0]].clone().sub(face.center).normalize();
   assert(up.applyQuaternion(q).distanceTo(new Vector3(0,1,0))<1e-7);
  }
  assert.deepEqual(Array.from(d.hull),hull);
 }
});
test('presentation remains visible, separate and clear of the piles at responsive sizes',()=>{
 for(const [width,height] of [[1920,1080],[1366,768],[1024,768],[844,390],[667,375],[952,427],[1280,800]]) {
  const frame=getResponsiveCameraComposition(width,height);
  const camera=new PerspectiveCamera(frame.fov,width/height,.1,110);
  camera.position.fromArray(frame.position);camera.lookAt(new Vector3(...frame.target));camera.updateMatrixWorld();
  const before=camera.matrixWorld.clone();
  const layout=getResultLayout(camera,width,height);
  const projected=layout.positions.map(p=>p.clone().project(camera));
  assert(projected[0].x<projected[1].x);
  for(const p of projected) {
   assert(p.x>-0.65&&p.x<0,'clear of left panel and piles');
   assert(p.y>-.1&&p.y<.2,'below portraits, above hand');
  }
  assert(layout.positions.every(p=>p.y>0.55),'moderate elevation over table');
  assert(layout.pixels>=50&&layout.pixels<=76);
  assert(camera.matrixWorld.equals(before),'presentation must never write the camera');
 }
});
test('levitation easing is continuous, bounded and stationary at both ends',()=>{
 assert.equal(presentationEase(0),0);assert.equal(presentationEase(1),1);
 assert.equal(presentationEase(-1),0);assert.equal(presentationEase(2),1);
 let previous=0;
 for(let i=0;i<=100;i++) {const t=presentationEase(i/100);assert(t>=previous&&t<=1);previous=t;}
 assert(presentationEase(.0001)/.0001<.001);
 assert((1-presentationEase(.9999))/.0001<.001);
});
