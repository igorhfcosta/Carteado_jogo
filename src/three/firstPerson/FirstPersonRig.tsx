import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Euler, Quaternion, Vector3, type Group } from "three";
import { HandModel } from "./HandModel";
import { Forearm } from "./Forearm";
import { DiceGripAnchor } from "./DiceGripAnchor";
import { getHandDiceRelease, handReleaseAnchor, type DiceReleasePair } from "./diceRelease";
import { getFingerCurl, getHandState, handEase, handTiming } from "./handAnimationState";
import { emitDiceCue } from "./diceAudio";
import type { PhysicalDiceRequest, DiceVisualStage } from "../hooks/usePhysicalDice";
import { RestHands } from "./RestHands";

type RigProps = {
  request: PhysicalDiceRequest | null; stage: DiceVisualStage;
  onRelease: (id: number, transforms: DiceReleasePair) => void; lowQuality?: boolean; debug?: boolean;
};

/** Animate the continuous rest mesh; only presentation owns the dice before release. */
export function FirstPersonRig({request,stage,onRelease}: RigProps) {
  const grip = useRef<Group>(null);
  const sequence = useRef({id:-1,elapsed:-1,released:false,picked:false});
  const pose = useRef({rest:new Vector3(),prepare:new Vector3(),windup:new Vector3(),follow:new Vector3(),
    restRotation:new Quaternion(),throwRotation:new Quaternion().setFromEuler(new Euler(-Math.PI/2,0,0))});
  function animateRight(hand: Group, delta: number) {
    const run=sequence.current, p=pose.current;
    const active=!!request?.firstPerson && stage!=="hidden";
    if (!active) { run.id=-1; run.elapsed=-1; run.released=false; run.picked=false; }
    else if (run.id!==request.id) { run.id=request.id; run.elapsed=0; run.released=false; run.picked=false; }
    else run.elapsed+=Math.min(delta,0.05);
    const t=run.elapsed;
    hand.userData.handState=getHandState(t);
    hand.userData.rollId=active?request.id:null;
    p.rest.copy(hand.position); p.restRotation.copy(hand.quaternion);
    const restScale=hand.scale.x, throwScale=1.25;
    p.prepare.copy(p.rest).lerp(handReleaseAnchor,0.20);
    p.windup.copy(p.prepare); p.windup.x+=0.10; p.windup.y+=0.08; p.windup.z+=0.18;
    p.follow.copy(handReleaseAnchor); p.follow.x-=0.08; p.follow.y-=0.06; p.follow.z-=0.24;
    if (t>=0 && t<handTiming.rest) {
      let lift=1;
      if (t<handTiming.hold) {
        lift=handEase(t/handTiming.grab);
        hand.position.lerpVectors(p.rest,p.prepare,lift);
      } else if (t<handTiming.windup) {
        hand.position.lerpVectors(p.prepare,p.windup,handEase((t-handTiming.hold)/(handTiming.windup-handTiming.hold)));
      } else if (t<handTiming.release) {
        hand.position.lerpVectors(p.windup,handReleaseAnchor,handEase((t-handTiming.windup)/(handTiming.release-handTiming.windup)));
      } else if (t<handTiming.follow) {
        hand.position.lerpVectors(handReleaseAnchor,p.follow,handEase((t-handTiming.release)/(handTiming.follow-handTiming.release)));
      } else {
        const back=handEase((t-handTiming.follow)/(handTiming.rest-handTiming.follow));
        hand.position.lerpVectors(p.follow,p.rest,back); lift=1-back;
      }
      hand.quaternion.slerpQuaternions(p.restRotation,p.throwRotation,lift);
      hand.scale.setScalar(restScale+(throwScale-restScale)*lift);
    }
    if (grip.current) {
      grip.current.scale.setScalar(1/hand.scale.x);
      grip.current.visible=active && stage==="preparingRoll" && !run.released && t>=handTiming.pickup;
    }
    if (active && !run.picked && t>=handTiming.pickup) {run.picked=true; emitDiceCue("dice_pickup",request.id);}
    if (active && stage==="preparingRoll" && !run.released && t>=handTiming.release) {
      run.released=true;
      // The grip's inverse rotation/scale gives exactly the canonical world transforms.
      hand.position.copy(handReleaseAnchor); hand.quaternion.copy(p.throwRotation); hand.scale.setScalar(throwScale);
      if (grip.current) {grip.current.visible=false; grip.current.scale.setScalar(1/throwScale);}
      onRelease(request.id,getHandDiceRelease(request.dice)); emitDiceCue("dice_release",request.id);
    }
  }
  return <RestHands animateRight={animateRight}>
    <group ref={grip} name="DiceGripAnchor" rotation={[Math.PI/2,0,0]} visible={false}>
      {request?.firstPerson && stage==="preparingRoll" && <DiceGripAnchor dice={request.dice}/>}
    </group>
  </RestHands>;
}

