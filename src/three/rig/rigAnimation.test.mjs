import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { RigAnimationController, animationClips } from './rigAnimationController.ts';
import { RigMotion, registerRigMotion, listRigMotions } from './rigMotion.ts';
import { characterRegistry } from '../players/characterRegistry.ts';
import { loadRigAsset } from './loadRigAsset.test-utils.mjs';

const snapshot=(patch={})=>({playerId:'p',active:false,winner:false,finished:false,bought:0,discarded:0,skipped:0,rollId:0,resolved:false,rolling:false,playable:false,doubles:false,epoch:'match1',revision:1,connected:true,turn:1,bot:true,...patch});
const seeded=()=>{const c=new RigAnimationController(1,'ana');c.observe(snapshot(),0);return c;};

test('confirmed actions run once, discard leads to satisfaction and manual mode consumes events',()=>{
  const c=seeded();c.observe(snapshot({bought:1,revision:2}),1);assert.equal(c.clip,'draw');
  c.observe(snapshot({bought:1,revision:2}),1.1);assert.equal(c.diagnostics.executions,1);
  c.observe(snapshot({bought:1,discarded:1,revision:3}),2);assert.equal(c.clip,'discard');c.tick(3);assert.equal(c.clip,'satisfied');
  c.preview('surprise');c.tick(4);c.observe(snapshot({bought:2,discarded:1,revision:4}),4);assert.equal(c.clip,'surprise');c.stop();
  c.observe(snapshot({bought:2,discarded:1,revision:4}),5);assert.equal(c.clip,null);
});
test('victory has priority, is not replayed, and a reconnect seeds a stable pose',()=>{
  const c=seeded();c.observe(snapshot({winner:true,place:1,revision:2}),1);assert.equal(c.clip,'victory');
  c.observe(snapshot({winner:true,place:1,bought:1,revision:3}),1.2);assert.equal(c.diagnostics.executions,1);
  c.tick(5);c.tick(5.4);assert.equal(c.clip,null);assert(c.winner);assert.equal(c.channels.arms,.64);
  c.observe(snapshot({winner:true,place:1,connected:false,revision:4}),6);c.tick(6);assert.equal(c.winner,false);
  c.observe(snapshot({winner:true,place:1,revision:5}),7);c.tick(7.5);assert.equal(c.clip,null);assert.equal(c.diagnostics.executions,1);
  const fresh=seeded();fresh.observe(snapshot({automatic:true,place:1,revision:2}),1);assert.notEqual(fresh.clip,'victory');
});
test('old revisions, old matches and reconnect history cannot replay reactions',()=>{
  const c=seeded();c.observe(snapshot({bought:2,revision:3}),1);c.stop();
  c.observe(snapshot({bought:1,revision:2}),2);c.observe(snapshot({bought:2,revision:3}),3);assert.equal(c.diagnostics.executions,1);
  c.observe(snapshot({epoch:'match2',revision:1,dealing:true}),4);assert.equal(c.clip,null);assert(!c.winner);
  c.observe(snapshot({epoch:'match1',revision:9,winner:true}),5);assert(!c.winner);
  c.observe(snapshot({epoch:'match2',revision:2,connected:false,bought:5}),6);
  c.observe(snapshot({epoch:'match2',revision:3,bought:7}),7);assert.equal(c.clip,null);
});
test('dice attention waits for visibility and camera stability; no emotional inference from dice/private cards',()=>{
  const c=seeded();c.observe(snapshot({resolved:true,rollId:1,playable:true,doubles:true,revision:2}),1);
  c.tick(1,{cameraStable:false});assert.equal(c.clip,null);c.tick(1.1,{visible:false});assert.equal(c.clip,null);
  c.tick(1.2,{cameraStable:true,visible:true});assert.equal(c.clip,'watchDice');
  const expired=seeded();expired.observe(snapshot({resolved:true,rollId:1,revision:2}),1);expired.tick(4);assert.equal(expired.clip,null);
});
test('manual repetitions are bounded, can be interrupted, and reduced motion suppresses automatic movement',()=>{
  const c=seeded();c.preview('victory',{repeat:999,speed:99});c.tick(1);assert.equal(c.diagnostics.priority,10);
  for(const now of [4,7,10])c.tick(now);assert.equal(c.mode,'automatic');assert.equal(c.clip,null);
  c.tick(11);assert(!c.hideCards);c.preview('thinking');c.tick(12);c.stop(true);c.tick(13);assert(Object.values(c.channels).filter(v=>typeof v==='number').every(v=>v===0));
  const reduced=seeded();reduced.observe(snapshot({winner:true,revision:2}),1,false);reduced.tick(2,{reduced:true});assert.equal(reduced.channels.arms,0);
  reduced.preview('surprise');reduced.tick(3,{reduced:true});reduced.tick(3.3,{reduced:true});assert.notEqual(reduced.channels.pitch,0);
});

