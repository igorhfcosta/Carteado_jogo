# Proteção final da cobertura 3D

## Diagnóstico e viewports que falharam

Nesta execução, **nenhum dos 128 casos iniciais apresentou void**: 64 viewports, em Leve e Padrão, com quatro jogadores. A verificação anterior de 15 resoluções foi ampliada para uma grade cartesiana de larguras/alturas, mais todas as resoluções explicitamente solicitadas. Tanto a amostragem por raios quanto a leitura de pixels com fundo magenta retornaram zero falhas.

Portanto, não há uma nova causa reproduzida que possa ser atribuída honestamente a Floor, Wall, clipping ou câmera. O código atual já contém a correção anterior do Canvas ocupando a viewport. Nesta tarefa essa implementação e todo o layout aprovado permaneceram intactos. A alteração atende ao pedido adicional de margem arquitetônica e segunda camada de segurança, sem alegar que foi reproduzido um defeito novo.

## Floor e textura

O limite frontal passou de z=28 para z=44. O piso existente, ainda um único plano com quatro vértices, aumentou de **19,56 × 38,23 para 19,56 × 54,23 unidades**, ganhando aproximadamente 42% de extensão longitudinal. Sua altura continua em y=-2,25. A largura e o alinhamento com paredes/estantes não mudaram.

`LibraryFloor` já calcula `texture.repeat` pela dimensão física: um módulo de 3,2 × 8 unidades. O aumento de 16 unidades equivale exatamente a dois módulos, preservando também a fase da textura no trecho original. As tábuas mantêm aproximadamente 0,4 × 4 unidades, sem esticamento. A textura procedural continua em 512 × 1024; nenhuma imagem ou asset novo foi introduzido.

## Walls, cantos e ceiling

As paredes laterais passaram a terminar em z=44. A altura das três paredes passou de **18 para 27 unidades**, aumento de 50%; o topo agora está em y=24,75. As faces internas permanecem em x=±9,5 e z=-9,67, mantendo estantes integradas às paredes, profundidade da sala e composição desktop.

As geometrias unidas de paredes superiores, inferiores e molduras continuam sendo as mesmas três superfícies de renderização, com a mesma quantidade de vértices/triângulos. Os encontros entre laterais e fundo usam os limites comuns já existentes. Piso e paredes continuam sobrepostos dentro da espessura arquitetônica para evitar frestas.

Não foi acrescentado um teto à arquitetura principal: nenhuma amostra da grade mostrou visão acima das paredes. O shell de segurança tem face superior e fecha esse caso caso a geometria principal deixe de cobri-lo em uma situação excepcional.

## Safe backdrop

`EnvironmentBackdrop` é uma caixa simples com faces internas (`BackSide`), material básico marrom quente `#3b3027`, sem textura, luz própria, castShadow ou receiveShadow. Existe nos dois modos gráficos e continua sujeita ao frustum culling normal.

O shell fica duas unidades além dos limites arquitetônicos:

| Eixo | Limites do shell |
| --- | --- |
| X | -11,5 a 11,5 |
| Y | -4,25 a 26,75 |
| Z | -11,67 a 46 |

Ele é uma segunda camada, não o substituto das paredes ou do piso. A matriz principal de testes é executada **com o backdrop oculto**, para que ele não possa mascarar falhas da arquitetura.

O teste isolado em 1920×1080, 2560×320, 320×1440, 3440×1440, 844×390 e 390×844, nos dois modos gráficos, confirmou:

- Render normal com/sem backdrop: zero pixels diferentes.
- Apenas o backdrop visível, com arquitetura e demais objetos ocultos: zero pixels de fundo magenta.
- Controle positivo com toda a geometria oculta: 100% dos pixels detectados como magenta. O detector reconhece o fundo exposto.

Assim, nas proporções de controle, o shell é invisível normalmente e funciona quando precisa ser a última superfície de cobertura.

## Câmera, persistência e interface

Distância, FOV, target, clipping e regras responsivas da câmera não foram alterados. A animação de foco nos dados também permaneceu igual. Não houve mudança de key, renderer, Canvas, Suspense, loading ou GameState.

Foram registrados hashes SHA-256 dos 144 arquivos de código preexistentes antes da edição. Somente `GameLibrary.tsx` e `libraryRoom.ts` mudaram, além do novo `EnvironmentBackdrop.tsx`. CSS, HUD, cartas, controles, personagens, mesa, física, regras, áudio, tutorial e online permaneceram intactos.

## Matriz e metodologia

Grade cartesiana:

- Larguras: 320, 480, 640, 900, 1280, 1920, 2560.
- Alturas: 320, 480, 720, 1000, 1440.

Resoluções adicionais, removendo duplicatas:

- Landscape: 640×360, 667×375, 720×360, 740×360, 780×360, 800×360, 812×375, 844×390, 851×393, 896×414, 915×412, 932×430.
- Portrait: 360×640, 375×667, 390×844, 393×851, 412×915, 430×932.
- Tablet: 768×1024, 800×1280, 820×1180, 1024×768, 1180×820.
- Desktop/ultrawide: 1366×768, 1600×900, 1920×1080, 1920×1200, 2560×1080, 2560×1440, 3440×1440.

