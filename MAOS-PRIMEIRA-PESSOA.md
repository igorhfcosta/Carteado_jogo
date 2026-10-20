# Mãos em primeira pessoa — entrega

## Implementado

O socket vazio de mãos foi substituído na cena por duas mãos estilizadas, pulsos e antebraços. A esquerda permanece junto ao leque; a direita prepara, segura e lança somente os dois dados solicitados. A sequência visual precede a criação dos rigid bodies. Após a soltura, somente Rapier movimenta os dados.

Não foram alterados GameState, regras, DiceRollDriver, validação de resultados, leitura das faces, lógica dos bots, turnos, decks, descarte ou dimensões/colliders da DiceZone. Não há segundo sorteio nem nova dependência.

## Modelo e animação

Não havia GLB/GLTF de mãos no projeto. A solução usa uma palma, quatro dedos com duas articulações simplificadas, polegar oposto e segmentos leves de antebraço. Materiais são compartilhados com a paleta dos personagens. As mangas continuam para fora da imagem, sem modelar ombros.

Estados em `handAnimationState.ts`:

| Estado | Intervalo aproximado |
| --- | --- |
| rest | Antes e depois da sequência |
| open | 0–240 ms |
| grabDice | 240–400 ms |
| holdingDice | 400–580 ms |
| throwPreparation | 580–790 ms |
| throwRelease | 790–1080 ms |
| followThrough | 1080–1280 ms |
| returnToRest | 1280–1700 ms |

Os valores são tempo de animação. Em dispositivos muito lentos, a duração de parede pode aumentar; o watchdog cancela a solicitação se a apresentação não avançar. As poses interpolam posição, orientação do pulso e fechamento dos dedos. A mão esquerda permanece estável e o leque HTML continua visível e funcional.

## DiceGripAnchor e soltura

Os dados aparecem durante a aproximação, associados a `DiceGripAnchor`. São as mesmas geometrias, atlas e escala dos dados físicos, mas sem rigid bodies ou colliders durante a preparação. Só o par selecionado é montado.

`diceRelease.ts` centraliza:

- Anchor da palma: **(-2,275; 1,22; 1,15)**, calculado a partir da DiceZone existente.
- Offsets: X = ±0,40 e Z = ±0,10; altura local 0,32 para D4 e 0,34 para os demais. A distância entre centros supera o diâmetro máximo das malhas.
- Orientação inicial compartilhada entre malha na mão e corpo recém-criado.
- Direção inicial proporcional a (0; 0,22; -1), com velocidade base 0,95 unidades da cena por segundo, somada ao impulso/torque já existentes.

Ao cruzar 1080 ms, a mão passa pelo keyframe exato de soltura, as malhas seguradas são ocultadas e `release(id, transforms)` autoriza a montagem de `DicePhysics`. Os transforms usados pela mão e pelos corpos são idênticos nesse ponto. Não há alteração da rotação física após a soltura para escolher ou corrigir faces.

## Driver, Rapier e bots

Fluxo do humano:

```text
driver existente solicita par
→ preparingRoll
→ malhas no DiceGripAnchor
→ release(id, transforms)
→ spawning / rigid bodies dinâmicos
→ impulso e torque existentes
→ rolling / settling
→ leitura física existente
→ mesma Promise resolvida
→ motor recebe valores medidos
→ resolved / removing / hidden
```

O hook de apresentação `usePhysicalDice` recebeu a preparação visual, identificação da solicitação/jogador/turno e callbacks protegidos por ID. O contrato registrado em `setDiceRollDriver` permanece igual. Resultado e tempo de exibição continuam no fluxo existente.

`DicePhysics` aceita um transform inicial opcional. Somente o primeiro lançamento do humano usa esse transform; bots e as tentativas físicas de recuperação existentes conservam seus pontos de lançamento. Colisões, estabilização e `readDieResult` foram preservados.

Bots continuam solicitando o mesmo driver e entram diretamente na física, com reação dos avatares. As mãos locais ficam em repouso durante a jogada do bot.

## Interrupções

- Clique duplo: proteção do motor preservada e guarda adicional na fronteira visual.
- Reset, mudança de jogador/turno/fase ou desmontagem: a Promise pendente é rejeitada e os dados temporários são removidos.
- IDs impedem que soltura, conclusão ou erro de uma solicitação antiga afetem uma nova.
- Watchdog de 22 segundos fora do Canvas cobre preparação parada, suspensão ou interrupção do render. É limpo ao encerrar a solicitação.
- O timeout físico de 18 segundos já existente permanece ativo depois da montagem da física.
- A recuperação de perda de contexto WebGL já existente desmonta a apresentação; a limpeza do hook rejeita a solicitação pendente.

## Câmera, profundidade e responsividade

Foi reutilizado o microfoco da câmera na DiceZone, sem mudar posição/FOV, criar cutscene ou adicionar screen shake. O repouso é calculado a partir da câmera e ajustado em retrato. A esquerda fica menor em retrato; a escala dos dados permanece igual à dos colliders.

