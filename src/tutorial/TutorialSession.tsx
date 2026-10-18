import { useEffect, useReducer, useState } from 'react';
import { useGame } from '../hooks/useGame';
import type { GameState } from '../game/state/types';
import type { OfflineProfile } from '../components/menu/SetupFields';
import { GamePresentation } from '../components/table/GamePresentation';
import { EndGameExperience } from '../components/results/EndGameExperience';
import { GameSettingsModal } from '../components/hud/GameSettingsModal';
import { SettingsPanel } from '../App';
import { translate } from '../i18n';
import { prepareTutorialScenario } from './tutorialScenario';
import { initialTutorialState, tutorialPermissions, tutorialReducer } from './tutorialController';
import { TutorialOverlay } from './TutorialOverlay';

export function TutorialSession({ profile, initialSettings, isFullscreenMode, onToggleFullscreen, onExit }: {
  profile: OfflineProfile;
  initialSettings: Pick<GameState, 'language' | 'sound'>;
  isFullscreenMode: boolean;
  onToggleFullscreen: () => void;
  onExit: () => void;
}) {
  const game = useGame({ prepareInitialState: prepareTutorialScenario, initialSettings });
  const [tutorial, send] = useReducer(tutorialReducer, initialTutorialState);
  const [settings, setSettings] = useState(false);
  const [confirm, setConfirm] = useState<'restart' | 'exit' | null>(null);
  const [generation, setGeneration] = useState(0);
  const { state, actions } = game;
  useEffect(() => { send({ type: 'observe', game: state }); }, [state]);
  useEffect(() => {
    if (state.status === 'finished') {
      try { localStorage.setItem('carteado.tutorial-completed', 'true'); } catch { /* Optional persistence. */ }
    }
  }, [state.status]);
  const permission = tutorialPermissions(tutorial, state);
  const guidedGame = {
    ...game,
    derived: { ...game.derived,
      canRoll: game.derived.canRoll && permission.roll,
      primaryActionDisabled: game.derived.primaryActionDisabled || !permission.primary,
    },
    actions: { ...actions,
      toggleCardSelection: (id: string) => {
        if (!permission.cardIds || permission.cardIds.includes(id)) actions.toggleCardSelection(id);
      },
      toggleDiceSelection: (...args: Parameters<typeof actions.toggleDiceSelection>) => { if (permission.dice) actions.toggleDiceSelection(...args); },
      rollSelectedDice: () => { if (permission.roll) actions.rollSelectedDice(); },
      handlePrimaryAction: () => { if (permission.primary) actions.handlePrimaryAction(); },
      passTurn: () => { if (permission.primary) actions.passTurn(); },
    },
  };
  const restart = () => {
    setSettings(false); setConfirm(null); send({ type: 'reset' }); setGeneration(value => value + 1);
    actions.restartGame();
  };
  const exit = () => { actions.resetGame(); onExit(); };
  const t = (key: string, params?: Record<string, string | number | undefined>) => translate(state.language, key, params);
  return <div className="tutorial-session" data-tutorial-step={tutorial.guided ? tutorial.stepId : 'free'} data-tutorial-phase={state.phase}>
    <EndGameExperience state={state} localPlayerId={state.players[0].id} onReplay={restart} onMenu={exit}>
      <GamePresentation game={guidedGame} tutorialMode allowedCardIds={permission.cardIds}
        isFullscreenMode={isFullscreenMode} onOpenSettings={() => setSettings(true)}
        onPrepared={() => actions.startGame(profile)} onCancel={exit} />
      {state.status === 'playing' && state.phase !== 'dealing' && !settings && !confirm &&
        <TutorialOverlay key={generation} tutorial={tutorial} game={state} cardIds={permission.cardIds}
          onContinue={() => send({ type: 'continue' })} onSkip={() => send({ type: 'skip' })} />}
    </EndGameExperience>
    {settings && !confirm && state.status !== 'finished' && <GameSettingsModal title={t('ui.settings')} closeLabel={t('ui.close')} onClose={() => setSettings(false)}>
      <SettingsPanel inMatch canManageMatch isFullscreenMode={isFullscreenMode} language={state.language}
        soundVolume={state.sound.effectsVolume} onChangeLanguage={actions.setLanguage} onChangeSoundVolume={actions.setSoundVolume}
        onToggleFullscreen={onToggleFullscreen} onRequestRestart={() => setConfirm('restart')} onRequestExit={() => setConfirm('exit')} t={t} />
    </GameSettingsModal>}
    {confirm && state.status !== 'finished' && <GameSettingsModal title={confirm === 'restart' ? 'Reiniciar tutorial?' : 'Sair para o menu principal?'} closeLabel="Continuar partida" onClose={() => setConfirm(null)}>
      <p>{confirm === 'restart' ? 'A partida e as instruções voltarão ao início.' : 'Esta partida tutorial será encerrada.'}</p>
      <button onClick={confirm === 'restart' ? restart : exit}>{confirm === 'restart' ? 'Sim, reiniciar' : 'Sim, sair'}</button>
    </GameSettingsModal>}
  </div>;
}