São 64 viewports distintos. Cada caso verifica 3.321 raios, incluindo cantos/bordas, e lê todos os pixels do framebuffer após renderizar com background magenta. Os testes restauram background e visibilidade em `finally`. Nenhum magenta ou ferramenta de teste foi inserido no código de produção.

As screenshots usam o framebuffer real, sem a interface 2D encobrir possíveis lacunas. As posições da mesa e da biblioteca são acompanhadas por UUID; o elemento Canvas é conservado entre os resizes.

## Resultados finais

**384 casos aprovados**: 64 viewports × 2 modos × 3 quantidades de jogadores. Foram examinados **340.840.392 pixels e 1.275.264 raios**, com zero pixels magenta e zero raios sem arquitetura, mantendo o backdrop oculto. Não houve erro JavaScript. Canvas, mesa e biblioteca permaneceram com a mesma identidade em cada sequência de resize.

O teste complementar passou com 27 resizes entre desktop, janela estreita, ultrawide, portrait e landscape, incluindo 320×1000 e 3200×900, troca de qualidade, scroll e DPR 2 limitado a 1,5. Nenhum unmount, perda de contexto ou ocultação da base foi registrado. As posições dos painéis, mão, HUD de turno e menu flutuante foram verificadas em desktop/portrait/landscape e permaneceram iguais.

Build `npm.cmd run build` e ESLint dos três arquivos de produção aprovados. Permanece o aviso de chunks maiores que 500 kB. A comparação numérica de UV confirmou a mesma escala e fase no trecho original do piso.

## Performance

O reforço arquitetônico não acrescenta vértices ao piso nem às paredes existentes. O shell acrescenta um mesh, uma geometria de caixa e um material sem textura; nenhum caster, luz, mapa de sombra ou livro novo. O total de texturas teve delta zero e o total de geometrias, delta +1 em todos os 128 pares comparáveis com quatro jogadores.

Nas capturas independentes antes/depois, 125 dos 128 pares mostraram +1 draw call. As outras três amostras tiveram deltas 0, +3 e +19, em cenas animadas/proporções estreitas; não são uma medição isolada do shell. O teste de segurança comparou a contagem com/sem shell em renders consecutivos sem avançar a animação: **exatamente +1 draw call e +12 triângulos em todos os 12 casos**, sem diferença visual na cena normal. Não foi feito benchmark de FPS em aparelho físico.

## Screenshots e evidências

Capturas posteriores com fundo de teste magenta e **backdrop oculto** — a ausência de magenta demonstra a cobertura da arquitetura principal:

| Categoria | Padrão | Leve |
| --- | --- | --- |
| Desktop 1920×1080 | [Cena](artifacts/coverage-final-after/4p-1920x1080-standard.png) | [Cena](artifacts/coverage-final-after/4p-1920x1080-low.png) |
| Ultrawide 3440×1440 | [Cena](artifacts/coverage-final-after/4p-3440x1440-standard.png) | [Cena](artifacts/coverage-final-after/4p-3440x1440-low.png) |
| Tablet 800×1280 | [Cena](artifacts/coverage-final-after/4p-800x1280-standard.png) | [Cena](artifacts/coverage-final-after/4p-800x1280-low.png) |
| Landscape 844×390 | [Cena](artifacts/coverage-final-after/4p-844x390-standard.png) | [Cena](artifacts/coverage-final-after/4p-844x390-low.png) |
| Portrait 390×844 | [Cena](artifacts/coverage-final-after/4p-390x844-standard.png) | [Cena](artifacts/coverage-final-after/4p-390x844-low.png) |
| Extremo 320×1440 | [Cena](artifacts/coverage-final-after/4p-320x1440-standard.png) | [Cena](artifacts/coverage-final-after/4p-320x1440-low.png) |

As capturas anteriores correspondentes estão em `artifacts/coverage-final-before/`. Os relatórios `report.json`, `summary.json`, `safety.json` e `resize.json` na pasta posterior preservam as medidas.

## Arquivos e execução

Produção:

- `src/three/environment/libraryRoom.ts`: margens da arquitetura.
- `src/three/environment/GameLibrary.tsx`: montagem do backdrop.
- `src/three/environment/EnvironmentBackdrop.tsx`: nova caixa de segurança.

Testes/documentação:

- `artifacts/coverage-final-probe.ts`
- `artifacts/coverage-final.mjs`
- `artifacts/coverage-final-safety.mjs`
- `artifacts/coverage-final-resize.mjs`
- `artifacts/coverage-final-before/` e `artifacts/coverage-final-after/`
- `artifacts/coverage-final-source-before.json` e `coverage-final-source-changes.json`
- Este documento.

Com Vite na porta 5199 e Playwright instalado no diretório temporário usado pelos testes anteriores:

```powershell
node artifacts/coverage-final.mjs after
node artifacts/coverage-final-safety.mjs
node artifacts/coverage-final-resize.mjs
npm.cmd run build
```

## Limites

Testado em Chrome automatizado com emulação de viewport, não em dispositivos físicos. A grade é ampla, mas finita; não representa garantia para qualquer câmera futura ou proporção ilimitada. Permanece recomendada a validação em Safari/Chrome mobile reais, incluindo a barra de endereço móvel. Caso ainda haja void no aparelho, a resolução, o navegador e uma captura serão necessários para reproduzir a condição que não apareceu nesta execução.
