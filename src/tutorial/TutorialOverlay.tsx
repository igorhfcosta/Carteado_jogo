import { useEffect, useRef, useState } from 'react';
import type { GameState } from '../game/state/types';
import { explanatorySteps, type TutorialState } from './tutorialController';
import { tutorialCopy } from './tutorialCopy';
import { TutorialHighlight } from './TutorialHighlight';
import { TutorialHelpPanel } from './TutorialHelpPanel';
import './tutorial.css';

export function TutorialOverlay({ tutorial, game, cardIds, onContinue, onSkip }: {
  tutorial: TutorialState; game: GameState; cardIds?: string[];
  onContinue: () => void; onSkip: () => void;
}) {
  const [hidden, setHidden] = useState(false);
  const [help, setHelp] = useState(false);
  const card = useRef<HTMLElement>(null);
  const copy = tutorialCopy(tutorial.stepId, game);
  const explanatory = explanatorySteps.includes(tutorial.stepId);
  const visible = tutorial.guided && !hidden && !help;
  useEffect(() => {
    if (visible && explanatory) card.current?.focus();
  }, [tutorial.stepId, visible, explanatory]);
  const selectors = {
    hand: cardIds?.length ? cardIds.map(id => `.player-hand-card[data-card-id="${CSS.escape(id)}"]:not(:disabled)`).join(',') : '.game3d .player-hand',
    decks: '[data-tutorial-anchor="deck"]',
    dice: '.game3d .dice-card', roll: '.game3d .roll-area button',
    result: '.game3d-canvas', primary: '.game3d .primary-action-area button',
    turn: '.turn-hud', general: '',
  };
  return <div className="tutorial-layer" data-tutorial-guided={tutorial.guided}>
    {visible && <>
      <TutorialHighlight selector={selectors[copy.target]} />
      <section ref={card} tabIndex={-1} className="tutorial-card" data-step={tutorial.stepId} data-target={copy.target}
        aria-labelledby="tutorial-title" onKeyDown={event => { if (event.key === 'Escape') setHidden(true); }}>
        <div className="tutorial-card-heading"><span>Partida guiada</span><button aria-label="Recolher instrução" onClick={() => setHidden(true)}>−</button></div>
        <div aria-live="polite" aria-atomic="true"><h2 id="tutorial-title">{copy.title}</h2><p>{copy.message}</p></div>
        {explanatory && <button className="tutorial-continue" onClick={onContinue}>{tutorial.stepId === 'hand' ? 'Entendi' : 'Continuar'}</button>}
        <button className="tutorial-skip" onClick={onSkip}>Pular instruções</button>
      </section>
    </>}
    <div className="tutorial-tools">
      {tutorial.guided && hidden && <button onClick={() => setHidden(false)}>Retomar guia</button>}
      <button onClick={() => setHelp(true)}>ⓘ Ajuda</button>
    </div>
    {help && <TutorialHelpPanel onClose={() => setHelp(false)} />}
  </div>;
}
