export interface TutorialAnswer { question: string; answer: string }
/** A future provider can implement this contract without changing the panel. No network today. */
export interface TutorialHelpProvider { answers: readonly TutorialAnswer[] }
export const tutorialHelp: TutorialHelpProvider = { answers: [
  { question: 'O que preciso fazer para vencer?', answer: 'Ser o primeiro a ficar sem cartas na mão. No início do turno você compra uma carta numérica e faz um descarte antes de escolher os dados.' },
  { question: 'Como escolho os dados?', answer: 'Escolha dois dados diferentes entre D4, D6, D8 e D10. D4 tem resultados de 1 a 4; D6, de 1 a 6; D8, de 1 a 8; D10, de 1 a 10.' },
  { question: 'O que significa a soma?', answer: 'Depois da rolagem, você pode descartar cartas numéricas de valor igual à soma dos dois dados. Curingas também são válidos. Pode selecionar mais de uma carta válida.' },
  { question: 'Para que servem as cartas de efeito?', answer: '+1E compra um efeito. Comprar carta numérica acrescenta uma carta à mão; Rolar novamente exige uma rolagem anterior; Bloquear oponente faz o próximo adversário perder uma vez. Perder a vez é aplicado automaticamente ao comprar esse efeito.' },
  { question: 'Quando posso passar o turno?', answer: 'Depois de rolar, termine suas ações e deixe as cartas desmarcadas para usar Passar turno. Você pode passar sem descartar pela soma. Efeitos também podem encerrar a vez. Neste jogo, a fase de escolha dos dados também permite passar; o guia pede o lançamento para você aprender.' },
  { question: 'Esta partida tem resultados preparados?', answer: 'A distribuição inicial e o primeiro efeito são preparados apenas para ensinar. Os resultados dos dados vêm da física real, e você escolhe livremente quais dados lançar. Não há limite de tempo.' },
] };
