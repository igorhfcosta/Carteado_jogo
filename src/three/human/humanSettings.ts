export type Triple=[number,number,number];
export interface ArmSettings { spread:number; support:Triple; shoulder:Triple; elbow:Triple; wrist:Triple }
export interface HumanSettings {
  enabled:boolean; calibration:boolean; helpers:boolean; automatic:boolean;
  position:Triple; rotation:Triple; scale:number;
  opening:number; height:number; advance:number; elbowHeight:number;
  adaptation:number; handTilt:number; left:ArmSettings; right:ArmSettings;
  baseDistance:number; widthFactor:number; countFactor:number;
  minDistance:number; maxDistance:number; smoothing:number; extraSpread:number;
}
/** Pixel offsets and degrees, relative to the existing player's camera. */
export function defaultHumanSettings():HumanSettings {
  const arm=():ArmSettings=>({spread:0,support:[0,0,0],shoulder:[0,0,0],elbow:[0,0,0],wrist:[0,0,0]});
  return {enabled:true,calibration:false,helpers:false,automatic:true,position:[0,0,0],rotation:[0,0,0],scale:1,
    opening:1,height:0,advance:0,elbowHeight:0,adaptation:1,handTilt:0,left:arm(),right:arm(),
    baseDistance:70,widthFactor:.72,countFactor:2,minDistance:80,maxDistance:500,smoothing:12,extraSpread:0};
}
/** Exponential convergence in seconds; zero smoothing means immediate placement. */
export function handBlend(delta:number,smoothing:number,reduced=false){
  return reduced||smoothing<=0?1:1-Math.exp(-smoothing*Math.min(Math.max(0,delta),.05));
}
export function resetHandAdjustments(c:HumanSettings,scope:'offsets'|'rotations'|'hands'):HumanSettings{
  const d=defaultHumanSettings();
  if(scope==='hands')return {...d,enabled:c.enabled,calibration:c.calibration,helpers:c.helpers,position:c.position,rotation:c.rotation,scale:c.scale};
  return {...c,left:{...c.left,...(scope==='offsets'?{support:d.left.support}:{wrist:d.left.wrist})},
    right:{...c.right,...(scope==='offsets'?{support:d.right.support}:{wrist:d.right.wrist})}};
}
export interface FanBounds {left:number;right:number;bottom:number;cardWidth:number;count:number;visible:boolean}
export function getHandSupports(b:FanBounds,width:number,height:number,c:HumanSettings) {
  // Dense hands shrink individual cards. Keep the reach budget stable within
  // the viewport so adding cards cannot shrink both arms and their maximum gap.
  const responsive=Math.min(1,Math.max(.58,Math.min(width/1024,height/540)));
  const center=(b.left+b.right)/2-width/2;
  // Width is measured after overflow clipping. Count is a secondary contribution.
  // Distances describe the full gap in reference pixels, scaled to the viewport.
  const span=Math.max(0,b.right-b.left),base=c.baseDistance*responsive;
  const proposed=base+Math.max(0,span-b.cardWidth)*c.widthFactor+Math.max(0,b.count-1)*c.countFactor*responsive;
  const min=Math.min(c.minDistance,c.maxDistance)*responsive,max=Math.max(c.minDistance,c.maxDistance)*responsive;
  const gap=Math.min(max,Math.max(min,c.automatic?base+(proposed-base)*c.adaptation:base));
  // Keep default supports inside the visible fan, even when many cards overflow.
  const half=Math.min(gap/2,span*.46)*c.opening+c.extraSpread*responsive;
  const y=height/2-b.bottom-20*responsive+c.height;
  return {responsive,left:[center-half-c.left.spread,y,c.advance] as Triple,right:[center+half+c.right.spread,y,c.advance] as Triple};
}
