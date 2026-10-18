import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import type { GameTableProps } from "./GameTable";
import { SceneErrorBoundary } from "../../three/SceneErrorBoundary";
import { useTurnClock } from "../../three/hooks/useTurnClock";
import "../../three/game3d.css";
import { LoadingScreen } from "../menu/LoadingScreen";
import { preloadGame } from "../menu/preloadGame";
import type { TutorialPresentationOptions } from "../../tutorial/tutorialController";

const GameTable3D = lazy(() => import("../../three/GameTable3D"));

export function GamePresentation(props: GameTableProps & TutorialPresentationOptions & {onPrepared?:()=>void;onCancel?:()=>void;onScenePrepared?:()=>void;waitingForPlayers?:boolean}) {
  const [attempt, setAttempt] = useState(0);
  const [load,setLoad]=useState({step:0,error:'',sceneReady:false,revealing:false,done:false});
  const loadingStarted = useRef(0);
  const prepared=useRef(props.onPrepared);
  const onlinePrepared=useRef(props.onScenePrepared);
  useEffect(()=>{onlinePrepared.current=props.onScenePrepared;},[props.onScenePrepared]);
  useEffect(()=>{prepared.current=props.onPrepared;},[props.onPrepared]);
  useEffect(()=>{
    const controller=new AbortController();
    loadingStarted.current = performance.now();
    void preloadGame(step=>{if(!controller.signal.aborted)setLoad(old=>({...old,step}));},controller.signal)
      .catch(error=>{if(!controller.signal.aborted)setLoad(old=>({...old,error:error instanceof Error?error.message:'Falha ao preparar a partida.'}));});
    return ()=>controller.abort();
  },[attempt]);
  const sceneReady=useCallback(()=>{setLoad(old=>({...old,step:4,sceneReady:true}));onlinePrepared.current?.();},[]);
  useEffect(()=>{
    if(!load.sceneReady || props.waitingForPlayers)return;
    const timer=window.setTimeout(()=>setLoad(old=>({...old,revealing:true})),Math.max(0,900-(performance.now()-loadingStarted.current)));
    return ()=>clearTimeout(timer);
  },[load.sceneReady,props.waitingForPlayers]);
  useEffect(()=>{
    if(!load.revealing)return;
    const timer=window.setTimeout(()=>{setLoad(old=>({...old,done:true}));prepared.current?.();},220);
    return ()=>clearTimeout(timer);
  },[load.revealing]);
  const remaining=useTurnClock(props.game,load.done && !props.tutorialMode);
  const retry=()=>{setLoad({step:0,error:'',sceneReady:false,revealing:false,done:false});setAttempt(value=>value+1);};
  return <SceneErrorBoundary key={attempt} language={props.game.state.language} onRetry={retry}>
    {load.step>=3 && <div className={`entry-game-stage entry-game-stage--game ${load.sceneReady?'is-ready':''}`} inert={!load.done}>
      <Suspense fallback={null}><GameTable3D {...props} turnTimeRemaining={remaining} onSceneReady={sceneReady}/></Suspense>
    </div>}
    {!load.done && <LoadingScreen step={load.sceneReady && props.waitingForPlayers?3:load.step} revealing={load.revealing} error={load.error} onRetry={retry} onCancel={props.onCancel}/>}
  </SceneErrorBoundary>;
}
