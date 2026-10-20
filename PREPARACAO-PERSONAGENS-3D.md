# Preparação dos personagens antes da revelação da mesa

## Base e auditoria

Branch `desenvolvimento`, base `32a71ab`, árvore inicialmente limpa. Sem commit
ou push. A implementação aprovada das mãos foi preservada.

O flash vinha de **personagens procedurais**, não de um download do GLB antigo:

1. `PlayerAvatar.tsx` reexportava `ReferenceAvatar`.
2. `PlayerSeat.tsx` criava esse avatar e o entregava como `children` a `RigAvatar`.
3. `RigAvatar` usava esses filhos como fallback tanto do `Suspense` quanto de
   erros do GLB. Sua importação lazy acrescentava uma etapa antes do modelo novo.
4. Esses limites internos permitiam que `SceneReady` montasse e compilasse uma
   cena ainda contendo os personagens provisórios.
5. O preload existente preparava módulo, física e imagens HTML, mas não aquecia
   o cache dos GLBs. O primeiro alvo de pose interpolava do repouso por 0,7 s.

O problema foi reproduzido antes da alteração: com os GLBs finais bloqueados
pela ferramenta de rede, a mesa era liberada com três avatares procedurais.
O registro está em `artifacts/scene-preparation/before-entry.json` e a captura
em `before-blocked.png`.

## Correção localizada

O assento normal agora monta somente `RigModel`. Os fallbacks procedurais e a
importação lazy desse componente foram removidos. Falhas chegam ao tratamento
explícito já existente da apresentação, com mensagem traduzida, nova tentativa
e retorno ao menu. A cadeira foi extraída sem alterar sua geometria ou aparência,
evitando importar/inicializar o módulo dos avatares procedurais na mesa normal.

O preload usa `useGLTF.preload` com **as mesmas URLs individuais** consumidas
por `useGLTF`. Não há novo `GLTFLoader`, fetch paralelo independente ou cache
alternativo. Os downloads são iniciados em paralelo. Uma leitura dos mesmos
recursos em Suspense, incluindo o verso das cartas, antecede a construção dos
esqueletos privados; assim uma chegada antecipada não obriga a repetir clonagens
enquanto um recurso vizinho ainda está pendente.

| Participantes | GLBs necessários | Instâncias de personagens |
| --- | --- | --- |
| 2 | Igor | Igor adversário + Igor humano |
| 3 | Igor e Ana | Dois adversários + Igor humano |
| 4 | Igor, Ana e Rogério | Três adversários + Igor humano |

As URLs são `models/characters/ana_final_rigged.glb`,
`models/characters/igor_final_rigged.glb` e
`models/characters/rogerio_final_rigged.glb`. Não são preparados adversários
para assentos vazios. O mapeamento aprovado continua: Ana à esquerda, Igor no
centro e Rogério à direita.

`prepareSeatedRig` clona o esqueleto, verifica o perfil e aplica a pose inicial
calibrada antes de a instância e seus sockets serem anexados à cena. Materiais,
texturas, vértices e índices continuam compartilhados e intactos. As transformações
do assento e da apresentação continuam com os valores anteriores. A interpolação
de 0,7 s permanece para mudanças posteriores de pose no Rig Debug, sem partir
da pose de repouso na entrada normal. O controlador de animações não foi reescrito.

## Um único sinal de prontidão

O `SceneReady` existente continua sendo o único responsável por liberar a mesa.
Agora aguarda:

1. O Suspense compartilhado dos recursos críticos e a física montados.
2. Todos os adversários ocupados com a pose e as transformações aplicadas.
3. O Igor humano com seus apoios preparados; com zero cartas ele permanece oculto.
4. `compileAsync` concluído para a cena e a câmera reais.
5. Um quadro renderizado pelo loop existente do R3F, confirmado no efeito posterior
   à renderização. A conclusão da compilação solicita uma atualização desse loop.

Os marcadores das instâncias persistem entre renderizações React. A notificação
é emitida uma única vez por montagem. Os callbacks e o loop são desinscritos no
descarte. Não foi adicionado renderer, renderização manual ou espera por ações
do usuário. O sinal local online antecede a espera pelos participantes e usa
o callback já existente, sem mudar o protocolo Firebase.

As quatro etapas do loading indicam módulo, física, imagens e preparação visual.
A última fica em **Preparando personagens e mesa…**, sem porcentagem inventada.
Os textos do loading estão disponíveis em português, inglês e espanhol, seguindo
o padrão de mensagens por idioma do projeto. O mínimo artificial de 900 ms foi
removido. Mantém-se apenas a transição visual já existente de 220 ms, eliminada
quando o navegador indica movimento reduzido.