As mãos usam luzes, profundidade e sombras normais da biblioteca. As cartas HTML continuam em primeiro plano, cobrindo a parte inferior dos braços de forma consistente. No modo leve, mãos e antebraços não projetam sombras. O modelo não tenta pegar cartas individualmente nesta etapa.

## Performance, áudio e debug

Geometrias simples compartilhadas, materiais reutilizados, sem texturas de pele, física de dedos, cloth, IK complexo ou skeleton pesado. A animação altera transforms por frame sem provocar renders React contínuos. As malhas temporárias dos dados liberam geometria/textura ao desmontar.

Estão preparados os eventos opcionais `dice_pickup`, `dice_release`, `dice_hit_table` e `dice_settle`, publicados em `carteado:dice-cue` com o ID da solicitação. Não há áudio final nem arquivos buscados na internet.

`FirstPersonRig` aceita `debug`, desativado por padrão, para exibir o anchor de soltura.

## Arquivos

Criados:

- `src/three/firstPerson/FirstPersonRig.tsx`
- `src/three/firstPerson/HandModel.tsx`
- `src/three/firstPerson/Forearm.tsx`
- `src/three/firstPerson/DiceGripAnchor.tsx`
- `src/three/firstPerson/diceRelease.ts`
- `src/three/firstPerson/handAnimationState.ts`
- `src/three/firstPerson/diceAudio.ts`
- `src/three/firstPerson/handAnimationState.test.mjs`
- `src/three/firstPerson/handPhysics.test.mjs`
- Harness e auditorias `artifacts/hands-harness.*`, `hands-sequence-check.mjs`, `hands-gameplay-check.mjs`.

Alterados:

- `src/three/hooks/usePhysicalDice.ts`: preparação, handoff e cancelamento.
- `src/three/GameTable3D.tsx`: contexto do jogador e callbacks visuais.
- `src/three/GameScene.tsx`: rig e montagem física apenas após release.
- `src/three/dice/DicePhysics.tsx`: transform inicial opcional e evento de primeiro impacto.
- `src/three/players/characterAnimations.ts`: observadores acompanham também a preparação.

## Testes e evidências

- Seis pares testados: **D4+D6, D4+D8, D4+D10, D6+D8, D6+D10, D8+D10**.
- 72 lançamentos físicos com o novo ponto de soltura e 72 com o fluxo existente, verificando centros/vértices dentro da DiceZone, colisão com a mesa e leitura válida dentro do limite de tentativas.
- Testes de continuidade das poses, retorno ao repouso, igualdade dos transforms de pegada/soltura e separação dos dados.
- Regressões dos dados e personagens aprovadas.
- Auditoria no navegador dos seis pares: apenas o par correto na mão, zero rigid bodies antes da soltura, duas instâncias físicas depois dela, nenhuma malha ainda segurada, resultado/soma/registro únicos e desaparecimento após resolução.
- Cancelamento durante preparação por reset, desmontagem e troca de turno aprovado.
- Bot lança sem ativar mãos locais; humano volta a lançar depois do turno do bot.
- Partidas com 2, 3 e 4 jogadores, compra/descarte, HUD e telas 1440×900, 1024×768, 768×1024 e 390×844 verificadas, sem transbordamento horizontal nem novos erros de console.
- Os seis cenários existentes do driver também passaram, incluindo resultados inválidos, cancelamento e clique duplicado.
- Build e lint dos arquivos desta etapa aprovados. O build mantém o aviso de chunks grandes da camada Three.js/Rapier. O lint global da etapa anterior já tinha apontamentos em arquivos antigos não alterados aqui.

Relatórios: `artifacts/hands-results.json`, `artifacts/hands-sequence-results.json` e `artifacts/engine-results.json`.

Imagens: `hands-rest.png`, `hands-grip-*.png`, `hands-release-*.png`, `hands-rolling.png`, `hands-settled-*.png` e capturas de layouts `hands-*-desktop.png`, `hands-768.png`, `hands-390.png`.

Comandos locais:

```text
npm.cmd run build
node --test src/three/dice/*.test.mjs src/three/firstPerson/*.test.mjs src/three/players/characterAnimations.test.mjs
npm.cmd run dev -- --host 127.0.0.1 --port 5175
node artifacts/hands-gameplay-check.mjs
node artifacts/hands-sequence-check.mjs
```

## Pendências e próxima etapa

O modelo é estilizado e simplificado; não há contato físico dos dedos, IK ou manipulação individual das cartas. As mangas usam segmentos visuais ajustáveis à câmera, não anatomia completa. A auditoria responsiva em Chrome não substitui uma medição de FPS em tablet físico. Áudio final e teste de perda real do dispositivo GPU ficam para refinamento posterior.

Próxima etapa recomendada: refinar a malha/pose da mão e a pegada das cartas, mantendo os anchors e o contrato de soltura implementados. Depois, conectar áudio aos eventos já disponíveis.
