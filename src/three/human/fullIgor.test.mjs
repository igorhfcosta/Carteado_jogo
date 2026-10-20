import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Vector3} from 'three';
import {loadRigAsset} from '../rig/loadRigAsset.test-utils.mjs';
import {createFullIgor,ConnectedArmPose,frameFullBody,humanArmChains} from './fullIgorRig.ts';
import {defaultHumanSettings,getHandSupports,handBlend,resetHandAdjustments} from './humanSettings.ts';

function loadCompleteIgor(){
 const scene=loadRigAsset('igor_final_rigged.glb');
 const bytes=fs.readFileSync('public/models/characters/igor_final_rigged.glb'),length=bytes.readUInt32LE(12);
 const doc=JSON.parse(bytes.subarray(20,20+length)),bin=bytes.subarray(28+length),accessor=doc.accessors[5],view=doc.bufferViews[accessor.bufferView];
 const start=(view.byteOffset??0)+(accessor.byteOffset??0),raw=bin.subarray(start,start+accessor.count*4);
 const indices=new Uint32Array(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength));
 scene.traverse(n=>{if(n.isSkinnedMesh)n.geometry.setIndex(Array.from(indices));});return scene;
}

test('human Igor keeps the complete source mesh, indices and rig, with an independent skeleton',()=>{
 const source=loadCompleteIgor(),model=createFullIgor(source);let original;source.traverse(n=>{if(n.isSkinnedMesh)original=n;});
 const mesh=model.rig.meshes[0];
 assert.equal(mesh.geometry,original.geometry);assert.equal(mesh.material,original.material);
 assert.equal(mesh.geometry.getAttribute('position').count,122888);assert.equal(mesh.geometry.index.count,682332);
 assert.equal(mesh.geometry.drawRange.count,Infinity);assert(mesh.visible);
 assert.equal(model.rig.bones.length,34);assert.notEqual(mesh.skeleton,original.skeleton);
 const before=original.skeleton.bones.map(b=>b.quaternion.toArray());model.rig.bones[7].rotation.x+=.5;
 assert.deepEqual(original.skeleton.bones.map(b=>b.quaternion.toArray()),before);
});

test('whole-body framing places non-arm skin below the view, while connected arms retain every imported bone position',()=>{
 const model=createFullIgor(loadCompleteIgor()),rig=model.rig,solver=new ConnectedArmPose(rig),group=new Group();
 const positions=rig.bones.map(b=>b.position.toArray()),scales=rig.bones.map(b=>b.scale.toArray());
 const shoulder=rig.bones[7].getWorldPosition(new Vector3()).add(rig.bones[17].getWorldPosition(new Vector3())).multiplyScalar(.5);
 group.add(rig.scene);const v=new Vector3();
 for(const [width,height,cardWidth,fov] of [[1366,768,96,44],[1024,768,84,44],[844,390,70,47],[800,360,70,47]]){
  for(const span of [cardWidth,cardWidth*3,Math.min(width*.75,750)]){
   const c=defaultHumanSettings(),bounds={left:(width-span)/2,right:(width+span)/2,bottom:height-32,cardWidth,count:7,visible:true};
   const targets=getHandSupports(bounds,width,height,c),unit=5*Math.tan(fov*Math.PI/360)/height,scale=900*targets.responsive*unit;
   const placement=frameFullBody(model.body,shoulder,scale,fov,unit,c.rotation);
   group.position.copy(placement.position);group.quaternion.copy(placement.quaternion);group.scale.setScalar(scale);group.updateMatrixWorld(true);solver.reset();
   for(const side of ['left','right']){
    const p=new Vector3(targets[side][0]*unit,targets[side][1]*unit,-2.5);
    solver.solve(side,rig.scene.worldToLocal(p.clone()),c[side],0,0);
    const wrist=rig.bones[humanArmChains[side][2]].getWorldPosition(new Vector3());
    assert(wrist.distanceTo(p)/unit<55,`${width} support must stay close to the fan`);
   }
   assert.deepEqual(rig.bones.map(b=>b.position.toArray()),positions,'never detach shoulder roots or move bone translations');
   assert.deepEqual(rig.bones.map(b=>b.scale.toArray()),scales,'never stretch bones');
   const k=Math.tan(fov*Math.PI/360),mesh=rig.meshes[0],joints=mesh.geometry.getAttribute('skinIndex'),weights=mesh.geometry.getAttribute('skinWeight');
   mesh.skeleton.update();let highest=-Infinity;
   for(let i=0;i<joints.count;i++){
    let arms=0;for(let n=0;n<4;n++){const b=Number(mesh.skeleton.bones[joints.getComponent(i,n)].name.slice(5));if(b>=7&&b<=15||b>=17&&b<=25)arms+=weights.getComponent(i,n);}
    if(arms>.02)continue;
    mesh.getVertexPosition(i,v);mesh.localToWorld(v);highest=Math.max(highest,(v.y-k*v.z)/unit);
   }
   assert(highest<-10,`body remains below the frame: ${highest}px`);
  }
 }
});

