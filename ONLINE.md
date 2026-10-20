# Modo online — auditoria e entrega

## Estado encontrado

A retomada encontrou uma migração parcialmente implementada: transporte por Cloud Functions, separação das mãos, lista pública, lobby e adaptação da cena 3D já estavam nos arquivos, mas as dependências e a validação do backend não estavam concluídas. O motor em `functions/src/engine.js` foi extraído do serviço online anterior; continua importando a configuração, distribuição inicial, regras de cartas e colocações existentes. O backup em `artifacts/onlineGameService-before-placements.js` registra a arquitetura anterior, com transações feitas pelo cliente e o estado integral no documento da sala.

Não foram redesenhados mesa, câmera, personagens, cartas, HUD, loading, tutorial, regras ou tela final. O online usa a apresentação existente.

## Firebase e autoridade

O projeto configurado é `carteado-da-probabilidade`, região `us-central1`. Firebase Authentication anônimo fornece o UID estável, recuperado antes de autenticar novamente. Não há conta permanente.

| Coleção | Conteúdo e acesso |
| --- | --- |
| `onlineState/{code}` | Estado completo, baralhos, mãos e recibos de ações. Apenas o backend. |
| `onlineRooms/{code}` | Estado público da partida; leitura apenas por participantes. Sem mãos ou baralhos completos. |
| `onlineRooms/{code}/hands/{uid}` | Mão e mensagens privadas do próprio participante. |
| `publicRooms/{code}` | Código, nome, nome do anfitrião, contagem, capacidade, status, data e versão. Sem UIDs ou mãos. |
| `onlineSessions/{uid}` | Referência da sessão, acessível apenas ao backend. |

O callable `onlineCommand` recebe intenções, autentica, valida versão, pertencimento, turno, fase, cartas, capacidade e permissões. A transação aplica uma única sequência autorizada e publica estado e mãos com a mesma revisão. O cliente espera revisões iguais antes de exibir o conjunto. Recibos identificam tentativas repetidas da mesma ação.

`firestore.rules` proíbe qualquer escrita direta dos clientes, inclusive alteração de vitória, host, mãos ou classificação. Ninguém pode listar salas privadas ou ler a mão de um adversário. Sair de uma partida concluída preserva os dados do resultado, mas revoga a leitura e remove a mão privada.

## Fluxos

| Área | Implementação |
| --- | --- |
| Criar sala | Nome do jogador e da sala, capacidade 2/3/4, pública ou privada. Código aleatório de seis caracteres. |
| Entrar por código | Autenticação anônima, validação do código e admissão transacional. Nomes repetidos são permitidos. |
| Salas públicas | Listener Firestore, mais recentes primeiro; apenas salas em espera com vagas. Contagem atualizada na mesma transação de entrada/saída. |
| Lobby | Nome, participantes, vagas, presença e botão para copiar código. Nenhum canvas 3D antes do início. |
| Host | Apenas o host inicia; mínimo de dois participantes. Saída transfere a função, preservando o host quando quem sai é um convidado. Sem humanos disponíveis, a sala fecha. |
| Início | `waiting → starting → playing`; `matchId` único e barreira de prontidão. Usa preload e loading existentes. |
| Bots | Bot manual no lobby já existia. Não há preenchimento automático de vagas; abandono mantém a substituição anterior por bot. |

Salas privadas usam convite por código, **sem senha**. Uma senha real exigiria endpoint para verificação no backend, hash apropriado com salt, limitação de tentativas e integração da autorização à transação de entrada. Não existe campo de senha persistido nem promessa de proteção por senha.

## Partida 3D e sincronização

