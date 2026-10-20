# Reequilíbrio da mesa e dos personagens 3D

## Base e escopo

Trabalho local na branch `desenvolvimento`, inicialmente limpa, sobre `58e9ec7`
(animações e reações). O histórico identifica `2e44518` (`main`) como versão
estável anterior às novas animações. Nenhum commit ou push foi feito.

A mesa existente é oval. Seu formato, materiais, cores, modelos e cenário foram
preservados. A câmera principal, suas transições e perfis responsivos não mudaram.
Os GLBs, ossos, presets dos braços, sockets das mãos, controladores de animação,
Rig Debug, regras, bots, turnos e sincronização online não foram modificados.

## Valores

Unidades do mundo 3D; os números da mesa representam seus dois semieixos.

| Elemento | Anterior | Novo |
| --- | --- | --- |
| Tampo externo X / Z | 5,424 / 3,696 | 4,8816 / 3,3264 |
| Feltro X / Z | 5,247 / 3,465 | 4,7223 / 3,1185 |
| Escala horizontal da base | 0,96 | 0,864 |
| Superfície do feltro Y | 0 | 0 |
| Espessura externa / acabamento / feltro | 0,44 / 0,13 / 0,05 | mantidas |
| Grupo de apresentação Ana | 1,05 | 1,20 (+14,29%) |
| Grupo de apresentação Igor | 1,05 | 1,20 (+14,29%) |
| Grupo de apresentação Rogério | 1,05 | 1,176 (+12%) |
| Grupo de cada assento | 1,18 | 1,18 |
| Escala interna original dos GLBs | 3,7 | 3,7 |
| Altura local das etiquetas | 2,01 | 2,40 |

A redução horizontal é de 10% em todas as camadas da mesa. As diferenças de
acabamento existentes continuam proporcionais. A altura e as espessuras foram
mantidas para conservar o contato dos braços e o desenho original.

Escala efetiva dos GLBs (assento × apresentação × modelo): 4,5843 antes;
5,2392 para Ana/Igor e 5,134416 para Rogério depois. A compensação de 2% de
Rogério modera sua presença aparente; a anatomia de cada modelo é preservada.

## Assentos, cadeiras e cartas

Centros visuais dos grupos de personagem/cadeira em uma partida de quatro:

| Personagem | Posição anterior X/Y/Z | Nova posição X/Y/Z |
| --- | --- | --- |
| Ana, esquerda | −5,47 / −0,08 / −1,60 | −4,72 / −0,08 / −1,60 |
| Igor, centro | 0 / −0,08 / −3,65 | 0 / −0,08 / −3,30 |
| Rogério, direita | 5,47 / −0,08 / −1,60 | 4,72 / −0,08 / −1,60 |

As rotações anteriores foram mantidas. As posições originais dos jogadores e o
assento humano continuam intactos; o deslocamento visual é convertido para o
espaço local uma única vez. As cadeiras acompanham os grupos, sem aumento de
escala nem mudança de geometria/material.

O aumento uniforme ocorre em torno do quadril sentado, com compensação de
translação no grupo pai. Isso mantém o encaixe no assento. Braços, mãos, cartas
e partes articuladas recebem a mesma transformação. Não houve alterações nos
ângulos de ombros, cotovelos ou punhos, na inclinação e distribuição do leque,
nos sockets ou no sistema de animações. As cartas em trânsito continuam
resolvendo seus destinos pelas transformações mundiais dos sockets existentes.

Compra numérica, efeitos e descarte continuam lado a lado nas posições
`[0.25, 0.025, -0.15]`, `[1.5, 0.025, -0.15]`, `[2.75, 0.018, -0.15]`.
Os testes de pegada e geometria permitem manter seus tamanhos e espaçamentos.
A mão humana e suas interações não foram alteradas.

## Dados e colisões

Limites geométricos da área de lançamento:

| Eixo | Anterior | Novo |
| --- | --- | --- |
| X | −4,20 a −0,35 | −3,65 a −0,35 |
| Z | −1,75 a 1,95 | −1,55 a 1,75 |

Soltura, contenção e detecção de escape já compartilham esses limites. Seus
pontos acompanham a nova área. Impulsos, torques, massas, atrito, restituição,
leitura de faces, tentativas e apresentação suspensa dos resultados permanecem
iguais. Esta etapa não modifica probabilidades nem seleciona resultados.

O piso retangular antigo excedia o contorno oval. Agora um piso retangular
interno mantém o contato plano e estável sob os dados, e uma malha estática em
anel completa o oval sem sobreposição. Ambos têm topo Y=0. A borda física é
derivada dos raios visuais com recuo de 0,10. Não há piso invisível maior que a
mesa. Tentativas intermediárias de usar somente uma superfície convexa ou
triangulada falharam nos testes de estabilização e foram substituídas.

## Controles para refinamento

Em `src/three/sceneProportions.ts`:

- `table`: multiplicadores horizontais do tampo, acabamento, feltro e base;
  `tableSurface` deriva os raios compartilhados com a física.
- `avatarScale` e `characterScale`: escala global e compensação por personagem.
- `opponentInset`, `seats` e `seatAdjustments`: aproximação, recuo lateral,
  profundidade, orientação, altura e compensações individuais. `radial` positivo
  aproxima o assento; `lateral` move em X no centro e em Z nas laterais.
