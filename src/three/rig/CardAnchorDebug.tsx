import { DoubleSide, type AxesHelper } from 'three';
import { cardFanLayout, type CardFanSettings } from './cardAnchors';

/** DEV only. Contact origin, local XYZ and translucent fan reference in the game Canvas. */
export function CardAnchorDebug({fan,selected,count}:{fan:CardFanSettings;selected:boolean;count:number}) {
  const color=selected?'#ffd075':'#7de5ff';
  const layout=cardFanLayout(count,fan);
  return <group name="card-anchor-calibration-guide">
    <axesHelper args={[.22]} renderOrder={1003} onUpdate={(a:AxesHelper)=>{
      for(const m of Array.isArray(a.material)?a.material:[a.material]){m.depthTest=false;m.depthWrite=false;}
    }}/>
    <mesh renderOrder={1003}><sphereGeometry args={[.024,10,8]}/><meshBasicMaterial color={color} depthTest={false}/></mesh>
    <mesh position={[layout.gripX,fan.cardScale*.6,.005]} renderOrder={1002}>
      <planeGeometry args={[layout.width,fan.cardScale*1.2]}/>
      <meshBasicMaterial color={color} side={DoubleSide} transparent opacity={.2} depthWrite={false} depthTest={false}/>
    </mesh>
  </group>;
}
