import {Component,Suspense,useContext,useEffect,useMemo,useRef,type ReactNode,type RefObject} from 'react';
import {useGLTF} from '@react-three/drei';
import {useFrame,useThree} from '@react-three/fiber';
import {Euler,Quaternion,Vector3,type Group,type PerspectiveCamera} from 'three';
import {publicAsset} from '../../utils/assets';
import {characterRegistry} from '../players/characterRegistry';
import {HumanContext} from './humanState';
import {createFullIgor,frameFullBody,ConnectedArmPose} from './fullIgorRig';
import {getHandSupports,handBlend,type FanBounds,type HumanSettings} from './humanSettings';

class ModelBoundary extends Component<{children:ReactNode},{failed:boolean}>{
  state={failed:false};static getDerivedStateFromError(){return {failed:true};}
  render(){return this.state.failed?null:this.props.children;}
}
export function HumanPlayer(props:{handZone:RefObject<HTMLElement|null>;count:number}){
  return <ModelBoundary><Suspense fallback={null}><FullHuman {...props}/></Suspense></ModelBoundary>;
}

function FullHuman({handZone,count}:{handZone:RefObject<HTMLElement|null>;count:number}){
  const context=useContext(HumanContext),asset=useGLTF(publicAsset(characterRegistry.igor.modelPath));
  const model=useMemo(()=>createFullIgor(asset.scene),[asset.scene]);
  const solver=useMemo(()=>new ConnectedArmPose(model.rig),[model]);
  const shoulder=useMemo(()=>model.rig.bones[7].getWorldPosition(new Vector3()).add(model.rig.bones[17].getWorldPosition(new Vector3())).multiplyScalar(.5),[model]);
  const root=useRef<Group>(null),body=useRef<Group>(null),reduced=useRef(false);
  const gl=useThree(s=>s.gl);
  const bounds=useRef<FanBounds>({left:0,right:0,bottom:0,cardWidth:96,count:0,visible:false});
  const frame=useRef({left:new Vector3(),right:new Vector3(),target:new Vector3(),size:new Vector3(),center:new Vector3(),
    viewQ:new Quaternion(),viewEuler:new Euler(),config:null as HumanSettings|null,metrics:null as FanBounds|null,
    width:0,height:0,fov:0,ready:false,layout:null as null|{position:Vector3;quaternion:Quaternion;scale:number;unit:number;supports:ReturnType<typeof getHandSupports>}});
  useEffect(()=>{
    const media=window.matchMedia('(prefers-reduced-motion: reduce)');const changed=()=>{reduced.current=media.matches;};changed();
    media.addEventListener('change',changed);return ()=>media.removeEventListener('change',changed);
  },[]);
  useEffect(()=>{
    const zone=handZone.current;if(!zone)return;let raf=0;
    const measure=()=>{
      const canvas=gl.domElement.getBoundingClientRect(),hand=zone.querySelector<HTMLElement>('.player-hand');
      const cards=Array.from(zone.querySelectorAll<HTMLElement>('.player-hand-card:not([data-dragging="true"])'));
      if(!hand||!cards.length){bounds.current={...bounds.current,visible:false,count};return;}
      let left=Infinity,right=-Infinity,bottom=-Infinity;
      for(const card of cards){const b=card.getBoundingClientRect();left=Math.min(left,b.left);right=Math.max(right,b.right);bottom=Math.max(bottom,b.bottom);}
      if(getComputedStyle(hand).overflowX==='auto'){const clip=hand.getBoundingClientRect();left=Math.max(left,clip.left);right=Math.min(right,clip.right);}
      bounds.current={left:Math.max(0,left-canvas.left),right:Math.min(canvas.width,right-canvas.left),bottom:bottom-canvas.top,
        cardWidth:cards[0].offsetWidth,count,visible:right>left&&canvas.width>0};
    };
    const schedule=()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(measure);};
    const resize=new ResizeObserver(schedule);resize.observe(zone);const hand=zone.querySelector('.player-hand');if(hand)resize.observe(hand);
    const mutation=new MutationObserver(schedule);mutation.observe(zone,{childList:true,subtree:true});
    zone.addEventListener('scroll',schedule,true);zone.addEventListener('pointerup',schedule);zone.addEventListener('transitionend',schedule);window.addEventListener('resize',schedule);schedule();
    return ()=>{cancelAnimationFrame(raf);resize.disconnect();mutation.disconnect();zone.removeEventListener('scroll',schedule,true);
      zone.removeEventListener('pointerup',schedule);zone.removeEventListener('transitionend',schedule);window.removeEventListener('resize',schedule);};
  },[handZone,gl,count]);
  useEffect(()=>()=>model.rig.meshes.forEach(mesh=>mesh.skeleton.dispose()),[model]);
  useFrame(({camera,size},delta)=>{
    if(!context||!root.current||!body.current)return;
    const c=context.settings,b=bounds.current,p=frame.current,fov=(camera as PerspectiveCamera).fov;
    root.current.visible=c.enabled&&b.visible&&count>0;
    if(!root.current.visible){p.ready=false;return;}
    camera.getWorldPosition(root.current.position);camera.getWorldQuaternion(root.current.quaternion);
    const changed=p.config!==c||p.metrics!==b||p.width!==size.width||p.height!==size.height||p.fov!==fov;
    if(changed){
      const supports=getHandSupports(b,size.width,size.height,c),unit=5*Math.tan(fov*Math.PI/360)/size.height;
      const scale=900*supports.responsive*c.scale*unit;
      const placement=frameFullBody(model.body,shoulder,scale,fov,unit,c.rotation);
      placement.position.x+=((supports.left[0]+supports.right[0])/2+c.position[0])*unit;
      placement.position.y+=c.position[1]*unit;placement.position.z+=c.position[2]*unit;
      p.layout={...placement,scale,unit,supports};p.config=c;p.metrics=b;p.width=size.width;p.height=size.height;p.fov=fov;
    }
    const layout=p.layout!,unit=layout.unit;
    p.target.fromArray(layout.supports.left);const leftMoving=p.left.distanceToSquared(p.target)>1e-5;
    p.target.fromArray(layout.supports.right);const rightMoving=p.right.distanceToSquared(p.target)>1e-5;
    const update=changed||!p.ready||leftMoving||rightMoving;
    const blend=handBlend(delta,c.smoothing,reduced.current||!p.ready);
    p.target.fromArray(layout.supports.left);p.left.lerp(p.target,blend);p.target.fromArray(layout.supports.right);p.right.lerp(p.target,blend);p.ready=true;
    if(update){
      body.current.position.copy(layout.position);body.current.quaternion.copy(layout.quaternion);body.current.scale.setScalar(layout.scale);
      root.current.updateWorldMatrix(true,true);solver.reset();
      for(const side of ['left','right'] as const){
        const arm=c[side],support=p[side];
        p.target.set((support.x+arm.support[0])*unit,(support.y+arm.support[1])*unit,-2.5+(support.z+arm.support[2])*unit);
        p.target.applyMatrix4(root.current.matrixWorld);model.rig.scene.worldToLocal(p.target);
        solver.solve(side,p.target,arm,c.handTilt,c.elbowHeight/100);
      }
      if(import.meta.env.DEV)root.current.userData.humanPlayer={count,calibration:c.calibration,bounds:{...b},left:p.left.toArray(),right:p.right.toArray(),
        vertices:model.rig.meshes.reduce((n,m)=>n+m.geometry.getAttribute('position').count,0),normalPosition:layout.position.toArray(),scale:layout.scale};
    }
    if(import.meta.env.DEV&&c.calibration){
      const inspectUnit=8*Math.tan(fov*Math.PI/360)/size.height;
      model.box.getSize(p.size);model.box.getCenter(p.center);
      const inspectionHeight=Math.max(90,Math.min(size.height*.5,b.bottom-b.cardWidth*2-90));
      const scale=Math.min(inspectionHeight/p.size.y,size.width*.6/.9)*inspectUnit*c.scale;
      p.viewEuler.set(c.rotation[0]*Math.PI/180,(180+c.rotation[1])*Math.PI/180,c.rotation[2]*Math.PI/180);p.viewQ.setFromEuler(p.viewEuler);
      p.center.applyQuaternion(p.viewQ).multiplyScalar(-scale);
      const lift=size.height/2-70-inspectionHeight/2;
      body.current.position.set(p.center.x+c.position[0]*inspectUnit,p.center.y+(lift+c.position[1])*inspectUnit,-4+p.center.z+c.position[2]*inspectUnit);
      body.current.quaternion.copy(p.viewQ);body.current.scale.setScalar(scale);
    }
  });
  return <group ref={root} name="human-igor-player" visible={false}><group ref={body}>
    <primitive object={model.rig.scene} dispose={null}/>
    {import.meta.env.DEV&&context?.settings.helpers&&<axesHelper args={[.3]}/>}
  </group></group>;
}