- IDs e ordem de turno são os mesmos para todos. A apresentação coloca o jogador local em `bottom`. Com quatro jogadores, converte a ordem circular autorizada nos slots `bottom/top/left/right` da cena existente, preservando o adversário à frente e os vizinhos de cada perspectiva. Essa conversão tem testes próprios para 2/3/4 participantes.
- A mão local vem do documento privado. Adversários e baralhos são representados apenas por contagens e cartas fictícias de verso; valores reais não são enviados.
- Escolha dos dados é uma intenção. A autoridade sorteia uma vez e publica `rollId`, resultados e horário. `OnlineDice` usa a geometria existente para representar esses resultados; não decide o valor nem envia posições por frame. A física offline continua separada.
- Compras, descartes, estatísticas e efeitos públicos alimentam as animações existentes. O evento `lastEffect` informa carta, autor e alvo. O efeito recebido em segredo é excluído do log público.
- Turno, colocações e resultado final vêm da mesma sala. Controles executam ações apenas para o jogador ativo e conectado; o servidor também valida cada ação.
- O timer usa `turnStartedAt` e duração compartilhada de 60 segundos. O heartbeat estima a diferença entre os relógios; a autoridade decide o vencimento com tolerância de 1,5 segundo.

## Presença, reconexão e limpeza

Heartbeats a cada cinco segundos renovam a presença e permitem avançar operações automáticas. Listas e partidas usam listeners, não consultas periódicas para buscar o estado. Aos 30 segundos sem renovação o participante aparece reconectando; aos 90 segundos é aplicada a política de abandono. Uma saída explícita aplica essa política imediatamente.

No lobby, abandono remove o participante e libera a vaga. Durante a partida, preserva-se a substituição já existente por bot. O código local e a autenticação persistente permitem recuperar sala, partida, mão e assento após refresh dentro do período de reconexão.

`onlineMaintenance`, executado a cada minuto, trata salas sem clientes ativos, transfere host e remove documentos de salas encerradas/concluídas após 24 horas sem atualização. A detecção por lease não é instantânea: sem nenhum cliente ativo, o agendamento acrescenta até aproximadamente um minuto ao prazo. Firestore não fornece o `onDisconnect` do Realtime Database.

## Execução local

```powershell
npm.cmd install
npm.cmd install --prefix functions
npm.cmd run test:online
npm.cmd run emulators:online
```

Os emuladores precisam de Java disponível no PATH. Em outro terminal:

```powershell
$env:VITE_FIREBASE_EMULATORS='true'
npm.cmd run dev -- --host 127.0.0.1 --port 5176
```

O modo emulado só é habilitado em desenvolvimento e usa `demo-carteado`. Auth: 9099; Firestore: 8080; Functions: 5001. O backend declara Node 22; a máquina desta validação usa Node 24.

## Validação desta retomada

- Build do aplicativo: aprovado; Three.js/Rapier permanecem em chunks separados.
- Autoridade: 10 testes aprovados, incluindo conclusão de partidas 2/3/4, privacidade, ações inválidas, dados, timeout, host, abandono e preservação do resultado após saída.
- Assentos online: quatro testes aprovados; controles online: dois testes de regressão aprovados (passar turno e bloqueio durante reconexão); assinatura da sala: um teste de cache e consistência de revisões aprovado. São 17 testes automatizados do online.
- Lint dos arquivos do online: aprovado.
- Lint geral: dois erros e um aviso preexistentes em `GameTable.tsx` e `TableCenter.tsx`, componentes da apresentação 2D. Não alterados por estarem fora deste escopo.
- Integração Firebase e navegadores: execução em andamento; resultados finais serão registrados aqui.

## Arquivos da implementação

Backend: `functions/src/{index,authority,engine,intents}.js`, `functions/build.mjs`, `functions/package.json`, lockfile, `functions/test/authority.test.mjs`, `firebase.json`, `firestore.rules`.

Cliente: `src/firebase.js`, `src/firebase.d.ts`, `src/services/{roomService,onlineGameService}.{js,d.ts}`, `src/services/{onlineTransport,onlineSeats}.ts`, `src/hooks/{useOnlineGame,useOnlineConnection}.ts`, `src/components/menu/{MainMenu,OnlineViews}.tsx`, `src/components/menu/online.css`, `src/App.tsx`. Testes dos assentos: `functions/test/onlineSeats.test.mjs`.