Na nova tentativa, somente a entrada de cache correspondente ao GLB que falhou
é invalidada; os recursos que chegaram corretamente continuam disponíveis.

## Preservação do Igor humano e dos recursos antigos

Os dois Igors compartilham o recurso carregado, com clones e esqueletos distintos.
No humano foram alterados somente a fronteira de carregamento/erro e o marcador
de prontidão. Permanecem o modelo completo, a derivação de enquadramento, os
comprimentos dos ossos, a abertura automática, os offsets, os punhos, a suavização
e os controles do Rig Debug. Não há recorte de geometria.

Nenhum GLB ou arquivo de personagem antigo foi apagado. `meu-personagem.glb`
continua sendo usado pelos testes de rig e pelo registro de compatibilidade;
esse registro também fornece calibrações compartilhadas aos novos personagens.
`ReferenceAvatar` e sua árvore procedural continuam utilizados pelas ferramentas
históricas de comparação em `artifacts/avatar-views.tsx` e
`artifacts/characters-review.tsx`. Não são importados nem montados pela cena
normal. Não há comprovação de que esses arquivos estejam totalmente sem consumidores
para justificar sua exclusão. Avatares 2D e cores/identidades do HUD foram mantidos.

## Arquivos

Modificados:

- `src/components/menu/preloadGame.ts`
- `src/components/menu/LoadingScreen.tsx`
- `src/components/table/GamePresentation.tsx`
- `src/three/GameScene.tsx`
- `src/three/SceneReady.tsx`
- `src/three/SceneErrorBoundary.tsx`
- `src/three/players/PlayerSeat.tsx`
- `src/three/players/PlayerAvatar.tsx`
- `src/three/rig/RigAvatar.tsx`
- `src/three/rig/RigModel.tsx`
- `src/three/human/HumanPlayer.tsx` — integração de carregamento/prontidão.

Criados:

- `src/i18n/loading.ts`
- `src/three/players/PlayerChair.tsx`
- `src/three/players/tableCharacterPaths.ts`
- `src/three/players/characterAssets.ts`
- `src/three/players/PreparedCharacterAssets.tsx`
- `src/three/rig/prepareSeatedRig.ts`
- `src/three/scenePreparation.ts`
- `src/three/scenePreparation.test.mjs`
- Este relatório.

Nenhum arquivo existente removido. Sem instalação de dependências. Scripts,
capturas e registros de navegador em `artifacts/scene-preparation/`, ignorado
pelo Git.

## Verificação técnica e limites

- Build de produção aprovado, com o aviso conhecido de chunks grandes.
- Lint de todos os arquivos TypeScript/TSX criados ou modificados aprovado.
- **119 testes aprovados** em `src`, incluindo cinco novos casos de preparação:
  seleção de recursos por ocupação, clones dos três GLBs já sentados, cache
  compartilhado intacto, esqueletos independentes e prontidão por instância.
- A suíte também cobre o Igor humano completo, os apoios responsivos, animações,
  poses, sockets, cartas, composição da câmera e dados físicos.
- Comparação com Git confirmou 21 arquivos protegidos sem alterações, incluindo
  GLBs, câmera, mesa, cenário, calibrações das mãos e controladores de animação.
  O corpo da implementação da cadeira é idêntico ao anterior.
- O teste de falha bloqueou o GLB da Ana: apareceu a mensagem explícita e nenhuma
  mesa foi revelada. A nova tentativa pediu Ana duas vezes no total, Igor uma
  vez e Rogério uma vez, sem fallback antigo. Os erros provocados estão
  identificados como esperados em `failure-retry.json`.
- O fluxo existente de bots executou compra/descarte, lançamento, avanço de
  turno, vitória oficial e reinício pela ação real do jogo. Console sem erros
  nesse fluxo (`integration-results.json`).
- **14 cenários de entrada aprovados**, com observação por quadro:
  entrada a frio, oito reentradas com cache nas resoluções 1920×1080,
  1366×768, 1280×720, 1024×768, 1180×820, 800×360, 844×390 e 915×412;
  partidas com 2 e 3 participantes; duas transições/reentradas online com
  estado controlado; e GLBs bloqueados com CPU limitada a 4× no celular.
  Antes da liberação da rede o loading permanece, sem modelos provisórios.
  Todos os quadros observados após a revelação tinham as instâncias preparadas.
  Esses registros finais estão em `entry-matrix.json`.
- Entrada pela interface normal aprovada, com contagem de adversários,
  pilhas e transformações preservadas (`real-entry-results.json`).