test('support spread follows measured width, stays bounded, and opens further for wide fans',()=>{
 for(const width of [1920,1024,844]){
  const c=defaultHumanSettings();let previous=0;
  for(const span of [90,180,350,700]){
   const b={left:width/2-span/2,right:width/2+span/2,bottom:700,cardWidth:96,count:7,visible:true};
   const support=getHandSupports(b,width,768,c),opening=support.right[0]-support.left[0];
   assert(opening>=previous);assert(opening<=500);previous=opening;
   const fixed=getHandSupports(b,width,768,{...c,automatic:false});
   assert.equal(fixed.left[0],-40*fixed.responsive);assert.equal(fixed.right[0],40*fixed.responsive);
   if(span===700)assert(opening>420*support.responsive,'wide fan is more open than the previous cap at the same scale');
  }
 }
});

test('clipped fans bound count influence and swapped limits; offsets and rotations reset independently',()=>{
 const c=defaultHumanSettings(),b={left:0,right:350,bottom:700,cardWidth:96,count:7,visible:true};
 const gap=(bounds,settings)=>{const p=getHandSupports(bounds,800,768,settings);return p.right[0]-p.left[0];};
 assert(gap({...b,count:13},c)>gap(b,c));
 assert.equal(gap({...b,count:1000},c),350*.92);
 assert.equal(gap(b,{...c,minDistance:500,maxDistance:80}),gap(b,c));
 assert(gap({...b,right:585,cardWidth:78,count:13},c)>=gap({...b,right:552,cardWidth:96,count:7},c),'dense cards cannot reduce the reach budget');
 const edited={...c,position:[1,2,3],widthFactor:1,left:{...c.left,support:[5,6,7],wrist:[8,9,10]}};
 const offsets=resetHandAdjustments(edited,'offsets');assert.deepEqual(offsets.left.support,[0,0,0]);assert.deepEqual(offsets.left.wrist,[8,9,10]);assert.equal(offsets.widthFactor,1);
 const rotations=resetHandAdjustments(edited,'rotations');assert.deepEqual(rotations.left.support,[5,6,7]);assert.deepEqual(rotations.left.wrist,[0,0,0]);
 const hands=resetHandAdjustments(edited,'hands');assert.equal(hands.widthFactor,c.widthFactor);assert.deepEqual(hands.position,[1,2,3]);assert.deepEqual(edited.left.support,[5,6,7]);
});

test('opening interpolation converges without overshoot at different frame rates and honors reduced motion',()=>{
 for(const rate of [30,60,120]){
  let x=0;for(let i=0;i<rate;i++){x+=(1-x)*handBlend(1/rate,12);assert(x>=0&&x<=1);}
  assert(Math.abs(x-(1-Math.exp(-12)))<1e-12);
 }
 assert.equal(handBlend(.016,12,true),1);assert.equal(handBlend(.016,0),1);assert.equal(handBlend(0,12),0);
});
