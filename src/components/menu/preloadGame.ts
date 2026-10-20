import { publicAsset } from "../../utils/assets";
import type {PlayerState} from '../../game/state/types';

// No Three/Rapier import is evaluated until this function is called after entry.
export async function preloadGame(report:(step:number)=>void,signal:AbortSignal,players:PlayerState[],previousError?:Error) {
  const check=()=>signal.throwIfAborted();
  report(0);
  await import('../../three/GameTable3D'); check(); report(1);
  const {preloadTableCharacters}=await import('../../three/players/characterAssets');
  check();preloadTableCharacters(players,previousError);
  const rapier=await import('@dimforge/rapier3d-compat');
  await rapier.init(); check(); report(2);
  const paths=['cards/back.webp','logo/logo.webp',...Array.from({length:4},(_,i)=>`avatar/avatar${i+1}.png`),
    ...Array.from({length:20},(_,i)=>`cards/fronts/number${i+1}.webp`),
    ...['joker','effect-trigger','reroll','lose-turn','block-opponent','draw-number'].map(name=>`cards/fronts/${name}.webp`)];
  await Promise.all(paths.map(path=>new Promise<void>((resolve,reject)=>{
    const image=new Image();
    const clean=()=>{signal.removeEventListener('abort',abort);image.onload=null;image.onerror=null;};
    const abort=()=>{clean();image.src='';reject(new DOMException('Aborted','AbortError'));};
    signal.addEventListener('abort',abort,{once:true});
    image.onload=()=>{image.decode().then(()=>{clean();resolve();},()=>{clean();reject(new Error('Falha ao preparar as imagens.'));});};
    image.onerror=()=>{clean();reject(new Error('Não foi possível carregar as cartas. Confira a conexão e tente novamente.'));};
    image.src=publicAsset(path);
  })));
  check(); report(3);
}