- `chair`: escala e posição local das cadeiras.
- `seatedHip`: ponto de apoio compartilhado pelo registro de personagens.
- `pileOrigin` (X/Z) e `pileSpacing`: posição da fileira e distância entre pilhas.
- `safety`: margens do tampo, borda e piso da área de dados.

Em `src/three/dice/diceZone.ts`, `diceZoneBounds` continua sendo a única fonte
dos limites de lançamento, paredes, soltura e validação de escape. Ao modificar
raios ou limites, executar os testes geométricos e físicos novamente.

## Arquivos

- `src/three/sceneProportions.ts`: controles e dimensões compartilhadas.
- `src/three/GameTable.tsx`: feltro e detalhe decorativo usam os raios compartilhados.
- `src/three/players/PlayerSeat.tsx`: assentos, escala pelo quadril, cadeiras e etiquetas.
- `src/three/players/characterRegistry.ts`: reutilização do ponto do quadril.
- `src/three/utils/tableLayout.ts`: origem da fileira centralizada, mesmas posições finais.
- `src/three/dice/diceZone.ts`: adaptação geométrica da área de dados.
- `src/three/dice/tableCollision.ts`: superfície física oval e piso interno.
- `src/three/dice/DicePhysics.tsx`: conexão dos novos colisores, sem mudar a simulação.
- `src/three/sceneProportions.test.mjs`: limites do tampo e borda.
- `src/three/dice/tableCollision.test.mjs`: cobertura da superfície sem excessos ou lacunas.
- `src/three/dice/diceZone.test.mjs` e `src/three/firstPerson/handPhysics.test.mjs`:
  lançamentos de regressão usando os novos colisores.
- Este relatório.

## Verificação e evidências

Evidências locais em `artifacts/proportions-stage6/` (diretório ignorado pelo Git).

- Suíte completa final: 129 testes aprovados, incluindo modelos reais, poses,
  animações, cartas, regras e turnos (`tests.txt`).
- Verificação final da geometria: cinco testes aprovados; inclui 72 lançamentos
  por soltura direta e 72 pela trajetória humana, com todos os pares de dados,
  os novos pisos e a borda física (`final-geometry-tests.txt`).
- Rig Debug no navegador: 12 clipes em cada um dos três personagens; vitória
  também no celular horizontal, restauração da pose, interrupção, fechamento
  do painel e preferência de movimento reduzido; sem erros de console
  (`browser-results.json`, capturas individuais).
- Capturas responsivas: 1920×1080, 1366×768, 1280×720, 1024×768, 1180×820,
  800×360, 844×390 e 915×412. Câmera original em todas; rostos dentro da tela.

- Build de produção aprovado; avisos de tamanho de chunks e tempo de plugins.
- Fluxos locais no navegador: entrada pela interface inicial em uma partida de
  quatro jogadores, seleção de carta, descarte anterior ao lançamento, seleção
  D4/D6, lançamento físico e resultados visíveis (`human-flow-results.json`).
- Harness com estado inicial preparado: reorganização pelo teclado, compra e
  descarte reais dos bots, dados físicos, avanço de turno, descarte legal da
  última carta pelo bot, vitória oficial e reinício aprovados
  (`integration-results.json`). Não se trata de uma partida inteira manual.
- O teste adicional de apresentação online por estados simulados teve timeout
  esperando uma reação de compra; essa parte não é considerada aprovada. Não
  houve erros de console nos fluxos registrados. Nenhuma conexão Firebase real
  foi testada nesta etapa.
- O lint global identifica problemas anteriores em
  `src/components/table/GameTable.tsx` (dois diagnósticos: um erro e um aviso)
  e `src/components/table/TableCenter.tsx` (um erro), registrados também no
  relatório da etapa anterior. Esses componentes não foram alterados.
- Lint específico de todos os oito arquivos TypeScript/TSX alterados: aprovado,
  sem erros ou avisos. A execução global final está em `lint-final.txt`.

O `git status --short` final contém dez arquivos modificados de implementação e
testes já existentes, dois novos arquivos de geometria/teste e este relatório
novo. A branch permanece `desenvolvimento`. Os artefatos de navegador e logs são
locais e ignorados pelo Git. `git diff --check` não encontrou erros de whitespace.

Comparação local: [antes](artifacts/proportions-stage6/before-1366x768.png) e
[depois](artifacts/proportions-stage6/after-1366x768.png).

## Limitações

Não havia imagem de referência anexada além do arquivo de instruções; a captura
do estado inicial foi usada para comparação. Em celular horizontal os personagens
continuam menores em pixels que no desktop, conforme o perfil de câmera já
existente e o espaço reservado à mão humana. Não foi adicionada escala responsiva:
as capturas não mostraram necessidade de mudar a anatomia entre dispositivos.

Os testes físicos cobrem amostras determinísticas, não todos os lançamentos
aleatórios possíveis. A inspeção visual das animações não é uma prova matemática
de ausência de interseções em poses manuais extremas. A aprovação estética final
permanece com o usuário. Nenhuma sessão Firebase real é pressuposta pelos testes
de apresentação online com estados simulados.
