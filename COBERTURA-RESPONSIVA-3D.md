# Cobertura responsiva da biblioteca

## Causa confirmada

Nesta versão, os vazios reproduzidos eram **áreas fora do Canvas**, não o fim da geometria da biblioteca. Antes de alterar o código, foram verificadas as 15 resoluções solicitadas nos modos Padrão e Leve. Uma malha de 3.321 raios por configuração, incluindo as bordas e os cantos do frustum, encontrou piso ou paredes em todas as amostras dentro do Canvas, respeitando os planos de corte da câmera.

O CSS reservava faixas sem renderização 3D:

- Até 900 px de largura: `inset: 20px 0 65px`.
- Até 600 px: `inset: 82px -8px 140px`, sobrepondo outra regra mobile anterior.
- O Canvas absoluto também herdava a altura mínima do contêiner do HUD, de 500/640/690 px. Em telas baixas, a câmera enquadrava uma superfície mais alta que a viewport, deixando parte da mesa abaixo da área visível.

Exemplos medidos antes da correção:

| Viewport | Retângulo anterior do Canvas | Consequência |
| --- | --- | --- |
| 844 × 390 | x=0, y=20, 844 × 555 | Faixa superior vazia; enquadramento ultrapassava a viewport |
| 800 × 360 | x=0, y=20, 800 × 555 | Mesmo problema |
| 390 × 844 | x=-8, y=82, 406 × 622 | Faixas de 82 px acima e 140 px abaixo |
| 412 × 915 | x=-8, y=82, 428 × 693 | Faixas de 82 px acima e 140 px abaixo |
| 915 × 412 | x=0, y=0, 915 × 500 | Sem faixa vazia, mas enquadramento maior que a viewport |

O problema anterior de Suspense/piscadas não foi reaberto nem sua implementação alterada.

## Correção

Apenas a camada `.game3d-canvas` passou a usar `position: fixed; inset: 0`. Foram removidos os três overrides de inset mobile. O Canvas agora acompanha a viewport inteira, inclusive ao rolar um contêiner de interface mais alto que a tela.

Os elementos do HUD conservam seus contêineres, posições, tamanhos e regras responsivas. O Canvas continua no z-index 0, dentro do contexto de empilhamento da partida. O enquadramento existente da câmera recebe o tamanho real da viewport via ResizeObserver/R3F, sem alteração da lógica da câmera, de sua animação ou de sua identidade.

Em desktop, onde o Canvas já ocupava a viewport inteira, dimensões e câmera permaneceram iguais às da referência. Em landscape baixo, a mesa passa a ser enquadrada na altura efetivamente disponível.

## Chão, paredes, teto e limites do ambiente

**Chão:** mantido. O plano já mede 19,56 × 38,23 unidades, em y=-2,25, cobrindo a largura da sala e prolongando-se atrás da câmera. A geometria, o mapeamento UV, a repetição da textura e sua resolução 512 × 1024 permanecem iguais. O tamanho das tábuas não foi alterado.

**Paredes:** mantidas. A parede traseira e as duas laterais cobrem as novas áreas efetivamente renderizadas, inclusive nos cantos amostrados. Não houve necessidade de ampliar paredes, mudar estantes/livros ou alterar iluminação.

**Teto:** não acrescentado. Nenhum raio amostrado nas proporções testadas escapou acima das paredes. Acrescentá-lo não corrigiria as faixas que estavam fora do Canvas.

**Environment bounds existentes**, centralizados em `src/three/environment/libraryRoom.ts` e preservados:

| Limite | Valor |
| --- | ---: |
| Piso | y = -2,25 |
| Laterais internas | x = ±9,5 |
| Parede traseira | z = -9,67 |
| Extensão frontal das laterais/piso | z = 28 |
| Altura das paredes | 18 |
| Topo das paredes | y = 15,75 |
| Espessura das paredes | 0,28 |
| Altura da faixa inferior | 1,12 |

Esses limites cobriram também os testes adicionais de 320 × 1000 e 3200 × 900. Não se afirma cobertura de proporções arbitrariamente extremas ou de câmeras futuras fora desses limites.

## Performance

Nenhum mesh, livro, material, textura, luz ou mapa de sombra foi acrescentado. Frustum culling e políticas de sombra permanecem iguais. Geometrias e texturas tiveram delta zero em todas as 30 comparações antes/depois.

- Desktop, ultrawide, tablet e landscape: 363 draw calls no Padrão e 321 no Leve, iguais antes/depois na cena de teste com quatro jogadores.
- Portrait Padrão: 390 × 844 passou de 361 para 345; 412 × 915, de 359 para 340. A diferença é compatível com os objetos que saem do frustum após corrigir o aspect ratio do Canvas.
- Portrait Leve: 321 chamadas em 390 × 844 e 316 em 412 × 915.

