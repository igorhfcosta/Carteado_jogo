import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3, Group } from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import {loadRigAsset} from '../rig/loadRigAsset.test-utils.mjs';
import {characterRegistry,getTableCharacterId,getCharacterPosition,resolveCharacter,DEFAULT_CHARACTER_ID} from './characterRegistry.ts';
import {getPlayerPositions} from '../utils/playerPositions.ts';
import {resolveCardAnchor,cardFanTransform} from '../rig/cardAnchors.ts';
import {defaultRigControls} from '../rig/rigTypes.ts';
import {prepareRig} from '../rig/rigProfile.ts';

for(const id of ['ana','igor','rogerio']) {
 test(`${id}: supplied GLB validates its own rig, seated pose and isolated skeleton`,()=>{
  const character=characterRegistry[id],source=loadRigAsset(`${id}_final_rigged.glb`);
  assert.equal(prepareRig(clone(source)).validProfile,false,'new asset must not impersonate legacy fingerprint');
  const rig=character.rigProfile.prepare(clone(source)),other=character.rigProfile.prepare(clone(source));
  assert(rig.validProfile);assert.equal(rig.bones.length,34);assert.equal(rig.meshes.length,1);
  const lengths=rig.bones.map(b=>b.position.length());
  const weights=Array.from(rig.meshes[0].geometry.getAttribute('skinWeight').array);
  for(const pose of ['seated','table','raise','reach','grip']) {
   rig.bones.forEach((b,i)=>b.quaternion.copy(rig.poses[pose][i]));rig.scene.updateMatrixWorld(true);rig.meshes[0].skeleton.update();
   rig.bones.forEach((b,i)=>assert(Math.abs(b.position.length()-lengths[i])<1e-9));
   const mesh=rig.meshes[0],point=new Vector3();
   for(let i=0;i<mesh.geometry.getAttribute('position').count;i+=131){mesh.getVertexPosition(i,point);assert(point.toArray().every(Number.isFinite));assert(point.length()<2,'no exploding skin deformation');}
  }
  assert.deepEqual(Array.from(rig.meshes[0].geometry.getAttribute('skinWeight').array),weights);
  assert(other.bones.every((b,i)=>b.quaternion.equals(other.rest[i])),'independent second instance');
  const broken=clone(source);broken.getObjectByName('bone_5').name='unknown';assert.equal(character.rigProfile.prepare(broken).validProfile,false);
 });
 test(`${id}: seated hip, approved arm directions and held-card contact stay aligned`,()=>{
  const c=characterRegistry[id],rig=c.rigProfile.prepare(loadRigAsset(`${id}_final_rigged.glb`));
  rig.bones.forEach((b,i)=>b.quaternion.copy(rig.poses.table[i]));rig.scene.updateMatrixWorld(true);
  const point=i=>rig.bones[i].getWorldPosition(new Vector3());
  for(const [arm,elbow,wrist,side]of [[7,8,9,1],[17,18,19,-1]]) {
   assert(point(elbow).sub(point(arm)).normalize().distanceTo(new Vector3(side*.24,-.5,.83).normalize())<1e-5);
   assert(point(wrist).sub(point(elbow)).normalize().distanceTo(new Vector3(-side*.08,.16,.987).normalize())<1e-5);
   assert(rig.bones[wrist].quaternion.equals(rig.rest[wrist]),'neutral wrist');
  }
  const position=getCharacterPosition(c,rig.hip,{scale:c.placement.scale,yaw:0,height:0,seated:true});
  assert(rig.hip.clone().multiplyScalar(c.placement.scale).add(position).distanceTo(new Vector3(...c.placement.seatedHip))<1e-7);
  const controls=defaultRigControls(c),config=controls.anchors[controls.activeAnchor],socket=resolveCardAnchor(rig,config);assert(socket);
  const contact=socket.bone.localToWorld(socket.position.clone());
  const palm=config.palmBones.map(name=>rig.scene.getObjectByName(name).getWorldPosition(new Vector3())).reduce((a,b)=>a.add(b),new Vector3()).multiplyScalar(.5);
  assert(contact.distanceTo(palm)<.10,'bounded palm correction in model units');
  for(let count=1;count<=7;count++) {
   const held=cardFanTransform(count-1,count,config.fan);
   assert(new Vector3(0,-config.fan.cardScale*.6,0).applyAxisAngle(new Vector3(0,0,1),held.rotation[2]).add(new Vector3(...held.position)).length()<1e-8);
  }
  const cloneControls=defaultRigControls(c);controls.anchors[controls.activeAnchor].position[0]+=1;
  assert.notEqual(cloneControls.anchors[cloneControls.activeAnchor].position[0],controls.anchors[controls.activeAnchor].position[0]);
 });
}
test('screen-relative model mapping for 2/3/4 players and rotated local player order',()=>{
 for(const count of [2,3,4]) {
  const players=Array.from({length:count},(_,i)=>({id:`p${i}`,seat:['bottom','top','left','right'][i]}));
  for(const local of players) {
   for(const seat of getPlayerPositions(players,local.id).filter(s=>!s.isLocal)) {
    const expected=seat.position[0]<-3?'ana':seat.position[0]>3?'rogerio':'igor';
    const id=getTableCharacterId(seat.position);assert.equal(id,expected);
    assert.equal(resolveCharacter({...seat.player,characterId:DEFAULT_CHARACTER_ID},id).id,expected,'table mapping overrides legacy player preference');
   }
  }
 }
 assert.equal(getTableCharacterId([-5.05,-.08,-.7]),'ana');assert.equal(getTableCharacterId([0,-.08,-3.8]),'igor');assert.equal(getTableCharacterId([5.05,-.08,-.7]),'rogerio');
 assert.equal(characterRegistry.igor.rigProfile.prepare(new Group()).validProfile,false);
});
