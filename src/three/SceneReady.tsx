import {useEffect,useRef,useState} from 'react';
import {addAfterEffect,useFrame,useThree} from '@react-three/fiber';
import {sceneInstancesPrepared} from './scenePreparation';

/** The shared asset boundary has committed. Wait for poses, GPU preparation
 * and an actual rendered frame before releasing the existing loading screen. */
export function SceneReady({onReady,opponentIds,human}:{onReady?:()=>void;opponentIds:readonly string[];human:boolean}){
  const {gl,scene,camera,invalidate}=useThree();
  const [error,setError]=useState<Error|null>(null);
  const progress=useRef({alive:false,compiling:false,compiled:false,awaitingRender:false,done:false});
  useEffect(()=>{
    const p=progress.current;p.alive=true;
    const remove=addAfterEffect(()=>{
      if(!p.alive||!p.awaitingRender||p.done)return;
      p.done=true;scene.userData.presentationReady=true;onReady?.();
    });
    return ()=>{p.alive=false;remove();};
  },[scene,onReady]);
  useFrame(()=>{
    const p=progress.current;
    // A renderer frame can precede the passive effect that accepts GPU results.
    if(!p.alive||!onReady||p.done||!sceneInstancesPrepared(scene,opponentIds,human))return;
    if(!p.compiling){
      p.compiling=true;
      void gl.compileAsync(scene,camera).then(()=>{if(p.alive){p.compiled=true;invalidate();}},reason=>{
        if(p.alive)setError(reason instanceof Error?reason:new Error('Scene preparation failed'));
      });
    }
    if(p.compiled)p.awaitingRender=true;
  });
  if(error)throw error;
  return null;
}
