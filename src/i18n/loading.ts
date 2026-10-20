import type {LanguageCode} from '../game/state/types';

const messages={
  'pt-BR':{
    phases:['Arrumando a mesa','Calibrando os dados','Embaralhando as cartas','Preparando personagens e mesa'],
    tips:['Seja o primeiro a ficar sem cartas na mão.','Escolha dois dados diferentes entre D4, D6, D8 e D10.','Após rolar, você pode descartar cartas de valor igual à soma dos dois dados.','O curinga combina com qualquer soma dos dados.','Use a carta +1E no seu turno para comprar uma carta de efeito.','Você pode selecionar mais de uma carta válida para a soma.'],
    ready:'Tudo pronto. Boa partida!',eyebrow:'A próxima jogada começa aqui',title:'Preparando a partida',interrupted:'A preparação foi interrompida',progress:'Preparação da mesa',steps:'{count} / 4 etapas',progressLabel:'Etapas de preparação concluídas',progressText:'{count} de 4 etapas concluídas.',phasesLabel:'Etapas do carregamento',complete:'Concluída',running:'Em andamento',next:'A seguir',stopped:'Interrompida',tip:'Dica do jogo',tipLabel:'DICA DA MESA',retry:'Tentar novamente',cancel:'Voltar ao menu',failed:'Não foi possível preparar a partida. Confira a conexão e tente novamente.',
  },
  en:{
    phases:['Setting the table','Preparing the dice','Shuffling the cards','Preparing characters and table'],
    tips:['Be the first to run out of cards.','Choose two different dice from D4, D6, D8 and D10.','After rolling, discard cards whose value equals the sum of the dice.','The joker matches any dice sum.','Use the +1E card on your turn to draw an effect card.','You can select more than one valid card for the sum.'],
    ready:'All ready. Enjoy the game!',eyebrow:'Your next move starts here',title:'Preparing the game',interrupted:'Preparation was interrupted',progress:'Table preparation',steps:'{count} / 4 stages',progressLabel:'Completed preparation stages',progressText:'{count} of 4 stages completed.',phasesLabel:'Loading stages',complete:'Complete',running:'In progress',next:'Up next',stopped:'Interrupted',tip:'Game tip',tipLabel:'TABLE TIP',retry:'Try again',cancel:'Back to menu',failed:'The game could not be prepared. Check your connection and try again.',
  },
  es:{
    phases:['Preparando la mesa','Preparando los dados','Barajando las cartas','Preparando personajes y mesa'],
    tips:['Sé el primero en quedarte sin cartas.','Elige dos dados diferentes entre D4, D6, D8 y D10.','Después de lanzar, descarta cartas cuyo valor sea igual a la suma de los dados.','El comodín combina con cualquier suma.','Usa la carta +1E en tu turno para robar una carta de efecto.','Puedes seleccionar más de una carta válida para la suma.'],
    ready:'¡Todo listo! ¡Buena partida!',eyebrow:'Tu próxima jugada empieza aquí',title:'Preparando la partida',interrupted:'Se interrumpió la preparación',progress:'Preparación de la mesa',steps:'{count} / 4 etapas',progressLabel:'Etapas de preparación completadas',progressText:'{count} de 4 etapas completadas.',phasesLabel:'Etapas de carga',complete:'Completada',running:'En curso',next:'A continuación',stopped:'Interrumpida',tip:'Consejo del juego',tipLabel:'CONSEJO DE LA MESA',retry:'Intentar de nuevo',cancel:'Volver al menú',failed:'No se pudo preparar la partida. Revisa tu conexión e inténtalo de nuevo.',
  },
} as const;
export function loadingText(language:LanguageCode){return messages[language];}