Integração com a apresentação existente: `src/components/table/{GamePresentation,GameTable}.tsx`, `src/three/{GameTable3D,GameScene}.tsx`, `src/three/hooks/{useOnlineDice,useTurnClock,usePhysicalDice}.ts`, `src/three/dice/OnlineDice.tsx`. Nesta retomada, as correções de comportamento estão concentradas na autoridade, regras de acesso, saída da sala e hook dos dados online; não foram refeitas as implementações visuais.

O teste de integração Firebase está em `functions/test/integration.mjs` (`npm.cmd run test:online:integration`, com emuladores ativos). A verificação visual está em `artifacts/online-browser-check.mjs` e utiliza Playwright/Chrome local. Scripts de desenvolvimento/teste foram acrescentados a `package.json`.

## Correções desta continuação

- `src/hooks/useOnlineGame.ts`: o botão principal agora envia `passTurn` também na fase `chooseDice`; antes, aparecia habilitado sem executar a ação. A apresentação pública dos efeitos usa as mensagens existentes para identificar autor, efeito e alvo do bloqueio.
- As animações online de compra/descarte incluem `actorId`. A tipagem em `src/components/table/GameTable.tsx` e o consumidor em `src/three/players/CharacterCardMotion.tsx` usam esse ID quando presente, preservando o caminho existente do offline e evitando atribuir uma animação ao próximo jogador após a troca de turno.
- `src/three/hooks/useGame3DState.ts`: durante reconexão, a apresentação online desabilita os controles de cartas e dados. A condição adicional aplica-se somente ao modo online.
- `src/services/roomService.js` e `src/App.tsx`: um cache local inicialmente vazio não é tratado como sala inexistente; ao receber uma sala válida, o aviso antigo correspondente é removido.
- `functions/test/onlineControls.test.mjs`: regressões dos controles, executando o hook real com transporte isolado.
- `functions/test/roomSubscription.test.mjs`: cache vazio, ausência confirmada pelo servidor, mãos privadas e consistência entre revisões pública e privada.
- `functions/test/integration.mjs`: presença renovada durante partidas longas; aguarda o backend estar pronto antes de autenticar os clientes e usa a versão do Firebase SDK do aplicativo, em vez da dependência indireta da biblioteca de testes de regras.
- `functions/test/emulatorReady.mjs`: verifica a resposta real do callable local, evitando iniciar testes antes de a função carregar.
- `artifacts/online-browser-check.mjs`: estendido para concluir as partidas por ações normais e verificar a tela final em todos os contextos.

A instalação local de `functions/node_modules` estava sem os atalhos de execução do SDK. Foi reparada com `npm.cmd rebuild --prefix functions firebase-functions`. Se o emulador informar que não encontrou o Firebase Functions SDK, reinstale as dependências ou execute esse reparo. Em máquinas com inicialização lenta, `FUNCTIONS_DISCOVERY_TIMEOUT=180` amplia somente o prazo de descoberta do SDK; não altera o tempo de turno ou as regras do jogo.

## Publicação

Esta implementação exige publicar **Functions e regras junto com o cliente**. Apenas copiar `dist` não ativa o backend. A publicação no projeto real não foi executada nesta retomada. É necessário acesso ao projeto, Authentication anônimo habilitado e infraestrutura/faturamento compatível com Cloud Functions e Cloud Scheduler. Salas antigas não são migradas automaticamente: o protocolo v2 exige novas salas.

Com as credenciais e infraestrutura do projeto preparadas, o comando de implantação é:

```powershell
node functions/node_modules/firebase-tools/lib/bin/firebase.js deploy --project carteado-da-probabilidade --only functions:online,firestore:rules
```

Publicar também o build web pelo mecanismo que o site já utiliza.
