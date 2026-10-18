import { useEffect, useState } from "react";
import { useThree } from "@react-three/fiber";
/** Mounted inside the resource/physics Suspense boundary before unveiling the table. */
export function SceneReady({onReady}:{onReady?:()=>void}) {
  const {gl,scene,camera}=useThree();
  const [error,setError]=useState<Error|null>(null);
  useEffect(()=>{
    if(!onReady)return;
    let cancelled=false;
    void gl.compileAsync(scene,camera).then(()=>{if(!cancelled)onReady();},error=>{if(!cancelled)setError(error instanceof Error?error:new Error('Falha ao preparar a mesa.'));});
    return ()=>{cancelled=true;};
  },[gl,scene,camera,onReady]);
  if(error)throw error;
  return null;
}
