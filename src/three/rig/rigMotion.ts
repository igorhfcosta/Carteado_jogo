import { Matrix4, Quaternion, Vector3, type Bone, type Object3D } from 'three';
import { advanceCharacterPlayback, createCharacterPlayback, type CharacterSnapshot } from '../players/characterAnimations.ts';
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
  return ()=>{if(map.get(id)===motion)map.delete(id);motion.cancel();};
}
export function getRigMotion(scene:Object3D,id:string){return bridges.get(scene)?.get(id);}
const smooth=(x:number)=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t);};
export function motionPhase(id:string){let hash=2166136261;for(const c of id)hash=Math.imul(hash^c.charCodeAt(0),16777619);hash=Math.imul(hash^(hash>>>16),0x85ebca6b);hash=Math.imul(hash^(hash>>>13),0xc2b2ae35);return ((hash^(hash>>>16))>>>0)/4294967296*Math.PI*2;}

/** Additive visual controller. The caller supplies the immutable approved pose each frame. */
export class RigMotion {
  bones:Bone[]; scene:Object3D; profile:RigMotionProfile; phase:number;
  playback=createCharacterPlayback(); gesture:CardGesture|null=null;
  diagnostics={state:'idle',clip:'idle',eventId:'',source:'',phase:0,blinkSupported:false};
  private positions:Vector3[];private scales:Vector3[];
  private lookup:Map<string,Bone>;private shoulders:{bone:Bone;world:Matrix4}[];
  private matrix=new Matrix4();private q=new Quaternion();private axis=new Vector3();
  private worldQ=new Quaternion();private x=new Vector3(1,0,0);private y=new Vector3(0,1,0);
  private socketScale=new Vector3();private socketOffset=new Vector3();
  private target=new Vector3();private yaw=0;private pitch=0;private previousTime=0;
  private weight=0;private fromWeight=0;
  enabled=true;
  constructor(scene:Object3D,bones:Bone[],profile:RigMotionProfile,id:string){
    this.scene=scene;this.bones=bones;this.profile=profile;this.phase=motionPhase(id);
    this.positions=bones.map(b=>b.position.clone());this.scales=bones.map(b=>b.scale.clone());
    this.lookup=new Map(bones.map(b=>[b.name,b]));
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
  cancel(){if(this.gesture){this.gesture.cancelled=true;this.gesture.reveal?.();}this.gesture=null;this.weight=0;this.fromWeight=0;this.yaw=0;this.pitch=0;this.resetTranslations();this.diagnostics.state='idle';}
  start(id:string,kind:'draw'|'discard',source:string,now:number,duration:number){
    if(!this.enabled)return null;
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
  update(now:number,snapshot:CharacterSnapshot|undefined,heldLeft:boolean){
    const dt=Math.max(0,Math.min(.05,now-this.previousTime));this.previousTime=now;
    const clip=snapshot?advanceCharacterPlayback(this.playback,snapshot,now):'idle';
    const p=this.profile,phase=this.phase;
    this.scene.updateWorldMatrix(true,true);
    this.shoulders.forEach(s=>s.world.copy(s.bone.matrixWorld));
    this.rotate(p.chest,this.x,Math.sin(now*(1.1+phase*.025)+phase)*p.breathDegrees);
    // Counter-transform clavicles so breathing never translates/rotates the held fan.
    this.shoulders.forEach(({bone,world})=>{
      if(bone.parent)this.matrix.copy(bone.parent.matrixWorld).invert().multiply(world).decompose(bone.position,bone.quaternion,bone.scale);
      bone.updateWorldMatrix(false,true);
    });
    let yaw=Math.sin(now*.23+phase)*1.5,pitch=1+Math.sin(now*.37+phase)*1.1;
    if(snapshot?.activeTarget&&!snapshot.active){
      this.target.set(...snapshot.activeTarget);this.scene.worldToLocal(this.target);
      yaw+=Math.max(-p.headDegrees,Math.min(p.headDegrees,Math.atan2(this.target.x,this.target.z)*180/Math.PI));
    }
    const reaction=clip==='happy'||clip==='winning'||clip==='surprised'||clip==='disappointed'||clip==='attentive';
    if(reaction){const t=Math.max(0,Math.min(1,(now-this.playback.started)/Math.max(.1,this.playback.until-this.playback.started)));
      pitch+=Math.sin(t*Math.PI)*(clip==='surprised'?-3:clip==='disappointed'?3:Math.sin(t*Math.PI*2)*2);
    }
    const event=this.gesture;let weight=0;
    if(event&&!event.cancelled){
      const t=(now-event.started)/event.duration;
      if(t>=1)event.reveal?.();
      weight=(this.fromWeight+(1-this.fromWeight)*smooth(t/.24))*(1-smooth((t-.64)/.65));
      if(t>=1.29)this.gesture=null;
      this.diagnostics.state=t<1?event.kind:'returnToIdle';this.diagnostics.phase=t;
      this.diagnostics.eventId=event.id;this.diagnostics.source=event.source;
      const arm=heldLeft?p.rightArm:p.leftArm;
      this.rotate(arm[0],this.x,-p.reachDegrees*weight);
      this.rotate(arm[1],this.x,-p.reachDegrees*.2*weight);
      const destination=event.kind==='discard'?tableLayout.discard:event.source==='effectDeck'?tableLayout.effectDeck:tableLayout.numericDeck;
      this.target.set(...destination);this.scene.worldToLocal(this.target);
      yaw=yaw*(1-weight)+Math.max(-p.headDegrees,Math.min(p.headDegrees,Math.atan2(this.target.x,this.target.z)*180/Math.PI))*weight;
      pitch+=weight*2;
    }else this.diagnostics.state=reaction?'react':'idle';
    this.weight=weight;
    const blend=1-Math.exp(-dt*5);this.yaw+=(yaw-this.yaw)*blend;this.pitch+=(pitch-this.pitch)*blend;
    this.rotate(p.neck,this.y,this.yaw*.3);this.rotate(p.head,this.y,this.yaw*.7);
    this.rotate(p.neck,this.x,this.pitch*.3);this.rotate(p.head,this.x,this.pitch*.7);
    this.diagnostics.clip=clip;
  }
}