for(const id of ['ana','igor','rogerio'])test(`${id}: all clips, anatomical victory, grip continuity and 12 repeated executions use the actual GLB`,()=>{
  const character=characterRegistry[id],rig=character.rigProfile.prepare(loadRigAsset(`${id}_final_rigged.glb`));
  assert(rig.validProfile);const base=rig.poses.table;
  const motion=new RigMotion(rig.scene,rig.bones,character.motion,'p',id,base);
  const cleanup=registerRigMotion(rig.scene,'p',motion);assert.equal(listRigMotions(rig.scene).length,1);
  motion.observe(snapshot(),0);let time=0;const positions=rig.bones.map(b=>b.position.clone());
  const frame=now=>{motion.resetTranslations();rig.bones.forEach((b,i)=>b.quaternion.copy(base[i]));motion.update(now,snapshot(),true);rig.scene.updateMatrixWorld(true);};
  frame(0);const palm=rig.bones[9].getWorldPosition(new Vector3());
  for(let repetition=0;repetition<12;repetition++)for(const [clip,{duration}] of Object.entries(animationClips)){
    motion.preview(clip);frame(time);
    for(let step=1;step<=8;step++){
      frame(time+duration*step/9);
      for(const i of [0,26,27,28,29,30,31,32,33])assert(rig.bones[i].quaternion.toArray().every((v,j)=>Math.abs(v-base[i].toArray()[j])<1e-7),'hip/legs remain seated');
      for(const i of [0,7,8,9,17,18,19])assert(rig.bones[i].position.distanceTo(positions[i])<1e-9,'no translation or stretch');
      if(clip!=='victory')assert(rig.bones[9].getWorldPosition(new Vector3()).distanceTo(palm)<1e-6,'approved fan/hand world transform');
      for(const b of rig.bones)assert(b.quaternion.toArray().every(Number.isFinite));
    }
    if(clip==='victory'){
      frame(time+duration*.5);const point=i=>rig.bones[i].getWorldPosition(new Vector3());
      for(const [upper,elbow,wrist]of [[7,8,9],[17,18,19]]){
        assert(point(wrist).y>point(5).y,'both hands raised above the head');
        const flex=point(elbow).sub(point(upper)).normalize().angleTo(point(wrist).sub(point(elbow)).normalize());
        assert(flex>.25&&flex<1.7,'natural bent elbow');
        assert(Math.abs(point(wrist).x-point(5).x)>.12,'hands clear the head');
      }
      assert(motion.animation.hideCards);
      if(repetition===0){const mesh=rig.meshes[0],vertex=new Vector3();mesh.skeleton.update();for(let i=0;i<mesh.geometry.getAttribute('position').count;i+=211){mesh.getVertexPosition(i,vertex);assert(vertex.toArray().every(Number.isFinite)&&vertex.length()<2,'bounded skinning during raised arms');}}
    }
    motion.restoreBase();frame(time+duration+.5);frame(time+duration+1);assert(!motion.animation.hideCards);
    rig.bones.forEach((b,i)=>assert(b.quaternion.toArray().every((v,j)=>Math.abs(v-base[i].toArray()[j])<1e-7),`exact base restoration: ${clip} ${b.name} ${b.quaternion.toArray()} vs ${base[i].toArray()}`));
    time+=duration+2;
  }
  motion.automatic();assert(motion.start('card-test','draw','numericDeck',time,.6));frame(time+.1);frame(time+.2);motion.update(time+.3,snapshot(),true,{reduced:true});assert.equal(motion.gesture,null,'reduced motion releases the existing gesture safely');
  const mesh=rig.meshes[0],point=new Vector3();mesh.skeleton.update();
  for(let i=0;i<mesh.geometry.getAttribute('position').count;i+=211){mesh.getVertexPosition(i,point);assert(point.length()<2);}
  assert.equal(rig.bones.length,34);cleanup();assert.equal(listRigMotions(rig.scene).length,0);assert.equal(motion.gesture,null);
});
