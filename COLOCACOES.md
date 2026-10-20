# Colocações e continuidade da partida

A condição de término individual continua sendo a existente em `getWinner`: mão vazia. A distribuição inicial não concede colocações. A primeira colocação preenche `winnerId`, mas somente `status === "finished"` indica encerramento da partida.

## Estado do ranking

`GameState.placements` é a fonte única. Cada entrada contém `playerId`, `place`, `confirmed`, `automatic` e `finishedAt`. A ordem das entradas confirmadas representa a ordem de chegada. `automatic` identifica a última posição atribuída sem outro turno. Posições não disputadas usam `place: null`, `confirmed: false`, `automatic: false` e `finishedAt: null`.

`endReason` é `null` durante a disputa, `normal` no encerramento completo ou `humanSecondPlaceEarlyEnd` na exceção abaixo. Os seletores `selectFinishedPlayers`, `selectRemainingPlayers` e `selectActivePlayers` derivam os participantes desse estado, sem outra lista mutável. No encerramento antecipado, os dois bots não classificados continuam em `remainingPlayers`; `activePlayers` fica vazio porque a partida terminou.

## Regras

| Participantes | Encerramento |
| --- | --- |
| 2 | Primeiro a esvaziar a mão recebe 1º; o restante recebe 2º automaticamente. |
| 3 | Após o 1º, os outros continuam. Após o 2º, o restante recebe 3º automaticamente. |
| 4 | Após o 1º e após um bot em 2º, a disputa continua. Após o 3º, o restante recebe 4º automaticamente. |
| 4, humano em 2º | Encerra com 1º e 2º confirmados; os dois bots restantes ficam sem posição definida. |

Humano em primeiro continua como espectador até os bots completarem as colocações necessárias. A exceção pressupõe um humano e três bots; salas online com vários humanos continuam a disputa completa.

## Participantes, turnos e estatísticas

Os jogadores permanecem no array original, preservando assento, avatar e dados. A navegação procura o próximo `playerId` elegível na ordem original dos assentos e só depois resolve seu índice. As penalidades de pular turno continuam sendo consumidas pelos jogadores ativos.

Quem terminou deixa de receber turno e cronômetro, deixa de ser alvo dos efeitos direcionados ao próximo participante e não pode comprar, descartar ou lançar dados. O turno final entra nas estatísticas uma vez; depois elas ficam congeladas. Os jogadores ativos continuam registrando suas próprias ações.

O hook cancela os callbacks pendentes controlados pelo jogo ao registrar uma colocação. Ações e resultados físicos tardios verificam participante, turno e geração da execução. O reducer também rejeita compras para classificados e preserva seus dados em atualizações de jogadores. No online, as ações dos bots revalidam o estado compartilhado dentro das transações e a classificação libera o bloqueio do bot anterior.

## Avisos, Registro e eventos

O aviso temporário aparece sobre a mesa por até 2,6 segundos, sem confirmação. A partida continua com os tempos normais de atuação dos bots; o aviso não bloqueia as ações. No encerramento, a apresentação mantém a mesa por aproximadamente 2,2 segundos antes de abrir a tela final existente.

O Registro recebe colocação conquistada, última colocação automática, continuidade e motivo de encerramento. Textos disponíveis em português, inglês e espanhol.

Eventos preparados pela apresentação: `carteado:playerFinished`, `carteado:placementAwarded` e `carteado:gameFinished`. O último inclui `placements` e `endReason`. São eventos locais para apresentação, não uma segunda fonte de estado nem um protocolo de sincronização.

## Arquivos de implementação

- `src/game/state/placements.ts`, `placementTransition.ts`: classificação e transição de turno/fim.
- `src/game/state/types.ts`, `actions.ts`, `initialState.ts`, `gameReducer.ts`, `selectors.ts`: contrato, inicialização, proteção e leitura do estado.
- `src/hooks/useGame.ts`: ciclo local, bots, callbacks e ações.
- `src/hooks/useOnlineGame.ts`, `src/services/onlineGameService.js`, `src/services/roomService.d.ts`: adaptação do estado e transações online.
- `src/three/hooks/useGame3DState.ts`, `useTurnClock.ts`: controles e cronômetro dos participantes ativos.
- `src/components/table/PlacementNotice.tsx`, `src/three/GameTable3D.tsx`: aviso e eventos de apresentação.
- `src/hooks/usePlacementFinalReady.ts`, `src/App.tsx`: breve apresentação da última colocação antes da tela final existente.
- `src/i18n/pt-BR.ts`, `en.ts`, `es.ts`: mensagens do Registro e aviso.

## Validação

- `node --test src/game/state/placements.test.mjs artifacts/placements-online.test.mjs`: 23 testes aprovados, incluindo os nove cenários obrigatórios no estado local e no serviço online, duplicação, ordem de turnos, estatísticas e ações recusadas.
- `node artifacts/placements-hook-check.mjs`: nove cenários no hook React real; conclusão física atrasada, bot cancelado, próximo bot ativo, congelamento de estatísticas e reinício.
- `node artifacts/placements-ui-check.mjs`: descarte humano real, continuação autônoma dos bots, aviso temporário, espera da tela final e eventos.
- `node artifacts/engine-runner.mjs`: seis verificações do contrato de lançamento, cancelamento e resultado físico.
- `node --test src/three/dice/*.test.mjs src/three/firstPerson/*.test.mjs src/three/players/characterAnimations.test.mjs`: 14 testes de regressão aprovados, incluindo 144 lançamentos físicos em pares.
- Build de produção aprovado; ESLint dos arquivos centrais alterados aprovado. O build mantém o aviso de tamanho dos chunks.

Os scripts de navegador usam o Vite local e o Playwright instalado no diretório temporário de auditoria desta máquina; seus endereços estão nos próprios scripts. Não são testes de Firebase em produção.

## Multiplayer e pendências

O serviço reutiliza a regra compartilhada de classificação e grava `placements`/`endReason` nas transações existentes. `winnerId` permanece para compatibilidade. Salas antigas sem esses campos são lidas com lista vazia e motivo nulo. A estrutura de jogadores, autenticação, assinatura de sala e arquitetura Firebase permanecem as existentes. O helper legado `roomService.finishRoom` não participa do fluxo de jogadas; o fluxo usa `onlineGameService`.

A sincronização foi validada com transporte Firestore simulado executando o serviço de produção. Resta a homologação em sala real com vários clientes e reconexão de rede. Pódio, nova tela de resultados e novas animações ficam para a próxima etapa solicitada; os dados necessários estão disponíveis.
