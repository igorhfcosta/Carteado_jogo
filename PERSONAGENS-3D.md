# Personagens 3D

Esta etapa amplia os modelos procedurais que já existiam em `src/three/players`. A lógica da partida, o DiceRollDriver e a física dos dados permanecem nos arquivos originais. Não foram adicionadas dependências.

## Referências e identidades

Cada prancha foi interpretada como **um personagem**, usando frente, perfil e costas para conferir a silhueta e a pose sentada para orientar pernas, braços e cartas.

| Imagem enviada | Identidade no jogo | Características preservadas |
| --- | --- | --- |
| Primeira, BOT 03 | bot-03 | Cabelo escuro penteado para o lado, barba, camiseta azul petróleo, losango ciano, relógio e tênis claros |
| Segunda, BOT 02 | bot-02 | Cachos vinho, óculos, argolas douradas, camiseta roxa com coração rosa |
| Terceira, BOT 01 | bot-01 | Afro escuro, barba, camiseta roxa com espadas, relógio e tênis claros |

Os modelos são aproximações cartoon leves construídas em geometria 3D, visíveis também de perfil e de costas. As imagens não foram aplicadas como planos ou usadas para criar personagens adicionais. O jogador local continua representado pela câmera em primeira pessoa; até três oponentes usam as três identidades.

## Implementação e eventos

`characterSnapshot` projeta o estado real em informações visuais. Um cursor por personagem detecta mudanças nos seus próprios contadores; isso mantém a autoria da compra/descarte mesmo quando o turno muda imediatamente depois da ação. Não depende do campo genérico `from: bot` da animação de cartas, que não identifica qual bot agiu.

| Evento | Reação |
| --- | --- |
| Fora do turno | idle: respiração, piscar e pequenos movimentos de cabeça |
| Turno ativo | thinking: olhar para o leque, inclinação e destaque da cadeira/etiqueta |
| Dados aparecendo, rolando ou estabilizando | rollingDice: todos acompanham a DiceZone |
| Resultado físico resolvido, com carta numérica compatível ou curinga | happy no jogador ativo |
| Resultado resolvido, sem carta compatível | disappointed no jogador ativo |
| Dados com valores iguais | surprised nos observadores |
| Aumento de cardsBought | drawingCard durante 0,95 s |
| Aumento de cardsDiscarded | playingCard durante 1,1 s |
| Aumento de skipTurns | disappointed durante 1,5 s |
| winnerId corresponde ao personagem | winning persistente, com precedência sobre gestos de cartas |
| Partida encerrada para os demais | disappointed |

As poses interpolam cabeça, tronco, braços e boca. Cartas e braços compartilham o mesmo pivô; os dorsos não expõem a mão do bot. Os alvos de olhar usam coordenadas locais calculadas a partir da mesa, DiceZone e descarte reais. A compra usa a posição do baralho numérico como alvo aproximado; distinguir visualmente a compra do baralho de efeitos pode ser um refinamento futuro.

## Arquivos

Criados na camada 3D:

- `src/three/players/characterAnimations.ts`: estados, poses e interpretação de eventos.
- `src/three/players/CharacterAnimator.ts`: animação e orientação dos pivôs.
- `src/three/players/characterMaterials.ts`: materiais compartilhados por cor.
- `src/three/players/characterAnimations.test.mjs`: testes da integração visual.

Alterados:

- `src/three/players/ReferenceAvatar.tsx`: integração do animador, cartas nos braços, boca animada, detalhes de calças e tênis.
- `src/three/players/CharacterHair.tsx`: nível reduzido de detalhes.
- `src/three/players/PlayerSeat.tsx`: destaque sutil e encaminhamento do estado visual.
- `src/three/GameScene.tsx`: projeção do estado real para cada personagem.

Revisão e documentação:

- `artifacts/characters-check.mjs`: verificação da partida e layouts.
- `artifacts/characters-review.html`, `characters-review.tsx`, `characters-review-check.mjs`: galeria isolada de vistas e poses, fora do build da aplicação.
- `PERSONAGENS-3D.md`: esta entrega.

## Performance e expansão

Geometria esférica compartilhada entre partes do corpo, paleta de materiais reutilizada e cabelo instanciado. Sem texturas novas, modelos externos ou esqueleto pesado. O modo leve reduz os agrupamentos do cabelo, remove cadarços e atualiza os pivôs no máximo a 30 Hz; a cena já desativa sombras nesse modo. O render continua usando o ciclo normal da cena.

O animador altera somente transformações Three.js, sem renderizações React por quadro. Os eventos e poses ficam separados do modelo, permitindo refinar a malha ou trocar por um rig posteriormente. Os arquivos de primeira pessoa e o contrato de lançamento dos dados não foram alterados. A próxima etapa pode conectar mãos em primeira pessoa ao mesmo ciclo visual, preservando a resolução física existente.

## Verificação

Comandos locais (Windows):

```text
npm.cmd run build
npm.cmd run lint
node --test src/three/dice/*.test.mjs src/three/players/characterAnimations.test.mjs
npm.cmd run dev -- --host 127.0.0.1 --port 5174
node artifacts/characters-check.mjs
node artifacts/characters-review-check.mjs
```

Os relatórios e screenshots desta etapa usam o prefixo `artifacts/characters-`. A galeria pode ser aberta em `/carteado-da-probabilidade/artifacts/characters-review.html` no servidor de desenvolvimento.

Resultados já verificados:

- Build de produção concluído; aviso de chunks acima de 500 kB na camada Three.js/Rapier.
- Lint dos arquivos desta etapa aprovado após correção da organização das referências do animador. O lint global encontra 2 erros anteriores (`set-state-in-effect` em `src/components/table/GameTable.tsx:231` e `src/components/table/TableCenter.tsx:48`) e 2 avisos de dependências de hooks em arquivos não alterados nesta etapa.
- 7 testes físicos existentes aprovados, incluindo 72 lançamentos em pares dentro da DiceZone.
- 4 testes novos de reações aprovados.
- 6 cenários existentes do driver aprovados: resultado medido, bloqueio de lançamento duplicado, reset, rejeição, cancelamento e uso pelo bot. O teste de compatibilidade do caminho clássico foi apenas executado; esse modo não foi reativado na interface.
- Partidas com 2, 3 e 4 jogadores aprovadas no Chrome automatizado. HUD, descarte, seleção de dados, lançamento do humano, lançamento do bot e progressão de turno exercitados, sem erros de console.
- Capturas em 1440×900, 1024×768, 768×1024 e 390×844, sem transbordamento horizontal. Rostos e leques visíveis nas capturas revisadas; pernas ficam naturalmente ocultas pela mesa na câmera da partida.
- Galeria com frente/perfil/costas e 9 estados aprovada, sem erros. Cartas presentes em todas as poses; screenshots de idle, playingCard, winning e modo leve.
- Galeria de 9 avatares e cadeiras: 202.080 triângulos no modo padrão e 168.246 no modo leve (aproximadamente 17% a menos). É uma comparação geométrica da galeria, não uma medição de FPS em tablet físico.

## Limites e próximo refinamento

A aparência é uma aproximação procedural das pranchas, não uma reprodução com acabamento de estúdio. Aberturas de braços são contidas para preservar a pega das cartas; não há IK de dedos ou contato físico das mãos com cartas. Recomenda-se refinar malhas/pega com um rig leve antes de gestos mais amplos. A próxima etapa funcional é implementar as mãos em primeira pessoa pegando e lançando os dados, usando o driver existente.
