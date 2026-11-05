import { Fragment, lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useGLTF } from '@react-three/drei';
import { createPortal, useFrame, useThree } from '@react-three/fiber';
import { Quaternion, Vector3, type Group } from 'three';
import type { PlayerState } from '../../game/state/types';
import { publicAsset } from '../../utils/assets';
import { OpponentHand } from '../players/OpponentHand';
import { Card3D } from '../cards/Card3D';
import { rotationOffset } from './rigProfile';
import { resolveCardAnchor, type CardAnchorName } from './cardAnchors';
import type { RigControls, RigMeta } from './rigTypes';
import { getCharacterPosition, type CharacterDefinition } from '../players/characterRegistry';
import type { CharacterSnapshot } from '../players/characterAnimations';
import { RigMotion, registerRigMotion } from './rigMotion';
import {prepareSeatedRig} from './prepareSeatedRig';
const CardAnchorDebug=import.meta.env.DEV?lazy(()=>import('./CardAnchorDebug').then(m=>({default:m.CardAnchorDebug}))):null;
const RigSkeleton=import.meta.env.DEV?lazy(()=>import('./RigSkeleton').then(m=>({default:m.RigSkeleton}))):null;
const CharacterReactions=lazy(()=>import('../facial/IgorReactions'));

export function RigModel({player,snapshot,character,controls,onReady,onSelect}:{player:PlayerState;snapshot?:CharacterSnapshot;character:CharacterDefinition;controls:RigControls;onReady:(meta:RigMeta)=>void;onSelect:(index:number)=>void}) {
  const asset=useGLTF(publicAsset(character.modelPath));
  const rig=useMemo(()=>prepareSeatedRig(asset.scene,character),[asset.scene,character]);
  const identity=useMemo(()=>({characterId:character.id,rigProfile:character.rigProfile.id}),[character.id,character.rigProfile.id]);
  const root=useRef<Group>(null),placement=useRef<Group>(null),cardVisibility=useRef<Group>(null);
  const scene=useThree(s=>s.scene);
  const animator=useMemo(()=>character.motion&&rig.validProfile?new RigMotion(rig.scene,rig.bones,character.motion,player.id,character.id,rig.poses[character.poses.initial]):null,[rig,character,player.id]);
  useEffect(()=>animator?registerRigMotion(scene,player.id,animator):undefined,[animator,scene,player.id]);
  const [initialPosition]=useState<[number,number,number]>(()=>getCharacterPosition(character,rig.hip,
    {...controls,seated:controls.pose!=='rest'&&rig.validProfile}).toArray());
  const temp=useMemo(()=>({q:new Quaternion(),wiggle:new Quaternion(),axis:new Vector3(1,0,0),position:new Vector3(),cameraQ:new Quaternion(),lastCameraQ:new Quaternion(),projected:new Vector3()}),[]);
  const frameOptions=useRef({reduced:false,visible:true,cameraStable:false});
  const head=useMemo(()=>rig.bones.find(b=>b.name===character.motion?.head)??rig.scene,[rig,character]);
  const calibrated=controls.pose===character.poses.initial&&!controls.wiggle&&Object.keys(controls.offsets).length===0;
  const targets=useMemo(()=>({quaternions:rig.poses[rig.validProfile?controls.pose:'rest'].map(q=>q.clone()),
    offsets:controls.offsets,wiggle:controls.wiggle,selected:controls.selected,scale:controls.scale,height:controls.height,yaw:controls.yaw,
    position:getCharacterPosition(character,rig.hip,{scale:controls.scale,yaw:controls.yaw,height:controls.height,seated:controls.pose!=='rest'&&rig.validProfile})}),
    [rig,character,controls.pose,controls.offsets,controls.wiggle,controls.selected,controls.scale,controls.height,controls.yaw]);
  const motion=useRef<{target:typeof targets|null;started:number;from:Quaternion[];position:Vector3;done:boolean}|null>(null);
  const anchors=useMemo(()=>Object.entries(controls.anchors).flatMap(([name,config])=>{
    const socket=resolveCardAnchor(rig,config);
    return socket?[{...socket,name:name as CardAnchorName,config}]:[];
  }),[rig,controls.anchors]);
  const [reducedMotion,setReducedMotion]=useState(()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(()=>{const media=window.matchMedia('(prefers-reduced-motion: reduce)');const changed=()=>setReducedMotion(media.matches);media.addEventListener('change',changed);return ()=>media.removeEventListener('change',changed);},[]);
  useEffect(()=>{
    onReady({info:rig.info,validProfile:rig.validProfile,clips:asset.animations.length,
      vertices:rig.meshes.reduce((n,m)=>n+m.geometry.getAttribute('position').count,0)});
    return ()=>{rig.meshes.forEach(mesh=>mesh.skeleton.dispose());};
  },[rig,asset.animations.length,onReady]);
  useFrame(({clock,camera})=>{
    const now=clock.elapsedTime,options=frameOptions.current;
    camera.getWorldQuaternion(temp.cameraQ);
    options.reduced=reducedMotion;options.cameraStable=temp.cameraQ.angleTo(temp.lastCameraQ)<.0015;
    temp.lastCameraQ.copy(temp.cameraQ);
    head.getWorldPosition(temp.projected).project(camera);
    options.visible=Math.abs(temp.projected.x)<1.15&&Math.abs(temp.projected.y)<1.15&&temp.projected.z<1;
    const automaticAllowed=!reducedMotion&&!controls.animationPaused&&calibrated;
    animator?.observe(snapshot,now,automaticAllowed&&options.visible);
    // The initial pose is already calibrated. Only subsequent DEV pose changes
    // interpolate; entering a match never transitions out of the imported rest pose.
    const transition=motion.current??={target:targets,started:now-.7,from:rig.bones.map(b=>b.quaternion.clone()),position:new Vector3(...initialPosition),done:true};
    animator?.resetTranslations();
    if(transition.target!==targets){transition.target=targets;transition.started=clock.elapsedTime;transition.done=false;rig.bones.forEach((b,i)=>transition.from[i].copy(b.quaternion));if(placement.current)transition.position.copy(placement.current.position);}
    const progress=reducedMotion?1:Math.min(1,(clock.elapsedTime-transition.started)/.7);
    const eased=progress*progress*(3-2*progress);
    rig.bones.forEach((bone,i)=>{
      temp.q.copy(targets.quaternions[i]);
      if(progress===1)bone.quaternion.copy(temp.q);else bone.quaternion.slerpQuaternions(transition.from[i],temp.q,eased);
    });
    placement.current?.position.lerpVectors(transition.position,targets.position,eased);
    rig.scene.updateWorldMatrix(true,true);
    // Deliberate DEV articulation overrides remain available for rig inspection.
    // Extreme manual poses are diagnostic, not final game animations.
    if(import.meta.env.DEV)rig.bones.forEach((bone,i)=>{
      if(controls.offsets[i])bone.quaternion.multiply(rotationOffset(controls.offsets[i].map(n=>n*eased) as [number,number,number]));
      if(controls.wiggle&&i===controls.selected&&!reducedMotion)bone.quaternion.multiply(temp.wiggle.setFromAxisAngle(temp.axis,Math.sin(clock.elapsedTime*Math.PI)*Math.PI/180*8*eased));
    });
    transition.done=progress===1;
    const animate=animator&&(!controls.animationPaused||animator.animation.manual)&&calibrated&&transition.done;
    animator?.setEnabled(!!animate&&!reducedMotion);
    if(animate){
      animator.update(clock.elapsedTime,snapshot,controls.activeAnchor==='leftHandCardAnchor',options);
      const event=animator.gesture;
      if(event){
        rig.scene.updateWorldMatrix(true,true);
        const free=root.current?.getObjectByName(controls.activeAnchor==='leftHandCardAnchor'?'rightHandCardAnchor':'leftHandCardAnchor')?.getObjectByName('card-anchor-fan-frame');
        const fan=root.current?.getObjectByName('CardFanAnchor');
        const freeConfig=anchors.find(a=>a.name!==controls.activeAnchor)?.config;
        if(free&&fan)animator.trackSockets(free,fan,freeConfig?.fan.cardScale??.31);
      }
    }else animator?.cancel();
    if(cardVisibility.current)cardVisibility.current.visible=!animator?.animation.hideCards;
    if(root.current)root.current.userData.rigDebug={pose:controls.pose,bones:rig.bones.length,validProfile:rig.validProfile};
    if(root.current&&animator)root.current.userData.characterMotion=animator.diagnostics;
    if(root.current)root.current.userData.presentationPrepared=transition.done;
  });
  return <group ref={root} name={`avatar-${player.id}`} userData={identity}>
    {['igor','ana','rogerio'].includes(character.id)&&new URLSearchParams(location.search).get('socialReactions')!=='0'&&new URLSearchParams(location.search).get('igorReactions')!=='0'&&
      <Suspense fallback={null}><CharacterReactions mesh={rig.meshes[0]} source={asset.scene} head={head} playerId={player.id} characterId={character.id} name={character.name}
        snapshot={snapshot} publicHandCount={player.hand.length}/></Suspense>}
    <group ref={placement} position={initialPosition} rotation={character.placement.rotation.map((n,i)=>(n+(i===1?controls.yaw:0))*Math.PI/180) as [number,number,number]} scale={controls.scale}>
      <primitive object={rig.scene} dispose={null}/>
      {RigSkeleton&&controls.bonesVisible&&<Suspense fallback={null}><RigSkeleton rig={rig} selected={controls.selected} onSelect={onSelect}/></Suspense>}
      {anchors.map(anchor=><Fragment key={anchor.name}>{createPortal(<group name={anchor.name} position={anchor.position} quaternion={anchor.quaternion}>
        <group name="card-anchor-fan-frame" scale={(anchor.config.scale??1)/controls.scale} rotation={[anchor.config.fan.tilt*Math.PI/180,0,0]}>
          {controls.activeAnchor===anchor.name&&<group ref={cardVisibility} name="character-card-visibility"><OpponentHand count={player.hand.length} position={[0,0,0]} fan={anchor.config.fan}/></group>}
          {CardAnchorDebug&&controls.anchorsVisible&&<Suspense fallback={null}><CardAnchorDebug fan={anchor.config.fan} count={player.hand.length} selected={controls.selectedAnchor===anchor.name}/></Suspense>}
        </group>
      </group>,anchor.bone)}</Fragment>)}
    </group>
    {/* Keep the existing game fan and its animation endpoint, with hidden faces. */}
    {!anchors.some(a=>a.name===controls.activeAnchor)&&<group ref={cardVisibility} name="character-card-visibility"><OpponentHand count={player.hand.length}/></group>}
    {controls.pose==='reach'&&<group name="rig-test-card-target"><Card3D faceDown scale={.23} position={[-.18,.08,1.12]} rotation={[-Math.PI/2,0,.1]}/></group>}
  </group>;
}