Cobrir a área antes vazia exige mais pixels em portrait: aproximadamente +30% em 390 × 844 e +27% em 412 × 915, para o mesmo DPR. Em landscape baixo, a superfície renderizada diminui. Não houve aumento de resolução de textura nem de DPR. Contagens de recursos/draw calls não substituem um benchmark de FPS em celular físico.

## Testes

Todas as resoluções abaixo foram testadas nos dois modos gráficos, com os componentes reais da apresentação, em Chrome automatizado:

- Desktop: 1920 × 1080, 1600 × 900, 1366 × 768, 1920 × 1200, 2560 × 1440.
- Ultrawide: 2560 × 1080.
- Tablet: 1024 × 768, 1180 × 820, 1280 × 800.
- Mobile landscape: 844 × 390, 915 × 412, 932 × 430, 800 × 360.
- Mobile portrait: 390 × 844, 412 × 915.

Resultado: 30 configurações, **99.630 raios testados após a correção, zero amostras sem geometria e Canvas cobrindo a viewport em todas**. Nenhum erro JavaScript, perda de contexto ou ocultação da cena base registrado. Mesa/biblioteca conservaram os mesmos UUIDs e o elemento Canvas permaneceu conectado durante a sequência inteira.

O teste complementar passou com 27 resizes, passando por desktop, janela estreita, ultrawide, portrait e landscape, também em 320 × 1000 e 3200 × 900; alternou qualidade; verificou rolagem da página e DPR 2, limitado a 1,5 pelo modo Padrão. As posições dos painéis, mão, HUD de turno e menu flutuante foram idênticas antes/depois em desktop, portrait e landscape, comparadas no mesmo DOM aplicando temporariamente apenas as antigas regras do Canvas. Não houve unmount, perda de contexto ou ocultação da base. Nenhum sistema de jogo foi modificado pelo teste.

Build `npm.cmd run build` aprovado. Permanecem os avisos de tamanho de chunks e tempo dos plugins do Vite. A alteração de produção é exclusivamente CSS; não foram alteradas regras ou adicionados testes de gameplay.

## Screenshots

As capturas `scene.png` mostram diretamente o framebuffer 3D, sem a interface escondendo possíveis lacunas. As capturas `ui.png` mostram a composição completa, com o HUD existente.

| Categoria | Antes, cena | Depois, cena | Depois, com interface |
| --- | --- | --- | --- |
| Desktop 16:9 | [1920 × 1080](artifacts/coverage-before/1920x1080-standard-scene.png) | [1920 × 1080](artifacts/coverage-after/1920x1080-standard-scene.png) | [Interface](artifacts/coverage-after/1920x1080-standard-ui.png) |
| Ultrawide | [2560 × 1080](artifacts/coverage-before/2560x1080-standard-scene.png) | [2560 × 1080](artifacts/coverage-after/2560x1080-standard-scene.png) | [Interface](artifacts/coverage-after/2560x1080-standard-ui.png) |
| Tablet | [1024 × 768](artifacts/coverage-before/1024x768-standard-scene.png) | [1024 × 768](artifacts/coverage-after/1024x768-standard-scene.png) | [Interface](artifacts/coverage-after/1024x768-standard-ui.png) |
| Mobile landscape | [844 × 390](artifacts/coverage-before/844x390-standard-scene.png) | [844 × 390](artifacts/coverage-after/844x390-standard-scene.png) | [Interface](artifacts/coverage-after/844x390-standard-ui.png) |
| Mobile portrait | [390 × 844](artifacts/coverage-before/390x844-standard-scene.png) | [390 × 844](artifacts/coverage-after/390x844-standard-scene.png) | [Interface](artifacts/coverage-after/390x844-standard-ui.png) |

As pastas contêm também as outras resoluções e o modo Leve. Os framebuffers anteriores têm o tamanho do Canvas anterior; as faixas externas são vistas nas capturas `ui.png` anteriores e nas medidas de retângulo do relatório.

## Arquivos e reprodução

- Código de produção alterado: `src/three/game3d.css`.
- Novos testes: `artifacts/coverage-probe.ts`, `artifacts/coverage.mjs`, `artifacts/coverage-resize.mjs`.
- Evidências: `artifacts/coverage-before/`, `artifacts/coverage-after/`, incluindo `report.json` e `resize.json`.
- Este documento; `dist/` atualizado pelo build.

Os testes reutilizam o harness de apresentação existente e o Playwright externo em `%TEMP%/carteado-render-tools`, com Chrome local. Com o servidor Vite na porta 5199:

```powershell
node artifacts/coverage.mjs after
node artifacts/coverage-resize.mjs
npm.cmd run build
```

## Pendências

Validar em aparelhos físicos, especialmente mudanças da barra de endereço/viewport visual em Safari e Chrome mobile. As verificações atuais usam viewport emulada em Chrome headless. Sobreposições, posições de cartas/botões e altura mínima do HUD mobile foram deliberadamente preservadas para a etapa de layout solicitada pelo usuário. Não foi necessário ampliar a geometria ou redesenhar a composição desktop para resolver a falha reproduzida.
