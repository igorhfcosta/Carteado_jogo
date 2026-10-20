import { useEffect, useState } from "react";
import { publicAsset } from "../../utils/assets";
import "./menu.css";
import "./loading.css";

// Actual preload order: scene module, physics, images, scene ready.
const phases = ['Arrumando a mesa', 'Calibrando os dados', 'Embaralhando as cartas', 'Chamando os jogadores'];
// Short versions of the rules in tutorialHelp.ts and tutorialCopy.ts.
const tips = [
  'Seja o primeiro a ficar sem cartas na mão.',
  'Escolha dois dados diferentes entre D4, D6, D8 e D10.',
  'Após rolar, você pode descartar cartas de valor igual à soma dos dois dados.',
  'O curinga combina com qualquer soma dos dados.',
  'Use a carta +1E no seu turno para comprar uma carta de efeito.',
  'Você pode selecionar mais de uma carta válida para a soma.',
];
const faces = [[5], [1,9], [1,5,9], [1,3,7,9], [1,3,5,7,9], [1,3,4,6,7,9]];

export function LoadingScreen({step,revealing=false,error,onRetry,onCancel}:{step:number;revealing?:boolean;error?:string;onRetry?:()=>void;onCancel?:()=>void}) {
  const [tip, setTip] = useState(0);
  const completed = Math.min(4, Math.max(0, step));
  const status = completed === 4 ? 'Tudo pronto. Boa partida!' : `${phases[completed]}…`;
  useEffect(() => {
    if (error || revealing) return;
    const timer = window.setInterval(() => setTip(value => (value + 1) % tips.length), 6000);
    return () => window.clearInterval(timer);
  }, [error, revealing]);

  return <div className={`entry-loading ${revealing?'is-revealing':''} ${error?'has-error':''}`} data-loading-step={completed}>
    <div className="loading-library" aria-hidden="true"><i/><i/><i/></div>
    <div className="loading-table" aria-hidden="true"><i/><i/></div>
    <section className="loading-content" aria-labelledby="loading-title">
      <div className="loading-brand"><img src={publicAsset('logo/logo.webp')} alt=""/><span>CARTEADO <small>DA PROBABILIDADE</small></span></div>
      <span className="loading-eyebrow">A próxima jogada começa aqui</span>
      <h1 id="loading-title">Preparando a partida</h1>
      <p className="loading-phase" role="status" aria-atomic="true"><span key={error || status}>{error ? 'A preparação foi interrompida' : status}</span></p>
      <div className="loading-dice-scene" aria-hidden="true">
        <div className="loading-dice-shadow"/>
        <div className="loading-dice-bounce"><div className="loading-dice">
          {faces.map((pips, face) => <div className={`loading-dice-face loading-dice-face--${face}`} key={face}>
            {Array.from({length:9}, (_, index) => <i className={pips.includes(index+1)?'has-pip':''} key={index}/>)}</div>)}
        </div></div>
      </div>
      <div className="loading-progress-heading"><span>Preparação da mesa</span><span>{completed} / 4 etapas</span></div>
      <div className="loading-progress" role="progressbar" aria-label="Etapas de preparação concluídas" aria-valuemin={0} aria-valuemax={4} aria-valuenow={completed} aria-valuetext={`${completed} de 4 etapas concluídas. ${error ? 'Preparação interrompida.' : status}`}>
        <div className="loading-progress-fill" style={{transform:`scaleX(${completed / 4})`}}/>
      </div>
      <ol className="loading-phases" aria-label="Etapas do carregamento">
        {phases.map((phase, index) => <li key={phase} className={index < completed?'is-complete':index === completed?'is-current':''} aria-current={index === completed?'step':undefined}>
          <span className="loading-phase-marker" aria-hidden="true">{index < completed?'✓':index+1}</span>
          <span>{phase}<small>{index < completed?'Concluída':index === completed?(error?'Interrompida':'Em andamento'):'A seguir'}</small></span>
        </li>)}
      </ol>
      {error ? <div className="loading-error"><p role="alert">{error}</p>{onRetry && <button onClick={onRetry}>Tentar novamente</button>}</div> :
        <aside className="loading-tip" aria-label="Dica do jogo"><span className="loading-tip-label">DICA DA MESA <span>{tip+1} / {tips.length}</span></span><p key={tip}>{tips[tip]}</p></aside>}
      {onCancel && <button className="loading-cancel" onClick={onCancel}>Voltar ao menu</button>}
    </section>
  </div>;
}
