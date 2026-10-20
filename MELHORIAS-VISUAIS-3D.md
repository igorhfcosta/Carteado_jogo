# Refinamento visual da cena 3D

## Alterações

- Removida a montagem de `FirstPersonRig` da cena. Não há mãos de primeira pessoa, dados presos a uma mão nem gesto de alcançar o centro da mesa.
- `DiceLaunch` libera os dados após uma preparação curta de 120 ms, usando as mesmas posições e orientações canônicas anteriores. Impulsos, gravidade, colisores, leitura dos resultados e animação online não foram alterados.
- Cartas usam aceleração e desaceleração suaves, arco mais baixo para o jogador local e inclinação discreta durante o percurso. O arco acompanha o progresso espacial para evitar uma oscilação vertical no final.
- A distribuição inicial usa 170 ms por movimento visual para acompanhar o intervalo existente de 180 ms entre cartas. Compras e descartes mantêm 600 ms. Os tempos e as ações do jogo não foram alterados.
- Cabeça, tronco e braços têm velocidades diferentes de aproximação da pose; a respiração do tronco também é suavizada. As reações continuam seguindo os eventos existentes.
- Menos luz ambiente uniforme, ajuste do bias das sombras e borda da mesa menos metálica. Mesma quantidade de luzes, mesma resolução das sombras e sem pós-processamento novo.
- A câmera calcula distância pela largura visível e pelo campo de visão, preservando margem lateral em retrato e eliminando o salto de distância no breakpoint de 1,45 de proporção.

## Arquivos de produção modificados

1. `src/three/GameScene.tsx`
2. `src/three/dice/DiceLaunch.tsx` (novo)
3. `src/three/cards/CardMotion.tsx`
4. `src/three/players/CharacterCardMotion.tsx`
5. `src/three/players/characterCardPath.ts`
6. `src/three/players/CharacterAnimator.ts`
7. `src/three/environment/Lighting.tsx`
8. `src/three/GameTable.tsx`
9. `src/three/GameCamera.tsx`

Também adicionados este relatório e `artifacts/visual-polish-check.mjs`, com capturas e resultados em `artifacts/visual-polish/`. O build atualiza os arquivos gerados em `dist/`; o teste online executa o build já existente das functions.

## Verificação

- `npm.cmd run build`: aprovado, com avisos de tamanho de chunks e tempo dos plugins.
- ESLint dos arquivos de cena alterados: aprovado.
- `node --test src/three/dice/*.test.mjs src/three/firstPerson/*.test.mjs src/three/players/*.test.mjs`: 19 aprovados, incluindo 144 lançamentos de pares com Rapier real. Os testes legados de mãos continuam verificando os parâmetros de liberação compartilhados; isso não significa que as mãos estejam montadas na cena.
- `node --test src/game/state/placements.test.mjs src/components/results/resultModel.test.mjs`: 16 aprovados.
- `npm.cmd run test:online`: 17 aprovados, incluindo autoridade da rolagem, projeção de informações privadas, reconexão e perspectivas dos assentos.
- Navegador: Edge headless com WebGL, em 1440×900, 390×844 e 844×390. Rolagens reais D6/D10, ausência de mãos na cena, resultados válidos e capturas antes, durante e após o lançamento. Script e relatório JSON reproduzíveis nos caminhos acima.
- Rodada final no navegador: distribuição inicial real nas três resoluções e quatro eventos controlados de compra/descarte; a base da cena permaneceu visível e não houve erros de JavaScript. A primeira tentativa de exercitar a distribuição usou um perfil de teste incompleto; o harness foi corrigido para fornecer o nome exigido e a rodada completa passou.

## Avaliação visual e limites

As capturas atuais foram comparadas à captura anterior `artifacts/continuous-1440-throwRelease.png`: retirar a mão grande e desconectada deixa a mesa e os dados mais legíveis. A solução é visualmente mais limpa, sem introduzir outro personagem, objeto ou efeito para lançar. A queda conserva a física anterior; não se propõe uma simulação nova.

As capturas permitem avaliar composição e ausência das mãos; não substituem uma avaliação contínua da animação em dispositivo físico. Não foi realizada partida multiplayer com clientes conectados a um servidor nesta etapa, nem medição de FPS em celular real. As alterações visuais não substituem personagens ou mudam regras, ações, protocolo online ou a correção anterior de estabilidade de renderização.
