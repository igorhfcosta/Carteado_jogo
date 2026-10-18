import type { GameState } from '../game/state/types';
import type { TutorialStepId } from './tutorialController';
import { getPlayableCards } from '../game/rules/gameRules';

export type TutorialTarget = 'hand' | 'decks' | 'dice' | 'roll' | 'result' | 'primary' | 'turn' | 'general';
export function tutorialCopy(step: TutorialStepId, game: GameState): { title: string; message: string; target: TutorialTarget } {
  const sum = game.currentRoll?.sum;
  const selected = game.selectedCardIds.length > 0;
  const copy: Record<TutorialStepId, { title: string; message: string; target: TutorialTarget }> = {
    hand: { title: 'Estas são suas cartas', message: 'As cartas numéricas têm valores. O curinga combina com qualquer soma; a carta +1E permite comprar um efeito especial.', target: 'hand' },
    decks: { title: 'Dois baralhos', message: 'Você compra uma carta numérica no início do turno. Ao usar +1E, recebe uma carta do baralho de efeitos.', target: 'decks' },
    objective: { title: 'Como vencer', message: 'Seja o primeiro a ficar sem cartas na mão. Escolha os dados pensando nos valores que você quer descartar.', target: 'general' },
    discard: { title: selected ? 'Confirme o descarte' : 'Seu primeiro descarte', message: selected ? 'Use o botão de ação para descartar a carta escolhida. Selecione apenas uma.' : 'A compra do início do turno já aconteceu. Escolha uma carta numérica para descartar antes de escolher os dados.', target: selected ? 'primary' : 'hand' },
    dice: { title: 'Escolha dois dados diferentes', message: 'O número indica os resultados possíveis: D4: 1–4 · D6: 1–6 · D8: 1–8 · D10: 1–10. A combinação é sua.', target: 'dice' },
    roll: { title: game.phase === 'rolling' ? 'Observe o lançamento' : 'Agora lance os dados', message: game.phase === 'rolling' ? 'Aguarde os dados pararem. O resultado vem das faces que ficarem para cima.' : 'Os dois dados estão escolhidos. Clique em Rolar dados.', target: 'roll' },
    result: { title: 'Observe os dois dados', message: 'Leia o resultado em cada dado e calcule a soma. Você pode descartar cartas desse valor ou curingas.', target: 'result' },
    play: { title: selected ? 'Use a carta escolhida' : 'Quais cartas combinam?', message: selected ? 'Confirme no botão de ação. Você pode descartar uma ou mais cartas válidas para a soma.' : 'Calcule a soma dos dados e escolha uma carta compatível; o curinga também vale.', target: selected ? 'primary' : 'hand' },
    effect: { title: 'Experimente a carta +1E', message: `${getPlayableCards(game.players[0].hand, sum).length ? '' : 'Não há mais cartas compatíveis com a soma. '}Selecione +1E e confirme para comprar um efeito. Ela pode ser usada no seu turno, antes ou depois da rolagem.`, target: selected ? 'primary' : 'hand' },
    useEffect: { title: 'Um efeito muda a partida', message: 'Você recebeu Comprar carta numérica. Selecione e confirme para comprar uma carta. Neste tutorial, esse primeiro efeito foi preparado para você experimentar.', target: selected ? 'primary' : 'hand' },
    pass: { title: 'Passe o turno', message: 'Quando terminar suas ações, clique em Passar turno. Depois da rolagem, você também pode passar sem descartar pela soma.', target: 'primary' },
    bot: { title: 'Agora é o turno do adversário', message: 'Observe as cartas e os dados usados pelo bot. Ele joga com as mesmas regras; espere sua vez voltar.', target: 'turn' },
    complete: { title: 'Você já conhece as principais regras!', message: 'Agora termine esta mesma partida sozinho, sem limite de tempo. As dicas do turno e a Ajuda continuam disponíveis.', target: 'general' },
  };
  if (game.phase === 'transition') return { title: 'O efeito está acontecendo', message: 'Observe a carta revelada. O guia continua assim que o jogo concluir a ação.', target: 'general' };
  return copy[step];
}
