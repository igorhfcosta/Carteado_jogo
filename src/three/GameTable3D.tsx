import type { GameTableProps } from "../components/table/GameTable";
import { SidePanelLeft } from "../components/layout/SidePanelLeft";
import { SidePanelRight } from "../components/layout/SidePanelRight";
import { PlayerHand } from "../components/players/PlayerHand";
import { FloatingSiteMenu } from "../components/navigation/FloatingSiteMenu";
import { translate } from "../i18n";
import { GameScene } from "./GameScene";
import { useGame3DState } from "./hooks/useGame3DState";
import { usePhysicalDice } from "./hooks/usePhysicalDice";
import { useOnlineDice } from "./hooks/useOnlineDice";
import { sceneText } from "./text";
import { TurnStatusBar } from "../components/hud/TurnStatusBar";
import { useGraphicsQuality } from "../components/hud/graphicsPreference";
import { hasPlacement } from "../game/state/placements";
import { PlacementNotice } from "../components/table/PlacementNotice";
import type { TutorialPresentationOptions } from "../tutorial/tutorialController";
import { useHudPanels } from '../components/hud/useHudPanels';
import { RotateDeviceOverlay } from '../components/layout/RotateDeviceOverlay';
import { usePhonePortrait } from './usePhonePortrait';
import './gameHud.css';
import {useRef} from 'react';
import {HumanProvider} from './human/HumanProvider';

export default function GameTable3D({ game, onOpenSettings, isFullscreenMode, turnTimeRemaining = 60, onSceneReady, tutorialMode = false, allowedCardIds }: GameTableProps & TutorialPresentationOptions & {onSceneReady?:()=>void}) {
  const { state, actions, derived } = game;
  const handZone=useRef<HTMLElement>(null);
  const { localPlayer, currentPlayer, isLocalTurn, canSelectCards, guidance } = useGame3DState(game);
  const physicalDice = usePhysicalDice(actions.setDiceRollDriver, {
    actorId: currentPlayer?.id ?? "", turn: state.turnNumber, firstPerson: isLocalTurn,
    phase: state.phase, status: state.status,
  });
  const onlineDice=useOnlineDice(game);
  const dice=game.mode==='online'?onlineDice:physicalDice;
  const lowQuality = useGraphicsQuality();
  const phonePortrait = usePhonePortrait();
  const panels = useHudPanels(isLocalTurn && state.phase==='chooseDice'
    ? `${state.turnNumber}:${currentPlayer.id}` : null);
  const text = sceneText(state.language);
  const t = (key: string, params?: Record<string, string | number>) => translate(state.language, key, params);

  return (
    <HumanProvider>
    <div className="game3d game3d-ui" data-phase={state.phase} data-player-count={state.players.length} data-phone-portrait={phonePortrait || undefined}
      data-dice-stage={dice.stage} data-visible-dice={dice.stage === "hidden" ? "" : dice.request?.dice.join(",")}>
      <div className="game3d-content" inert={phonePortrait || undefined} aria-hidden={phonePortrait || undefined}>
      <div className="game3d-canvas" aria-label="Mesa de jogo em 3D">
        <GameScene characterSync={game.mode==='online'?game.online:undefined} state={state} lowQuality={lowQuality} request={dice.request} onSceneReady={onSceneReady}
          onRollComplete={dice.complete} onRollError={dice.fail} onDiceRelease={dice.release}
          diceStage={dice.stage} onDiceMotion={dice.progress} handZone={handZone}
          animation={derived.drawAnimation} />
      </div>
      <div className="game3d-vignette" />
      <PlacementNotice state={state}/>
      {state.status === "playing" && state.phase !== "dealing" && currentPlayer && !hasPlacement(currentPlayer.id,state.placements) && <TurnStatusBar player={currentPlayer} remaining={turnTimeRemaining} tutorialMode={tutorialMode} isLocalTurn={isLocalTurn} guidance={guidance} language={state.language} turnKey={`${state.turnNumber}:${currentPlayer.id}`}/>}
      {!isFullscreenMode && <FloatingSiteMenu />}
      <div className="game3d-left">
        <SidePanelLeft compactHud panelOpen={panels.diceOpen} onTogglePanel={panels.toggleDice} selectedDice={state.selectedDice} currentPlayerName={currentPlayer?.name ?? "—"}
          currentPlayerAvatarPath={currentPlayer?.avatarPath} turnTimeRemaining={turnTimeRemaining}
          language={state.language} onOpenSettings={onOpenSettings} onToggleDiceSelection={actions.toggleDiceSelection}
          onRollDice={actions.rollSelectedDice} canRoll={derived.canRoll} phase={state.phase}
          isHumanTurn={isLocalTurn} hasRolled={state.phase === "rolling" || Boolean(state.currentRoll)}
          guidanceMessage={guidance} />
      </div>
      <div className="game3d-right">
        <SidePanelRight hideTips compactHud logMode={panels.logMode} onToggleLog={panels.toggleLog} onCloseLog={panels.closeLog} log={state.log} language={state.language} guidanceMessage={guidance}
          primaryActionLabel={derived.primaryActionLabel}
          primaryActionDisabled={derived.primaryActionDisabled || state.phase === "rolling" || !isLocalTurn}
          onPrimaryAction={actions.handlePrimaryAction} />
      </div>
      {dice.error && <div className="game3d-status" role="alert">{text.rollError}</div>}
      {dice.stage === 'resolved' && state.currentRoll && <div className="dice-result-accessibility" role="status" aria-live="polite" aria-atomic="true">
        {state.currentRoll.dice.map((sides, index) => <span key={index}>D{sides}: {state.currentRoll!.results[index]}. </span>)}
      </div>}
      {localPlayer && <section ref={handZone} className="game3d-hand-zone" aria-label={text.hand}>
        <PlayerHand key={localPlayer.id} cards={localPlayer.hand} language={state.language} selectedCardIds={state.selectedCardIds}
          onToggleCardSelection={actions.toggleCardSelection}
          disabled={!canSelectCards} allowedCardIds={allowedCardIds} />
        <div className="game3d-local-badge">
          {localPlayer.avatarPath && <img src={localPlayer.avatarPath} alt="" />}
          <div><strong>{localPlayer.name}</strong><span>{t("ui.cards", { count: localPlayer.hand.length })}</span></div>
          <span className={`game3d-turn-dot ${isLocalTurn ? "is-active" : ""}`} aria-label={isLocalTurn ? text.turn : text.waiting} />
        </div>
      </section>}
      {derived.floatingNotice?.tone === "effect" && <div key={derived.floatingNotice.id} className="game3d-notice" role="status">
        {t(derived.floatingNotice.messageKey, derived.floatingNotice.params)}
      </div>}
      {derived.drawAnimation?.kind === "effectReveal" && <div className="game3d-effect-reveal" role="status">
        <img src={derived.drawAnimation.cardImage} alt={t(derived.drawAnimation.messageKey, derived.drawAnimation.params)} />
        <p>{t(derived.drawAnimation.messageKey, derived.drawAnimation.params)}</p>
      </div>}
      </div>
      {phonePortrait ? <RotateDeviceOverlay language={state.language} /> : null}
    </div>
    </HumanProvider>
  );
}