export function FirstPersonDiceThrow({ request, stage, onRelease, lowQuality = false, debug = false }: {
  request: PhysicalDiceRequest | null; stage: DiceVisualStage;
  onRelease: (id: number, transforms: DiceReleasePair) => void; lowQuality?: boolean; debug?: boolean;
}) {
  const right = useRef<Group>(null), left = useRef<Group>(null), grip = useRef<Group>(null);
  const rightCurl = useRef(0.58), leftCurl = useRef(0.58);
  const sequence = useRef({ id: -1, elapsed: -1, released: false, picked: false });
  const vectors = useRef({ ray: new Vector3(), rest: new Vector3(), left: new Vector3(), prepare: new Vector3(), windup: new Vector3(), follow: new Vector3() });
  const rotation = useRef(new Quaternion()), identity = useRef(new Quaternion());
  const restRotation = useRef(new Quaternion().setFromEuler(new Euler(0.12, -0.3, 0.08)));
  useFrame(({ camera, size }, delta) => {
    if (!right.current || !left.current) return;
    const v = vectors.current;
    const portrait = size.width < size.height;
    const screenY = portrait ? -0.40 : -0.69, screenX = portrait ? 0.66 : 0.56;
    const projectRest = (x: number, result: Vector3) => {
      v.ray.set(x, screenY, 0.5).unproject(camera).sub(camera.position).normalize();
      result.copy(camera.position).addScaledVector(v.ray, (0.65 - camera.position.y) / v.ray.y);
    };
    projectRest(screenX, v.rest); projectRest(-screenX, v.left);
    left.current.position.copy(v.left); left.current.rotation.set(0.04, 0.25, -0.08);
    left.current.scale.setScalar(portrait ? 0.8 : 1);
    const run = sequence.current;
    const active = request?.firstPerson && stage !== "hidden";
    if (!active) { run.id = -1; run.elapsed = -1; run.released = false; run.picked = false; }
    else if (run.id !== request.id) { run.id = request.id; run.elapsed = 0; run.released = false; run.picked = false; }
    else run.elapsed += Math.min(delta, 0.05);
    const t = run.elapsed;
    right.current.userData.handState = getHandState(t);
    right.current.userData.rollId = active ? request.id : null;
    rightCurl.current = getFingerCurl(t);
    v.prepare.copy(v.rest).lerp(handReleaseAnchor, 0.32); v.prepare.y = 1.04;
    v.windup.copy(v.prepare); v.windup.x += 0.12; v.windup.y += 0.08; v.windup.z += 0.22;
    v.follow.copy(handReleaseAnchor); v.follow.x -= 0.12; v.follow.y -= 0.08; v.follow.z -= 0.36;
    rotation.current.copy(restRotation.current); right.current.position.copy(v.rest);
    if (t >= 0 && t < handTiming.hold) right.current.position.lerpVectors(v.rest, v.prepare, handEase(t / handTiming.grab));
    else if (t >= handTiming.hold && t < handTiming.windup) right.current.position.lerpVectors(v.prepare, v.windup, handEase((t - handTiming.hold) / (handTiming.windup - handTiming.hold)));
    else if (t >= handTiming.windup && t < handTiming.release) {
      const blend = handEase((t - handTiming.windup) / (handTiming.release - handTiming.windup));
      right.current.position.lerpVectors(v.windup, handReleaseAnchor, blend); rotation.current.slerp(identity.current, blend);
    } else if (t >= handTiming.release && t < handTiming.follow) {
      right.current.position.lerpVectors(handReleaseAnchor, v.follow, handEase((t - handTiming.release) / (handTiming.follow - handTiming.release))); rotation.current.identity();
    } else if (t >= handTiming.follow && t < handTiming.rest) {
      const blend = handEase((t - handTiming.follow) / (handTiming.rest - handTiming.follow));
      right.current.position.lerpVectors(v.follow, v.rest, blend); rotation.current.identity().slerp(restRotation.current, blend);
    }
    right.current.quaternion.copy(rotation.current);
    if (grip.current) grip.current.visible = !!active && !run.released && t >= handTiming.pickup;
    if (active && t >= handTiming.pickup && !run.picked) { run.picked = true; emitDiceCue("dice_pickup", request.id); }
    if (active && t >= handTiming.release && !run.released) {
      run.released = true;
      right.current.position.copy(handReleaseAnchor); right.current.quaternion.identity();
      if (grip.current) grip.current.visible = false;
      onRelease(request.id, getHandDiceRelease(request.dice)); emitDiceCue("dice_release", request.id);
    }
  }, -1);
  return <group name="first-person-rig">
    <group ref={left} name="first-person-left"><HandModel side="left" curl={leftCurl} lowQuality={lowQuality}/></group>
    <group ref={right} name="first-person-right">
      <HandModel side="right" curl={rightCurl} lowQuality={lowQuality}/>
      <group ref={grip} name="DiceGripAnchor" visible={false}>
        {request?.firstPerson && stage === "preparingRoll" && <DiceGripAnchor dice={request.dice}/>} 
      </group>
    </group>
    <Forearm hand={left} side={-1} lowQuality={lowQuality}/>
    <Forearm hand={right} side={1} lowQuality={lowQuality}/>
    {debug && <mesh position={handReleaseAnchor}><sphereGeometry args={[0.08, 8, 6]}/><meshBasicMaterial color="#00ffff" wireframe/></mesh>}
  </group>;
}
