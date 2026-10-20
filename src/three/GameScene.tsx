import { memo, Suspense, useEffect } from "react";
import { Canvas } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import { Physics } from "@react-three/rapier";
import type { GameState } from "../game/state/types";
import type { GameTableProps } from "../components/table/GameTable";
import { GameCamera } from "./GameCamera";
import { GameTable } from "./GameTable";
import { Lighting } from "./environment/Lighting";
import { Environment } from "./environment/Environment";
import { PlayerSeat } from "./players/PlayerSeat";
import { DiceLaunch } from "./dice/DiceLaunch";
import type { DiceReleasePair } from "./firstPerson/diceRelease";
import { getPlayerPositions } from "./utils/playerPositions";
import { CardDeck3D } from "./cards/CardDeck3D";
import { DiscardPile3D } from "./cards/DiscardPile3D";
import { CharacterCardMotion } from "./players/CharacterCardMotion";
import { DicePhysics, DiceTableCollider } from "./dice/DicePhysics";
import { sceneText } from "./text";
import type { DiceVisualStage, PhysicalDiceRequest } from "./hooks/usePhysicalDice";
import { tableLayout } from "./utils/tableLayout";
import { characterSnapshot } from "./players/characterAnimations";
import { SceneReady } from "./SceneReady";
import { OnlineDice } from "./dice/OnlineDice";
import { RenderMonitor } from './RenderMonitor';
import { traceRender, useRenderLifecycle } from './renderDiagnostics';
import { preloadCardTextures } from './cards/cardTextures';
import type {RefObject} from 'react';
import {HumanPlayer} from './human/HumanPlayer';

type Props = {
  handZone?:RefObject<HTMLElement|null>;
  characterSync?: {epoch?:string;revision?:number;connected?:boolean};
  onSceneReady?: () => void;
  state: GameState;
  lowQuality: boolean;
  request: PhysicalDiceRequest | null;
  onRollComplete: (id: number, values: [number, number]) => void;
  onRollError: (id: number) => void;
  onDiceRelease: (id: number, transforms: DiceReleasePair) => void;
  diceStage: DiceVisualStage;
  onDiceMotion: (id: number, stage: "rolling" | "settling") => void;
  animation: GameTableProps["game"]["derived"]["drawAnimation"];
};

export const GameScene = memo(function GameScene({ handZone, characterSync, state, lowQuality, request, onRollComplete, onRollError, animation, diceStage, onDiceMotion, onDiceRelease, onSceneReady }: Props) {
  useRenderLifecycle('GameScene');
  useEffect(preloadCardTextures, []);
  useEffect(() => traceRender('state', {turn: state.turnNumber, phase: state.phase, status: state.status, lowQuality, diceStage}), [state.turnNumber, state.phase, state.status, lowQuality, diceStage]);
  const text = sceneText(state.language);
  const seats = getPlayerPositions(state.players, state.players[0]?.id);
  const current = state.players[state.currentPlayerIndex];
  return (
    <Canvas frameloop="always" shadows={!lowQuality} dpr={lowQuality ? 1 : [1, 1.5]} camera={{ position: [0, 6.2, 11.8], fov: 46, near: 0.1, far: 60 }}
      gl={{ antialias: true, alpha: false, powerPreference: "default" }}
      fallback={<p>{text.unavailable}</p>}>
      <color attach="background" args={["#191612"]} />

      <RenderMonitor />
      <GameCamera focusDice={diceStage !== "hidden" && diceStage !== "resolved"} />
      <Lighting />
      {handZone&&<HumanPlayer handZone={handZone} count={seats.find(seat=>seat.isLocal)?.player.hand.length??0}/>}
      <Suspense fallback={<Html center><span className="scene-caption">{text.loading}</span></Html>}>
        <Environment lowQuality={lowQuality} />
        <GameTable />
        {seats.filter((seat) => !seat.isLocal).map((seat) => (
          <PlayerSeat key={seat.player.id} {...seat} language={state.language}
            rigExperiment={import.meta.env.DEV && seat.player.id===seats.find(s=>!s.isLocal)?.player.id}
            lowQuality={lowQuality} snapshot={characterSnapshot(state, seat.player, diceStage, request?.id ?? 0, characterSync)}
            isActive={current?.id === seat.player.id}
            animationState={current?.id !== seat.player.id ? "idle" : state.phase === "rolling" ? "rollingDice" : "thinking"} />
        ))}
        <CardDeck3D count={state.numericDeck.length} label={text.numeric} kind="numeric" position={tableLayout.numericDeck} />
        <CardDeck3D count={state.effectDeck.length} label={text.effects} kind="effect" position={tableLayout.effectDeck} />
        <DiscardPile3D cards={state.discardPile} language={state.language} label={text.discard} position={tableLayout.discard} highlighted={state.selectedCardIds.length > 0} />
        <CharacterCardMotion state={state} animation={animation} />
        <DiceLaunch request={request} stage={diceStage} onRelease={onDiceRelease}/>
        <Suspense fallback={null}>
          <Physics gravity={[0, -9.81, 0]} timeStep={1 / 60} colliders={false}>
            <DiceTableCollider />
            <SceneReady onReady={onSceneReady}/>
            {request?.officialResults && diceStage !== 'hidden' && diceStage !== 'preparingRoll' && <OnlineDice key={request.id} request={request} resolved={diceStage === 'resolved'}/>}
            {request && !request.officialResults && diceStage !== "hidden" && diceStage !== "preparingRoll" && <DicePhysics key={request.id} selectedDice={request.dice} rollId={request.id}
              releaseTransforms={request.release}
              rolling={diceStage === "spawning" || diceStage === "rolling" || diceStage === "settling"}
              fading={diceStage === "removing"} resolved={diceStage === "resolved"}
              results={state.currentRoll?.results}
              onMotionChange={stage => onDiceMotion(request.id, stage)} onRollComplete={values => onRollComplete(request.id, values)} onRollError={() => onRollError(request.id)} />}
          </Physics>
        </Suspense>
      </Suspense>
    </Canvas>
  );
});

