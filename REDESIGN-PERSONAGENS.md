# Redesign dos adversários

Escopo: Igor Bot (centro), Luna Bot (esquerda) e Orion Bot (direita). A câmera, as cadeiras, a biblioteca, a mesa, o HUD, as mãos/cartas do jogador e os sistemas de jogo foram preservados. A integração em `GameScene` troca somente o componente visual que encaminha cartas aos adversários.

## Redesign geral e base compartilhada

Cabeça e torso usam superfícies contínuas com seções desenhadas, queixo definido, pescoço visível e proporções iguais. Olhos menores, sobrancelhas e boca discreta compartilham materiais. Pele e roupas são foscas; olhos têm um pouco mais de brilho. Normais das costuras são suavizadas.

- **Luna:** cabelo vinho em uma malha contínua com silhueta de corte bob, rosto limpo com óculos, roupa vinho, braços articulados e mãos menores.
- **Igor:** rosto sem barba, cabelo curto com volume integrado, roupa verde escuro. Recebe a mesma base de braços e mãos. Cartas deixam de viajar ao ponto fixo que cruzava sua cabeça.
- **Orion:** cabelo curto, roupa azul e barba em uma única superfície acompanhando a mandíbula. O bigode pertence à mesma malha, com abertura para a boca. Braços e mãos seguem a base comum.

## Rig e anchors

`Shoulder → UpperArm → Elbow → Forearm → HandAnchor → Hand`. Os ombros permanecem na posição de conexão ao torso; os gestos não transladam o braço inteiro. Manga afunilada, cotovelo discreto e antebraço com redução gradual de espessura. A mão combina palma, massa dos dedos e polegar.

`LeftHandAnchor`, `RightHandAnchor` e `CardFanAnchor` têm nomes estáveis. As mãos se aproximam quando restam poucas cartas; o leque mostra no máximo sete dorsos. Cartas e braços compartilham o movimento pequeno do conjunto, preservando o contato.

`PlayerAvatar` continua sendo a interface de integração. Uma futura implementação GLB pode substituir `ReferenceAvatar` mantendo os props, os anchors e a interface dos pivôs, sem mudar regras ou eventos do jogo.

## Correção da carta atravessando Igor

A implementação anterior direcionava qualquer compra de bot para `[0, 1.1, -3.2]`, com arco adicional de `0.7` e escala `0.78`. Esse destino não considerava assento nem altura das mãos.

`CharacterCardMotion` identifica o destinatário pelas alterações de mão/estatísticas, inclusive na distribuição inicial e quando a jogada muda o turno. Captura a posição mundial do leque para o evento. `CardMotion` conserva o percurso do humano; para bots usa arco baixo de `0.12` e transição para a escala `0.31` das cartas seguradas. Se não houver anchor válido, não exibe uma carta em um destino presumido.

## Processo visual e animações

1. Captura da versão anterior.
2. Reconstrução e idle estático, com trajetórias dos bots desativadas temporariamente.
3. Primeira captura da mesa e de frente/perfil/costas.
4. Segunda passagem: barba ajustada à superfície facial, conexão da manga/cotovelo suavizada, gola reposicionada e cabelo unificado.
5. Segunda captura estática; somente depois, reativação das animações.

`staticPose` permite repetir uma revisão sem respiração, piscadas ou reações. No jogo normal ficam ativos idle, thinking, drawingCard, playingCard, rollingDice, happy, surprised, disappointed e winning. Rotação horizontal da cabeça limitada a ±0.26 rad; inclinação vertical entre -0.09 e 0.22; antebraço entre ±0.008. Gestos de braço e abertura de ombro são discretos.

## Performance

Na mesma cena de inspeção, com nove vistas e cinco cartas por personagem:

| Medida | Antes | Depois |
|---|---:|---:|
| Triângulos renderizados | 202.080 | 157.413 |
| Chamadas de desenho | 780 | 681 |

Redução de aproximadamente 22% nos triângulos e 13% nas chamadas. Cada cabelo ocupa uma malha; a barba de Orion também. Isso mede custo geométrico na cena de revisão, não FPS em todos os dispositivos.

## Arquivos de implementação

Criados: `CharacterArm.tsx`, `CharacterBeard.tsx`, `CharacterCardMotion.tsx`, `characterGeometry.ts` e `characterCardPath.ts`, em `src/three/players/`.

Alterados: `ReferenceAvatar.tsx`, `CharacterHair.tsx`, `CharacterAnimator.ts`, `characterIdentity.ts`, `characterMaterials.ts`, `OpponentHand.tsx`, `src/three/cards/CardMotion.tsx` e `src/three/GameScene.tsx`.

## Evidências e testes

Validação concluída: `npm.cmd run build` aprovado; quatro testes de eventos de animação aprovados; nove poses e modo leve aprovados no navegador; 108 combinações de pose/leque/assento e seis trajetórias de compra/descarte aprovadas, sem interseção detectada com rosto/torso. Conferência SHA-256: 121 arquivos existentes preservados. O build mantém o aviso de tamanho dos chunks Three/Rapier.

A execução adicional de ESLint não concluiu após vários minutos sem saída e foi interrompida; não é contabilizada como aprovada. A checagem TypeScript do build terminou normalmente.

As capturas da partida usam o jogo real: cartas sorteadas e tempo restante podem diferir entre execuções. Os arquivos desses sistemas não foram alterados.

- [Antes — mesa](artifacts/redesign-before.png)
- [Depois — mesa](artifacts/redesign-after.png)
- [Primeira passagem estática](artifacts/redesign-static-pass1.png)
- [Segunda passagem estática](artifacts/redesign-static-pass2.png)
- [Segunda passagem — frente, perfil e costas](artifacts/redesign-static-pass2-views.png)
- [Depois — frente, perfil e costas](artifacts/redesign-after-views.png)
- [Revisão das nove animações e modo leve](artifacts/characters-review-results.json)
- [Combinações de pose/leque/assento e trajetórias](artifacts/redesign-motion-results.json)
- [Conferência de escopo por SHA-256](artifacts/redesign-scope-results.json)

O harness de clipping verifica caixas mundiais de rosto/torso contra os leques durante poses e transições, proximidade das mãos e compras/descartes dos três bots após troca de turno. A inspeção visual complementa essas verificações; elas não são uma prova de colisão exata entre todos os triângulos em qualquer estado possível.

Scripts de reprodução: `redesign-capture.mjs`, `redesign-motion-check.mjs`, `redesign-scope-check.mjs` e `characters-review-check.mjs` em `artifacts/`. Os scripts de navegador usam a instalação de Playwright já disponível na pasta temporária desta máquina, Chrome local e Vite na porta 5174.

Backups anteriores à alteração: `.local-backup/character-redesign/`. `redesign-baseline.mjs` restaura temporariamente esses arquivos apenas para capturar a versão anterior e devolve os arquivos atuais em `finally`; executar isoladamente, sem outros testes ou edições em andamento.