- Entrada a frio seguida de recarregamento HTTP aprovada, sem modelos antigos;
  cada documento pediu uma vez cada GLB (`reload-results.json`).
- O roteiro final do Igor humano passou nas três verificações agrupadas:
  calibração/controles/custo de renderização, teclado/arraste/seleção e
  zero cartas/movimento reduzido/cache/console (`browser-results.json`).
  Foram ajustados ambos os punhos e apoios, os fatores automáticos e resets;
  a pose-base do Igor adversário e a câmera continuaram iguais. A medição
  ligada/desligada manteve um draw call e 227.444 triângulos adicionais.
  A automação aguarda a pose aplicada e a abertura estabilizada antes de medir,
  sem alterar os parâmetros do produto.

## Medidas obtidas

- Na reprodução anterior, três avatares procedurais chegaram a ser expostos;
  após a correção, zero. A entrada de quatro participantes fez três requisições
  de GLB nos dois casos; o defeito não era baixar o GLB antigo, mas renderizar
  um fallback procedural e liberá-lo prematuramente.
- Na rodada final, quatro participantes pediram três GLBs; três participantes,
  dois; e dois participantes, um. Igor foi pedido uma única vez por entrada,
  mesmo atendendo ao adversário e ao humano com esqueletos distintos.
- As oito reentradas com cache conservaram o total de **três requisições** da
  primeira entrada: nenhum GLB foi buscado novamente.
- No ponto de amostragem da mesa com quatro participantes: **141 draw calls**,
  **1.000.525 triângulos**, 140 geometrias e 14 texturas nos contadores do renderer.
  Esses números descrevem a cena completa naquele instante, não somente os
  personagens. Não são uma comparação de FPS nem uma estimativa de bytes de GPU.
- As mesmas amostras com 2 e 3 participantes registraram respectivamente
  99/122 draw calls e 468.993/772.067 triângulos. Detalhes em `metrics.json`.

Não foi calculado um ganho percentual de tempo: o bloqueio deliberado de rede,
a compilação de shaders e o ambiente de automação não fornecem um benchmark
comparável de entrada. O trabalho eliminado foi a construção/renderização
provisória; a cena final continua com as instâncias aprovadas.

## Limites da validação

As verificações de navegador usam Edge headless; a rodada final configura
SwiftShader e desliga a limitação de abas em segundo plano para tornar o
ambiente de automação previsível. Tentativas iniciais com navegadores simultâneos
atingiram limites de tempo de preparação; os registros de diagnóstico foram
mantidos. Não se usa um limite de tempo artificial para liberar a mesa no produto.
Um roteiro ampliado de entrada e rolagem manual também atingiu seu limite após
entrar na partida, com o turno já avançado. Esse roteiro não foi considerado
aprovado; a entrada foi isolada e repetida com sucesso. A física e os lançamentos
foram verificados pela suíte e pelo fluxo dos bots descritos acima.

Não há benchmark de FPS/GPU ou teste em aparelhos físicos. As simulações de
resolução/rede/CPU não garantem desempenho idêntico em celulares reais.
Não foi aberta uma sala Firebase com dois clientes reais: a validação online
da apresentação usa estado controlado e os callbacks existentes. Autenticação,
serviços, protocolo, relógio e estado autoritativo não foram modificados.
A consulta real de disponibilidade das salas retornou erro de acesso:
“Seu acesso à sala terminou. Volte ao menu para entrar novamente.”
Não foi criada sala nessa consulta (`online-availability.json`).

## Git

`git diff --check` aprovado. Branch `desenvolvimento`, sem commit/push:

```text
 M src/components/menu/LoadingScreen.tsx
 M src/components/menu/preloadGame.ts
 M src/components/table/GamePresentation.tsx
 M src/three/GameScene.tsx
 M src/three/SceneErrorBoundary.tsx
 M src/three/SceneReady.tsx
 M src/three/human/HumanPlayer.tsx
 M src/three/players/PlayerAvatar.tsx
 M src/three/players/PlayerSeat.tsx
 M src/three/rig/RigAvatar.tsx
 M src/three/rig/RigModel.tsx
?? PREPARACAO-PERSONAGENS-3D.md
?? src/i18n/loading.ts
?? src/three/players/PlayerChair.tsx
?? src/three/players/PreparedCharacterAssets.tsx
?? src/three/players/characterAssets.ts
?? src/three/players/tableCharacterPaths.ts
?? src/three/rig/prepareSeatedRig.ts
?? src/three/scenePreparation.test.mjs
?? src/three/scenePreparation.ts
```
