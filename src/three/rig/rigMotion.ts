import { Matrix4, Quaternion, Vector3, type Bone, type Object3D } from 'three';
import type { CharacterSnapshot } from '../players/characterAnimations.ts';
import { RigAnimationController, smooth, type AnimationClipId } from './rigAnimationController.ts';
import { victoryPose } from './rigAnimationPoses.ts';
import { diceZoneBounds } from '../dice/diceZone.ts';
import { tableLayout } from '../utils/tableLayout.ts';

export interface RigMotionProfile {
  chest:string; neck:string; head:string; shoulders:readonly string[];
  leftArm:readonly string[]; rightArm:readonly string[];
  breathDegrees:number; headDegrees:number; reachDegrees:number;
  /** Only real, explicitly configured morph targets may be animated as eyelids. */
  eyelidMorphs?:readonly string[];
}
export interface CardGesture {
  id:string; kind:'draw'|'discard'; source:string; started:number; duration:number;
  hand:Vector3; handRotation:Quaternion; fan:Vector3; fanRotation:Quaternion;
  handScale:number;fanScale:number;
  ready:boolean; cancelled:boolean;
  reveal?:()=>void;
}
const bridges=new WeakMap<Object3D,Map<string,RigMotion>>();
export function registerRigMotion(scene:Object3D,id:string,motion:RigMotion) {
  let map=bridges.get(scene);if(!map){map=new Map();bridges.set(scene,map);}map.set(id,motion);
  return ()=>{if(map.get(id)===motion)map.delete(id);motion.dispose();};
}
export function getRigMotion(scene:Object3D,id:string){return bridges.get(scene)?.get(id);}
export function listRigMotions(scene:Object3D){return [...(bridges.get(scene)?.values()??[])];}
export function motionPhase(id:string){let hash=2166136261;for(const c of id)hash=Math.imul(hash^c.charCodeAt(0),16777619);hash=Math.imul(hash^(hash>>>16),0x85ebca6b);hash=Math.imul(hash^(hash>>>13),0xc2b2ae35);return ((hash^(hash>>>16))>>>0)/4294967296*Math.PI*2;}

