# Nova experiência de final de partida

## Fluxo e transições

A apresentação começa somente quando `GameState.status` é `finished`. Não altera ranking, regras, turnos ou resultados dos dados.

| Tempo após o encerramento | Apresentação |
| --- | --- |
| 0 ms | Cena preservada; seu conteúdo fica `inert`, sem interação ou foco. |
| 0–1100 ms | Reações existentes dos personagens visíveis sobre a mesa. |
| 1100 ms | Começa a transição do overlay escuro e blur de 5 px, durante 550 ms. |
| 1500 ms | Modal recebe foco e entra em 420 ms, com opacidade, deslocamento de 12 px e escala de 0,97 a 1. |
| Em seguida | Posições aparecem com pequenos atrasos de 100, 180 e 260 ms. |

O estado visual é local: `reacting`, `revealing-overlay`, `showing-results`. O `GameState` permanece intacto. Os timers são limpos ao desmontar. `prefers-reduced-motion` elimina as animações de entrada e do blur, mantendo o período de conclusão.

O componente da cena permanece montado durante toda a sequência. Não há navegação de página, imagem substituta da mesa ou novo modelo 3D dentro do modal.

## Reações e eventos

São reutilizados os estados já existentes de `characterAnimations.ts`: `winning` para o vencedor e `disappointed` para os demais. A primeira pessoa não ganha um avatar adicional. O título informa a colocação do jogador local.

O evento existente `carteado:gameFinished` continua vindo do aviso de colocação. A nova apresentação acrescenta `carteado:winnerReveal` e `carteado:resultsOpen`, com as colocações e o motivo de encerramento disponíveis em `detail`. Nenhum arquivo de áudio foi acrescentado.

## Pódio e ranking parcial

`resultModel` lê exclusivamente entradas com `confirmed: true` e `place` definido, associadas a um jogador existente. O primeiro lugar recebe maior altura, avatar maior e dourado discreto; segundo e terceiro usam prata e bronze.

- Dois jogadores: somente duas posições, sem coluna vazia.
- Três jogadores: pódio com segundo à esquerda, primeiro ao centro e terceiro à direita.
- Quatro jogadores: pódio de três e quarto colocado numa linha complementar.
- Encerramento antecipado: somente primeiro e segundo no pódio. O texto informa que terceiro e quarto não foram disputados; os outros participantes aparecem em “Demais jogadores”, com “Posição não definida”.

Ausência de colocações em estados legados ou incompletos mostra mensagem neutra e jogadores sem posição. `winnerId` sozinho não gera uma colocação na apresentação. A implementação não inventa um novo fluxo de interrupção de partida.

## Estatísticas

“Sua partida” usa os contadores reais do jogador local: cartas recebidas (`cardsBought`, mantendo o rótulo existente), cartas descartadas, efeitos usados e turnos jogados. Campos não numéricos são omitidos. Não são estimados duração, maior soma ou número de dados lançados, pois esses totais não estão disponíveis no contrato atual de estatísticas.

## Ações e acessibilidade

Offline: “Jogar novamente” chama o reinício existente, que preserva nome, avatar, dificuldade e quantidade de jogadores, e cria uma partida limpa. “Menu principal” reseta a partida e retorna à tela inicial existente, desmontando a cena sem recarregar a página.

Online: “Sair da sala e voltar ao menu” chama `leaveRoom`, aguarda o backend e só então limpa a sala local. A falha permanece no modal com mensagem e opção de tentar novamente. Não é criada uma nova sala nem alterado o Firebase para oferecer revanche ou reabrir lobby.

O diálogo recebe foco, contém o ciclo de Tab/Shift+Tab e impede fechamento por Escape. O fundo permanece `inert`. Os botões têm foco visível e a saída online bloqueia cliques repetidos enquanto aguarda. A janela tem rolagem interna em telas menores, estatísticas em duas colunas no mobile e botões empilhados.

## Arquivos

Criados:

- `src/components/results/EndGameExperience.tsx`: sequência, diálogo, pódio, estatísticas, ações e eventos.
- `src/components/results/resultModel.ts`: leitura pura das colocações para apresentação.
- `src/components/results/results.css`: identidade visual, transições e responsividade.
- `src/components/results/resultModel.test.mjs`: proteção contra posições inventadas e estados incompletos.
- `artifacts/results-harness.html`, `results-harness.tsx`, `results-check.mjs`: cenários no navegador e capturas da cena real.
- `RESULTADOS.md`: este relatório.

Alterado: `src/App.tsx`, para substituir a antiga tela que desmontava a mesa pelo resultado sobre a cena, em offline e online. O hook antigo `usePlacementFinalReady` deixou de ser usado pelo App; a nova sequência controla a espera visual.

Modelos, animações, ranking, reducer, regras, turnos, física, DiceZone e menu inicial não foram editados nesta etapa.

## Testes e revisão visual

- `node artifacts/results-check.mjs`: dez cenários obrigatórios de resultados; ausência de modal instantâneo; leitura das estatísticas; foco, Tab, Shift+Tab e Escape; reinício com configurações e ranking limpo; saída online simulada com falha e nova tentativa; ausência de overflow horizontal em 390 px.
- O mesmo teste confirma que o elemento canvas 3D permanece conectado durante os resultados de dois, quatro e final antecipado.
- `node --test src/components/results/resultModel.test.mjs`: três testes aprovados para resultado parcial, legado e referências inválidas.
- `node --test src/game/state/placements.test.mjs artifacts/placements-online.test.mjs src/three/players/characterAnimations.test.mjs`: 27 testes de regressão aprovados.
- `npx.cmd eslint src/components/results src/App.tsx`: aprovado.
- `npm.cmd run build`: aprovado; permanece o aviso de tamanho dos chunks.

Capturas revisadas numa segunda passagem visual:

- `artifacts/results-two.png`
- `artifacts/results-four.png`
- `artifacts/results-partial.png`
- `artifacts/results-mobile.png` (layout mobile em harness sem cena 3D)

Os scripts usam o Vite local e a instalação de Playwright da auditoria desta máquina. As estatísticas das capturas são fixtures de teste; em execução normal o modal lê os valores do GameState.

## Pendências

Homologação da saída e sincronização em sala Firebase real com vários dispositivos. O comportamento de erro/saída da interface e a regressão do serviço foram testados com simulações, sem alterar o backend. Áudio e revanche online não foram implementados nesta etapa.
