import { GameSettingsModal } from '../components/hud/GameSettingsModal';
import { tutorialHelp, type TutorialHelpProvider } from './tutorialHelp';

export function TutorialHelpPanel({ onClose, provider = tutorialHelp }: {
  onClose: () => void; provider?: TutorialHelpProvider;
}) {
  return <GameSettingsModal title="Ajuda do tutorial" closeLabel="Voltar à partida" onClose={onClose}>
    <div className="tutorial-faq">{provider.answers.map(({ question, answer }) =>
      <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</div>
  </GameSettingsModal>;
}
