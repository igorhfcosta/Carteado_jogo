# Posições laterais e reações dos bots

## Ajuste de posição

- Luna: cadeira, personagem e cartas passaram de `(-5.05, -0.08, -0.70)` para `(-5.62, -0.08, -1.60)` em coordenadas mundiais.
- Orion: ajuste simétrico, de `(5.05, -0.08, -0.70)` para `(5.62, -0.08, -1.60)`.
- Os conjuntos laterais giram aproximadamente 7,85° para continuar orientados ao centro. O ajuste fica em um grupo visual dentro de `PlayerSeat`; os nomes mantêm suas posições anteriores.
- Igor, jogador humano, câmera, mesa, sala e HUD foram preservados. O modelo, suas proporções e materiais não mudaram.

A primeira tentativa de recuo somente lateral aproximava os nomes dos painéis. A revisão distribuiu o recuo na profundidade e separou o deslocamento dos modelos dos nomes, preservando a composição.

## Estados e comportamento no turno

Estados disponíveis: `idle`, `attentive`, `thinking`, `drawingCard`, `playingCard`, `rollingDice`, `happy`, `disappointed`, `surprised`, `passingTurn`, `winning` e `finishedIdle`.

- Início de turno: `attentive` por 0,48 s, seguido de `thinking`.
- Thinking: alternância suave entre olhar as cartas e olhar a mesa.
- Idle: respiração, pequena variação de postura, cabeça e mãos/cartas. Cada identidade usa frequência, fase, intensidade e intervalo de piscada diferentes.
- Passagem de turno sem um gesto prioritário: relaxamento por 0,7 s e retorno ao idle.
- Olhar: cartas, mesa, dados, descarte, compra em movimento e jogador ativo. Rotações interpoladas e limitadas; cabeça entre ±0,26 rad na horizontal e -0,09/0,22 rad na vertical.

## Eventos utilizados

O adaptador visual lê o estado existente: jogador ativo, `cardsBought`, `cardsDiscarded`, `effectsUsed`, `skipTurns`, rolagem estabilizada, cartas jogáveis, `winnerId`, `status` e colocações confirmadas. Ele não despacha ações, não decide jogadas nem altera temporizadores do jogo.

- Compra: gesto de 0,85 s e olhar acompanhando a carta visível. O sistema de trajetórias continua independente.
- Jogada/descarte: gesto de 0,95 s e leve inclinação para a mesa. Mantém prioridade mesmo se o turno mudar.
- Dados: participantes observam a DiceZone durante a rolagem. O resultado só provoca reação depois de estabilizado; o bot ativo reage conforme tenha carta jogável. Dados iguais podem provocar surpresa discreta nos demais.
- Efeitos: quem usa reage positivamente; os observadores podem se surpreender. Aumento de `skipTurns` causa reação negativa no afetado. Não são inferidos efeitos específicos que o estado não informa.
- Gestos de cartas têm prioridade sobre reações, atenção e idle. A colocação tem prioridade máxima. As transições usam interpolação exponencial.

## Colocações e fim

O primeiro colocado comemora por 1,45 s. Segundo/terceiro colocados confirmados têm reação positiva de 0,95 s; a última colocação automática e participantes sem colocação ao encerrar recebem reação negativa breve.

Depois, o personagem permanece sentado em `finishedIdle`. Novos eventos de dados, efeitos ou indicação de jogador ativo não o devolvem à participação. Uma montagem já com colocação confirmada não repete comemorações antigas. Uma nova distribuição reinicializa o cursor visual.

As reações cabem na janela existente de 2,2 s anterior à tela final. O hook de espera, o modal final, as colocações e o multiplayer não foram modificados.

## Performance e modo Leve

Sem novas dependências, geometrias ou materiais. A cena de nove vistas mantém 681 chamadas de desenho e 157.413 triângulos. No modo Leve, atualização dos pivôs limitada a 30 Hz e microanimações reduzidas a 30%; reações principais e prioridades continuam presentes. Não foi realizado benchmark de FPS em uma variedade de dispositivos.

## Arquivos alterados

- `src/three/players/PlayerSeat.tsx`: recuo visual dos conjuntos laterais.
- `src/three/players/characterAnimations.ts`: snapshots, eventos, prioridades, estados e encerramento individual.
- `src/three/players/CharacterAnimator.ts`: variações, alvos e transições.
- `src/three/players/characterAnimations.test.mjs`: regressões de eventos e colocações.

Conferência SHA-256: 130 arquivos existentes sem alteração, incluindo os modelos dos personagens, posições-base, câmera, ambiente, mesa, HUD, regras, dados, tutorial, tela final e multiplayer.

## Evidências

Testes concluídos:

- Build de produção e ESLint dos três arquivos de implementação aprovados. O build conserva o aviso de tamanho dos chunks Three/Rapier.
- Nove testes unitários de eventos, prioridades, colocações, reconexão e reinício aprovados.
- As 13 poses verificadas contra a mesa; nove cenários de eventos reais e permanência em `finishedIdle` aprovados no navegador.
- Regressão de leques de 1, 2, 5 e 7 cartas em partidas de 2, 3 e 4 jogadores; seis trajetórias de compra/descarte preservadas.
- Nove poses também verificadas no harness de frente/perfil/costas e no modo Leve, sem erros no navegador.
- Fluxo existente de descarte humano, término autônomo dos bots, aviso transitório e espera da tela final aprovado.

Pendências funcionais desta etapa: nenhuma identificada. A validação de performance é local e não substitui medições em outros dispositivos.

- [Antes — captura ao final da etapa anterior](artifacts/redesign-reactions-before.png)
- [Depois — partida com humano e três bots](artifacts/redesign-reactions-after.png)
- [Observação dos dados](artifacts/reactions-rolling.png)
- [Reação a efeito](artifacts/reactions-effect.png)
- [Reação de primeiro lugar](artifacts/reactions-place.png)
- [Eventos e finishedIdle](artifacts/reactions-results.json)
- [Conferência de escopo](artifacts/reactions-scope-results.json)

As verificações visuais usam a câmera existente. O harness mede vértices dos torsos contra o volume elíptico do tampo e caixas mundiais das cartas contra rosto/torso; a inspeção das capturas complementa essas aproximações geométricas.

Scripts desta etapa em `artifacts/`: `reactions-check.mjs`, `reactions-review.tsx/.html`, `reactions-final-flow-check.mjs` e `reactions-scope-check.mjs`. Os scripts de navegador reutilizam Chrome e a instalação local de Playwright já utilizada nas etapas anteriores, com Vite na porta 5174.