/** Additive visual controller. The caller supplies the immutable approved pose each frame. */
export class RigMotion {
  bones:Bone[]; scene:Object3D; profile:RigMotionProfile; phase:number;
  animation:RigAnimationController; gesture:CardGesture|null=null;
  diagnostics={state:'idle',clip:'idle',eventId:'',source:'',phase:0,blinkSupported:false,mode:'automatic',priority:1,conflict:'',missing:[] as string[]};
  private base:Quaternion[];private victory:Quaternion[];private blendFrom:Quaternion[];private blendAt=-100;
  private positions:Vector3[];private scales:Vector3[];
  private lookup:Map<string,Bone>;private shoulders:{bone:Bone;world:Matrix4}[];
  private matrix=new Matrix4();private q=new Quaternion();private axis=new Vector3();
  private worldQ=new Quaternion();private x=new Vector3(1,0,0);private y=new Vector3(0,1,0);private z=new Vector3(0,0,1);
  private socketScale=new Vector3();private socketOffset=new Vector3();
  private target=new Vector3();private look=0;private lookFrom=0;private lookAt=0;private lookKey='';private lastTime=0;
  private weight=0;private fromWeight=0;
  readonly playerId:string;readonly characterId:string;
  private armIndices:number[];
  enabled=true;
  constructor(scene:Object3D,bones:Bone[],profile:RigMotionProfile,playerId:string,characterId='legacy',base?:readonly Quaternion[]){
    this.playerId=playerId;this.characterId=characterId;
    this.armIndices=[...profile.leftArm,...profile.rightArm].map(name=>bones.findIndex(b=>b.name===name)).filter(i=>i>=0);
    this.scene=scene;this.bones=bones;this.profile=profile;this.phase=motionPhase(playerId);
    this.base=(base??bones.map(b=>b.quaternion)).map(q=>q.clone());
    this.victory=victoryPose(scene,bones,this.base,profile,characterId);this.blendFrom=this.base.map(q=>q.clone());
    this.animation=new RigAnimationController(this.phase,characterId);
    this.positions=bones.map(b=>b.position.clone());this.scales=bones.map(b=>b.scale.clone());
    this.lookup=new Map(bones.map(b=>[b.name,b]));
    this.diagnostics.missing=[profile.chest,profile.neck,profile.head,...profile.shoulders,...profile.leftArm,...profile.rightArm].filter(name=>!this.lookup.has(name));
    this.shoulders=profile.shoulders.flatMap(name=>{const bone=this.lookup.get(name);return bone?[{bone,world:new Matrix4()}]:[];});
  }
  resetTranslations(){this.bones.forEach((b,i)=>{b.position.copy(this.positions[i]);b.scale.copy(this.scales[i]);});}
  setEnabled(enabled:boolean){this.enabled=enabled;}
  trackSockets(free:Object3D,fan:Object3D,cardScale:number){
    const event=this.gesture;if(!event)return;
    free.getWorldPosition(event.hand);free.getWorldQuaternion(event.handRotation);
    fan.getWorldPosition(event.fan);fan.getWorldQuaternion(event.fanRotation);
    free.getWorldScale(this.socketScale);event.handScale=cardScale*this.socketScale.x;
    event.hand.add(this.socketOffset.set(0,event.handScale*.6,0).applyQuaternion(event.handRotation));
    const leaf=fan.getObjectByName('opponent-card-backs')?.children[0];
    if(leaf){leaf.getWorldPosition(event.fan);leaf.getWorldQuaternion(event.fanRotation);leaf.getWorldScale(this.socketScale);event.fanScale=this.socketScale.x;}
    else event.fan.add(this.socketOffset.set(0,event.handScale*.6,0).applyQuaternion(event.fanRotation));
    event.ready=true;
  }
  cancel(){if(this.gesture){this.gesture.cancelled=true;this.gesture.reveal?.();}this.gesture=null;this.weight=0;this.fromWeight=0;this.resetTranslations();}
  private capture(now:number){this.bones.forEach((bone,i)=>this.blendFrom[i].copy(bone.quaternion));this.blendAt=now;}
  preview(clip:AnimationClipId,options?:{speed?:number;intensity?:number;repeat?:number}){this.capture(this.lastTime);this.cancel();this.animation.preview(clip,options);}
  automatic(){this.capture(this.lastTime);this.animation.stop();}
  restoreBase(){this.capture(this.lastTime);this.cancel();this.animation.stop(true);}
  dispose(){this.cancel();this.animation.reset();}
  observe(snapshot:CharacterSnapshot|undefined,now:number,allowed=true){
    const serial=this.animation.diagnostics.executions;this.animation.observe(snapshot,now,allowed);
    if(this.animation.diagnostics.executions!==serial){this.capture(now);if(this.animation.winner)this.cancel();}
  }
  start(id:string,kind:'draw'|'discard',source:string,now:number,duration:number){
    if(!this.enabled||this.animation.manual||this.animation.winner)return null;
    if(this.gesture?.id===id)return this.gesture;
    if(this.gesture){this.gesture.cancelled=true;this.gesture.reveal?.();}
    this.fromWeight=this.weight;
    this.gesture={id,kind,source,started:now,duration,hand:new Vector3(),handRotation:new Quaternion(),fan:new Vector3(),fanRotation:new Quaternion(),handScale:.31,fanScale:.31,ready:false,cancelled:false};
    return this.gesture;
  }
  private rotate(name:string,axis:Vector3,degrees:number){
    const bone=this.lookup.get(name);if(!bone||degrees===0)return;
    // Axes expressed in model space, independent of the imported local bone roll.
    bone.parent?.getWorldQuaternion(this.q);
    this.axis.copy(axis).applyQuaternion(this.scene.getWorldQuaternion(this.worldQ)).applyQuaternion(this.q.invert());
    this.q.setFromAxisAngle(this.axis,degrees*Math.PI/180);bone.quaternion.premultiply(this.q);
    bone.updateWorldMatrix(false,true);
  }
  update(now:number,snapshot:CharacterSnapshot|undefined,heldLeft:boolean,options:{reduced?:boolean;visible?:boolean;cameraStable?:boolean}={}){
    this.lastTime=now;
    if(options.reduced&&!this.animation.manual&&this.gesture)this.cancel();
    const channel=this.animation.tick(now,options),p=this.profile;
    this.scene.updateWorldMatrix(true,true);
    if(channel.chest!==0){
    this.shoulders.forEach(item=>item.world.copy(item.bone.matrixWorld));
    this.rotate(p.chest,this.x,channel.chest);
    // Preserve approved wrist/fan world transforms during every small torso reaction.
    this.shoulders.forEach(({bone,world})=>{
      if(bone.parent)this.matrix.copy(bone.parent.matrixWorld).invert().multiply(world).decompose(bone.position,bone.quaternion,bone.scale);
      bone.updateWorldMatrix(false,true);
    });
    }
    if(channel.arms>0){
      for(const index of this.armIndices)this.bones[index].quaternion.slerpQuaternions(this.base[index],this.victory[index],Math.min(1,channel.arms));
      this.scene.updateWorldMatrix(true,true);
    }
    let desiredYaw=channel.yaw;
    if(channel.look!=='table'){
      if(channel.look==='active'&&snapshot?.activeTarget)this.target.set(...snapshot.activeTarget);
      else if(channel.look==='dice')this.target.set((diceZoneBounds.minX+diceZoneBounds.maxX)/2,0,(diceZoneBounds.minZ+diceZoneBounds.maxZ)/2);
      else this.target.set(...(channel.look==='discard'?tableLayout.discard:tableLayout.numericDeck));
      this.scene.worldToLocal(this.target);
      desiredYaw+=Math.max(-p.headDegrees,Math.min(p.headDegrees,Math.atan2(this.target.x,this.target.z)*180/Math.PI))*Math.min(1,Math.abs(channel.pitch)/3+Math.abs(channel.yaw)/6);
    }
    const event=this.gesture;let weight=0;
    if(event&&!event.cancelled&&!this.animation.manual&&!this.animation.winner){
      const t=(now-event.started)/event.duration;
      if(t>=1)event.reveal?.();
      weight=(this.fromWeight+(1-this.fromWeight)*smooth(t/.24))*(1-smooth((t-.64)/.65));
      if(t>=1.29)this.gesture=null;
      const arm=heldLeft?p.rightArm:p.leftArm;
      this.rotate(arm[0],this.x,-p.reachDegrees*weight);this.rotate(arm[1],this.x,-p.reachDegrees*.2*weight);
      this.diagnostics.eventId=event.id;this.diagnostics.source=event.source;
    }
    this.weight=weight;
    const key=this.animation.diagnostics.clip+this.animation.diagnostics.executions+this.animation.mode;
    if(key!==this.lookKey){this.lookKey=key;this.lookFrom=this.look;this.lookAt=now;}
    this.look=this.lookFrom+(desiredYaw-this.lookFrom)*smooth((now-this.lookAt)/.25);
    this.rotate(p.neck,this.y,this.look*.3);this.rotate(p.head,this.y,this.look*.7);
    this.rotate(p.neck,this.x,channel.pitch*.3);this.rotate(p.head,this.x,channel.pitch*.7);
    this.rotate(p.head,this.z,channel.tilt);
    const blend=smooth((now-this.blendAt)/.24);
    if(blend<1)this.bones.forEach((bone,i)=>bone.quaternion.slerpQuaternions(this.blendFrom[i],bone.quaternion,blend));
    const diagnostic=this.animation.diagnostics;
    this.diagnostics.clip=diagnostic.clip;this.diagnostics.state=diagnostic.state;this.diagnostics.mode=diagnostic.mode;
    this.diagnostics.phase=diagnostic.progress;this.diagnostics.priority=diagnostic.priority;this.diagnostics.conflict=diagnostic.conflict;
    if(!this.gesture){this.diagnostics.eventId=diagnostic.eventId;this.diagnostics.source='state';}
  }
}
