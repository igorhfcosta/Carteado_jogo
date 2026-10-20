# Tela de carregamento

## Estrutura e aparência
Marca existente, título, fase atual, dado d6, barra por etapas, quatro marcadores e dica. Fundo inteiramente em CSS: gradientes roxos e violetas, estantes discretas, contorno de mesa e cartas decorativas em tons quentes. Nenhum novo recurso de imagem, biblioteca ou cena 3D para o loading.

## Progresso real
1. Arrumando a mesa: importação do módulo da cena.
2. Calibrando os dados: importação e inicialização do Rapier existente.
3. Embaralhando as cartas: carregamento e decodificação das imagens existentes.
4. Chamando os jogadores: montagem da cena até o callback onSceneReady.

A barra representa etapas concluídas (0 a 4), não porcentagem de bytes. A interpolação CSS suaviza os avanços reais, sem progresso inventado. Etapas rápidas podem terminar rapidamente; todos os marcadores permanecem visíveis. O preload não foi modificado.

Exibição mínima de 900 ms, contados desde o início do preload, seguida da transição de saída de 220 ms. Se o preparo demorar mais, não se acrescentam outros 900 ms. O início da partida continua condicionado à cena pronta e ao fim da transição. Timers são cancelados no desmonte e na nova tentativa.

## Dicas
Baseadas em src/tutorial/tutorialHelp.ts e tutorialCopy.ts; alternam a cada 6 segundos e param durante erro ou saída.
- Seja o primeiro a ficar sem cartas na mão.
- Escolha dois dados diferentes entre D4, D6, D8 e D10.
- Após rolar, você pode descartar cartas de valor igual à soma dos dois dados.
- O curinga combina com qualquer soma dos dados.
- Use a carta +1E no seu turno para comprar uma carta de efeito.
- Você pode selecionar mais de uma carta válida para a soma.

## Animação e acessibilidade
Dado com seis faces e pontos em HTML/CSS, rotação e deslocamento vertical suave. Sem física adicional. prefers-reduced-motion desliga animações e transições. Progresso com semântica ARIA; fase anunciada como status; etapas identificadas também por números, check e texto. Dicas não provocam anúncios automáticos repetitivos. Erro, nova tentativa e retorno ao menu preservados. Grade de etapas em duas colunas no celular e rolagem vertical disponível em telas baixas.

## Arquivos
- Criado: src/components/menu/loading.css.
- Alterado: src/components/menu/LoadingScreen.tsx.
- Alterado: src/components/table/GamePresentation.tsx (apenas tempo de apresentação e saída do loading).
- Criado: artifacts/loading-new-check.mjs (verificação no navegador).
- Criado: LOADING.md (este documento).
