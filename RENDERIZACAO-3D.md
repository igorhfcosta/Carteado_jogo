# Estabilidade da cena 3D

## Causa confirmada e reprodução

O `useTexture` de `Card3D` suspendia ao receber a face de uma carta ainda ausente do cache do React Three Fiber. O ancestral `Suspense` em `GameScene` envolvia também biblioteca, mesa, personagens e mãos. React ocultava os objetos desse conjunto enquanto aguardava a textura. O HUD HTML continuava visível.

Reprodução controlada, antes da correção, com os componentes reais `GameTable3D`/`GameScene`, quatro jogadores e StrictMode: reter a resposta de `cards/fronts/number20.png` e colocar essa carta no descarte. A cena pronta passou de 363 chamadas de desenho para **zero**; os frames continuaram avançando. Mesa e biblioteca conservaram seus UUIDs, mas ficaram invisíveis. Ao liberar a resposta, reapareceram. Portanto, nessa reprodução, houve ocultação por Suspense, não remount, congelamento ou perda de contexto.

O pré-carregamento existente usa `new Image()`/`decode()`. Ele aquece o cache de imagens do navegador, mas não resolve antecipadamente as entradas de `useLoader(TextureLoader, url)` usadas por `useTexture`. Mesmo uma imagem no cache HTTP pode suspender em seu primeiro uso pelo loader.

Evidências: `artifacts/render-baseline/report.json`, `before.png` e `pending-texture.png`. A mesma falha induzida após a correção está em `artifacts/render-fixed/`: o ambiente permanece visível, os UUIDs permanecem iguais e continuam existindo chamadas de desenho. Somente a face cuja resposta foi retida aguarda o carregamento; a geometria da carta permanece.

## Alterações

- `src/three/cards/Card3D.tsx`: fronteira de Suspense restrita à face texturizada de cada carta. O carregamento dessa face não alcança a fronteira da cena base.
- `src/three/cards/cardTextures.ts`: pré-carregamento das 27 texturas de cartas no mesmo cache por URL usado pelo renderer, sem limpar o cache durante os turnos. As texturas são enviadas à GPU quando utilizadas, não todas antecipadamente.
- `src/three/GameScene.tsx`: inicia esse pré-carregamento, explicita o frameloop contínuo já utilizado e instala o monitor fora das fronteiras de assets.
- `src/three/GameTable3D.tsx`: remove o lançamento de erro por perda de contexto que desmontava toda a apresentação.
- `src/three/RenderMonitor.tsx`: observa perda/restauração de contexto, mantém Canvas e cena vivos para a restauração nativa do Three e solicita renderização após a restauração. Não recarrega a página.
- `src/three/renderDiagnostics.ts`, `src/three/GameTable.tsx`, `src/three/environment/GameLibrary.tsx`: diagnóstico opcional de lifecycle e visibilidade.
- `artifacts/render-stability.html`, `render-stability.tsx`, `render-stability.mjs`, `render-stress.mjs`: harness e verificações de navegador. Não fazem parte das entradas de produção do Vite.

Nenhuma alteração em design, câmera, CSS/layout, regras, bots, online, tutorial, ranking ou tela final. O fluxo e a aparência do loading foram preservados.

## Auditoria

**Canvas/lifecycle:** não há key variável no Canvas. As atualizações de estado local/remoto passam por props. A key de `SceneErrorBoundary` muda somente na tentativa explícita de recuperação. O loading de entrada termina por estado monotônico; não é reiniciado por turnos. StrictMode foi mantido.

**Suspense/assets:** faces das cartas eram o carregamento variável durante a partida. O logo da biblioteca é estático. Rapier já possui sua própria fronteira. Não há GLTF ou lazy import de personagens entre turnos. Não foi introduzido descarte de assets compartilhados.

**WebGL:** além da causa reproduzida, havia um defeito concreto de recuperação: `webglcontextlost` ativava um estado que lançava erro em `GameTable3D`, removendo o renderer que deveria recuperar o contexto. Isso foi corrigido separadamente; não há evidência de que perda de contexto tenha causado a piscada reproduzida.

**Overlays/CSS:** canvas absoluto com tamanho do contêiner e z-index estável. A vinheta é permanente e parcial; efeitos são elementos localizados. O modal de configurações possui backdrop intencional. Não foi encontrado overlay escuro transitório involuntário. Não foi alterado background nem acrescentada imagem/fade para disfarçar a falha.

**Dados:** chaves por rolagem existem apenas nos objetos dos dados. Geometrias/texturas locais são liberadas no respectivo cleanup. O provider de física e o colisor permanecem. Timeouts e identificadores de requisição limitam callbacks atrasados. Não há remoção genérica do parent/scene.

**Efeitos/personagens:** `CharacterCardMotion` e os efeitos HTML alteram somente seus próprios elementos. Materiais/geometrias compartilhados de personagens usam ownership explícito e `dispose={null}`. Não há `scene.clear()` nos caminhos auditados. Os `dispose` da biblioteca e da mesa pertencem aos recursos locais de seus componentes; não foi encontrada limpeza que remova a cena inteira.

