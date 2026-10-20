# Acabamento arquitetônico da biblioteca

## Chão e material

O plano liso foi substituído por um piso de madeira contínuo na mesma altura original (`y = -2.25`). O piso cobre toda a sala entre as paredes e se estende para trás da câmera. Não há novas superfícies de colisão.

Uma textura procedural de 512 × 1024 pixels gera oito tábuas por módulo, com juntas de topo desencontradas, pequenas diferenças de cor e veios discretos. As tábuas têm aproximadamente 0,4 × 4 unidades da cena e seguem o eixo Z, da câmera para o fundo. A textura se repete; não há um mesh por tábua, downloads ou assets externos.

A madeira usa marrom escuro pouco saturado, aproximadamente `#524438` antes da iluminação. No modo Padrão, o material tem roughness 0,88, metalness zero e relevo sutil (bump 0,018). No modo Leve, usa Lambert, sem bump e sem receber sombras. A textura é compartilhada entre as duas variantes, gerada uma vez por montagem e liberada ao desmontar.

## Paredes, moldura e rodapé

Foram construídas parede traseira e duas laterais, fechando a composição existente. As faces internas ficam em `x = ±9.5` e `z = -9.67`. As paredes continuam para trás da câmera; sua altura também cobre o enquadramento mobile, sem precisar de teto ou de alterações na câmera.

- Parte superior: cinza quente envelhecido `#655e50`, roughness 0,98.
- Parte inferior: verde profundo `#283b35`, roughness 0,94.
- Moldura e rodapé: madeira escura `#3d2d23`, roughness 0,82.
- Divisão horizontal: 1,12 unidades acima do piso, com faixa de 0,11 e pequeno perfil superior.
- Rodapé: 0,18 unidades de altura, com acabamento superior discreto.

Os perfis têm até 0,055 de saliência. As laterais encontram a face traseira de cada faixa, evitando sobreposição de faces coplanares nos cantos. O piso alcança o interior da espessura das paredes para não deixar frestas no encontro inferior.

## Integração e iluminação

As estantes, livros, logo, luminárias, planta e globo mantêm suas posições, modelos e materiais. As novas paredes foram dimensionadas a partir das costas das estantes, preservando uma pequena folga construtiva e mantendo os perfis atrás dos móveis. A altura original do chão foi preservada, assim como o apoio das estantes.

Nenhum ajuste de iluminação foi necessário. O piso recebe as sombras existentes no modo Padrão; no Leve, respeita a desativação atual. Não foram adicionadas luzes ou mapas de sombra.

## Performance

A arquitetura usa quatro meshes: piso, paredes superiores, paredes inferiores e conjunto de molduras/rodapés. Os volumes de cada material são unidos em uma geometria estática. São 218 triângulos no total, contra 14 dos dois planos/volumes simplificados anteriores: aumento de 204 triângulos e dois meshes no passe principal.

A única textura nova ocupa aproximadamente 2,7 MiB na GPU incluindo mipmaps RGBA8. Não há trabalho de animação por frame nem novas dependências. O modo Leve mantém a simplificação de estantes já existente e usa materiais Lambert para a arquitetura. As medições do renderizador estão em [library-results.json](artifacts/library-results.json); não equivalem a um benchmark de FPS em hardware físico.

## Segunda passagem visual

A primeira versão do piso foi escurecida e teve o tom alaranjado reduzido após a leitura das capturas. As juntas dos perfis nos cantos também foram ajustadas para evitar superfícies sobrepostas.

As capturas de 2, 3 e 4 jogadores foram revisadas com a câmera real. O chão aparece ao redor da mesa, as estantes pertencem à sala e os personagens continuam legíveis. Os trechos visíveis da moldura não atravessam os rostos. A mesa roxa continua sendo o elemento central. O enquadramento mobile foi conferido adicionalmente.

## Arquivos

Criados:

- `src/three/environment/LibraryFloor.tsx`
- `src/three/environment/LibraryWalls.tsx`
- `src/three/environment/libraryRoom.ts`
- `artifacts/library-check.mjs`
- `artifacts/library-protected-before.json` e `artifacts/library-results.json`
- Capturas `artifacts/library-*.png`
- Este documento.

Alterado entre os arquivos de código existentes: apenas `src/three/environment/GameLibrary.tsx`, substituindo o chão liso e o fundo anterior pelos componentes arquitetônicos. A saída `dist/` foi atualizada pelo build.

## Testes

- `node artifacts/library-check.mjs`: cena real com 2, 3 e 4 jogadores; Padrão → Leve → Padrão; materiais, sombras, altura do piso, resolução da textura, geometria e posição da câmera; ausência de erros JavaScript.
- Comparação SHA-256 de todos os arquivos preexistentes em `src/`: somente `GameLibrary.tsx` foi alterado. HUD, menu, resultados, câmera, personagens, mãos, mesa, decks, descarte, iluminação, física e lógica de jogo permaneceram iguais.
- ESLint dos quatro arquivos de implementação.
- `npm run build`: TypeScript e build de produção; permanece o aviso de bundles maiores que 500 kB.

Capturas em 1440 × 900:

- [2 jogadores — Padrão](artifacts/library-2-standard.png)
- [3 jogadores — Padrão](artifacts/library-3-standard.png)
- [4 jogadores — Padrão](artifacts/library-4-standard.png)
- [4 jogadores — Leve](artifacts/library-4-low.png)
- [Mobile — 390 × 844](artifacts/library-mobile.png)

## Pendências

Nenhuma pendência funcional identificada nesta etapa. A validação mobile foi feita em navegador emulado. Não foi realizado benchmark em aparelhos físicos nem nova homologação multiplayer, cuja implementação foi preservada.
