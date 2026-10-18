import {useEffect,useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {Mesh,Quaternion,Vector3} from 'three';
import {useDiePresentation} from './useDiePresentation';
import {ResultOutline} from './ResultOutline';
import {createDieDefinition,createDieGeometry} from './diceGeometry';
import {createDieTexture} from './diceTexture';
import {getDiceReleaseTransform} from './diceZone';
import {dicePresentation} from './dicePresentation';
import type {PhysicalDiceRequest} from '../hooks/usePhysicalDice';
function OnlineDie({request,index,resolved}:{request:PhysicalDiceRequest;index:0|1;resolved:boolean}) {
  const mesh=useRef<Mesh>(null);
  const sides=request.dice[index], value=request.officialResults![index];
  const assets=useMemo(()=>{
    const definition=createDieDefinition(sides);
    const direction=definition.sides===4?definition.vertices[value-1].clone().normalize():definition.faces.find(f=>f.value===value)!.normal.clone();
    const rotation=new Quaternion().setFromUnitVectors(direction,new Vector3(0,1,0));
    const height=-Math.min(...definition.vertices.map(v=>v.clone().applyQuaternion(rotation).y));
    return {definition,geometry:createDieGeometry(definition),texture:createDieTexture(definition),rotation,height};
  },[sides,value]);
  useEffect(()=>()=>{assets.geometry.dispose();assets.texture.dispose();},[assets]);
  const highlighted = resolved && sides !== 6 ? value : undefined;
  const resultTexture = useMemo(() => highlighted === undefined ? null : createDieTexture(assets.definition, highlighted), [assets.definition, highlighted]);
  useEffect(() => () => resultTexture?.dispose(), [resultTexture]);
  useFrame(()=>{
    if(!mesh.current || resolved)return;
    const t=Math.min(1,Math.max(0,(Date.now()+(request.clockOffset??0)-(request.startedAt??0)-650)/1850));
    const from=getDiceReleaseTransform(index).position;
    const landingX=index===0?-2.9:-1.4;
    mesh.current.position.set(from.x+(landingX-from.x)*t,assets.height*dicePresentation.scale+(1-t)*.8+Math.abs(Math.sin(t*Math.PI*3))*(1-t)*.7,from.z*(1-t));
    const spin=new Quaternion().setFromAxisAngle(new Vector3(1,0.6,0.3).normalize(),(1-t)*Math.PI*6);
    mesh.current.quaternion.copy(assets.rotation).premultiply(spin);
  });
  useDiePresentation(mesh,assets.definition,resolved ? request.officialResults![index] : null,index);
  return <mesh ref={mesh} name={`online-d${request.dice[index]}`} position={[index===0?-2.9:-1.4,assets.height*dicePresentation.scale,0]} quaternion={assets.rotation} scale={dicePresentation.scale} geometry={assets.geometry} castShadow receiveShadow><meshPhysicalMaterial map={resultTexture ?? assets.texture} roughness={.34} metalness={.08} clearcoat={.3}/>{resolved && <ResultOutline geometry={assets.geometry}/>}</mesh>;
}
export function OnlineDice({request,resolved}:{request:PhysicalDiceRequest;resolved:boolean}) {return <group><OnlineDie request={request} index={0} resolved={resolved}/><OnlineDie request={request} index={1} resolved={resolved}/></group>;}