**Renderer/câmera:** frameloop contínuo, sem tomada de controle de render por `setAnimationLoop`. A câmera permanece finita e atualiza aspect/posição a partir do tamanho. DPR e shadows mudam por props no renderer existente, sem key/remount.

**Erros:** o ErrorBoundary existente continua registrando o objeto Error/stack para falhas reais. Não foi substituído por silenciamento. Perda e restauração de contexto têm registros explícitos.

## Diagnóstico opcional

Em desenvolvimento, abrir o simulador com `?debug3d=1` (ou `&debug3d=1` quando já houver query). Inspecionar/exportar `window.__carteado3D` no console. O buffer conserva os últimos 600 eventos, com timestamps de `performance.now()`, estado/turno, lifecycle, gaps de frame, long tasks, foco, visibility, resize, contexto e amostras de recursos/FPS. A visibilidade efetiva considera os ancestrais; UUIDs permitem distinguir ocultação de substituição. Gaps de frame são registrados separadamente de perda de visibilidade. A contagem de draw calls corresponde ao render anterior observado pelo `useFrame`.

Desligado por padrão e indisponível em build de produção. Em produção permanecem apenas os listeners necessários à recuperação e avisos de perda/restauração de contexto.

## Execução dos testes

Os scripts usam Playwright instalado fora do projeto, em `%TEMP%/carteado-render-tools`, e Chrome local. Preparação PowerShell:

```powershell
npm.cmd install --prefix "$env:TEMP/carteado-render-tools" playwright --no-audit --no-fund
npm.cmd run dev -- --host 127.0.0.1 --port 5199
# Em outro terminal:
node artifacts/render-stability.mjs fixed
node artifacts/render-stress.mjs
npm.cmd run build
```

O modo `baseline` do teste de reprodução espera o defeito e foi executado antes da correção; não deve passar com o código corrigido. O stress usa a apresentação e o loading reais com estados visuais controlados. Não constitui teste de regras, estratégia dos bots ou servidor online. Dados são resolvidos pela física real, sem forjar resultados.

## Resultados e limites

Build (`tsc -b && vite build`) aprovado. ESLint aprovado nos oito arquivos de código alterados/criados. Permanecem avisos do build sobre tamanho dos chunks e duração dos plugins; não são erros de compilação.

Os 19 testes existentes de dados, zona de rolagem, mãos e reações passaram. Incluem 72 lançamentos de pares na zona dos dados e outros 72 a partir das mãos, com Rapier real.

Stress final aprovado, com 60 turnos por configuração:

| Configuração | Turnos | Rolagens físicas | Geometrias após aquecer | Texturas | Programas |
| --- | ---: | ---: | ---: | ---: | ---: |
| 2 jogadores desktop | 60 | 6 | 149 | 27 | 15 |
| 3 jogadores desktop | 60 | 6 | 190 | 27 | 15 |
| 4 jogadores desktop | 60 | 6 | 221 | 27 | 15 |
| 4 jogadores mobile, viewport 390×844 | 60 | 6 | 221 | 27 | 13 |

As contagens da tabela foram medidas no modo leve após as trocas de qualidade, com os dados já removidos. Permaneceram iguais entre os turnos 30, 45 e 60. O aumento inicial de texturas corresponde às faces usadas pela primeira vez. Essas medidas são contagens do renderer, não uma medição em bytes de toda a memória do processo ou da GPU.

Total: **240 turnos, 24 rolagens físicas, 80 eventos de compra, 80 de descarte e 80 de apresentação de efeito**, além de 240 atualizações da pilha de descarte. Foram exercitadas reações dos personagens, 16 aberturas/fechamentos do modal real de configurações, mudanças leve/padrão, resize e fullscreen em todas as configurações. O loading de entrada real não retornou durante os turnos.

Não houve erro de JavaScript, perda espontânea de contexto, troca de UUID da mesa/biblioteca, remoção do Canvas nem evento de perda de visibilidade da base após a preparação. Os cleanups iniciais de StrictMode foram observados; não houve unmount posterior durante a sequência.

Foram induzidas **quatro perdas de contexto** por `WEBGL_lose_context`, separadas do stress normal. Todas restauraram a renderização sem reload e com os mesmos objetos/Canvas. Capturas após a restauração foram salvas.

Foram feitas 16 capturas periódicas durante o stress, além de quatro após restauração. Relatórios completos: `artifacts/render-stress/summary.json` e os quatro JSONs individuais. As execuções duraram aproximadamente um minuto cada (mais de quatro minutos acumulados) e observaram milhares de frames por cenário. Houve gaps de frame e long tasks registrados; eles não corresponderam a ocultação da base. As capturas são periódicas, não uma gravação de cada framebuffer.

**Pendências/limites:** Chrome automatizado em modo headless e viewport mobile, sem dispositivo móvel físico. A abertura de outra aba, `bringToFront` e congelamento/retomada por CDP foram exercitados, mas o headless não emitiu mudanças reais de `document.visibilityState`/foco nesta execução. Portanto, alternância real de abas e minimizar/restaurar a janela no sistema operacional permanecem pendentes de teste manual. Não foi validada uma sessão de horas, pressão extrema de VRAM nem uma partida online com servidor. Não há evidência de crescimento contínuo nos ciclos medidos, mas isso não prova ausência de qualquer vazamento em duração ilimitada.
