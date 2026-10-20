# Jogador humano com o modelo completo do Igor

## Base e arquivos

Branch `desenvolvimento`, working tree inicialmente limpa, base `1d399b7`.
A tentativa anterior já estava revertida. Nenhum commit ou push foi realizado.

Arquivos existentes modificados:

- `src/three/GameTable3D.tsx`: contexto isolado e referência à seção atual das cartas.
- `src/three/GameScene.tsx`: montagem da instância visual adicional.
- `src/three/rig/RigExperiment.tsx`: seção DEV e ponte de contexto para o portal Html.

Arquivos criados:

- `src/three/human/HumanPlayer.tsx`: carregamento, medidas do leque, enquadramento,
  acompanhamento suave, renderização e modo de inspeção.
- `src/three/human/fullIgorRig.ts`: clone completo, cálculo da posição do corpo e
  pose dos braços conectados à hierarquia original.
- `src/three/human/humanSettings.ts`: valores padrão e alvos de apoio.
- `src/three/human/humanState.ts`: contrato do contexto privado.
- `src/three/human/HumanProvider.tsx`: estado da apresentação humana.
- `src/three/human/HumanPlayerPanel.tsx`: controles do Rig Debug.
- `src/three/human/fullIgor.test.mjs`: testes com o GLB real.
- Este relatório.

Nenhum arquivo existente foi removido. Não foram instaladas dependências.

## Instância completa e independente

O endereço continua vindo do registro existente:
`models/characters/igor_final_rigged.glb`. `useGLTF` compartilha o carregamento com
o Igor da mesa. `SkeletonUtils.clone` cria outra hierarquia com ossos e estado de
pose próprios, sob o grupo `human-igor-player`.

A geometria inteira, material e textura são reutilizados sem alteração:

- **122.888 vértices**;
- **682.332 índices / 227.444 triângulos**;
- **34 ossos**, com hierarquia, posições locais e escalas preservadas.

Não há geometria derivada, seleção de faces para renderização, máscara de pele,
alteração do draw range, descarte por shader, clipping plane ou partes do corpo
ocultadas individualmente. O GLB original permanece idêntico à base Git.

O Igor da mesa conserva seu controlador de animações, sockets, pose-base e clone
próprio. O humano não participa do registro de reações dos bots. Seus ajustes
não são gravados no registro de personagens ou aplicados ao asset em cache.

## Corpo fora do enquadramento

No modo de jogo, o modelo completo é colocado abaixo do campo de visão. O grupo
tem orientação base de 60° em X e 180° em Y, com offsets de calibração adicionais.
O restante do esqueleto usa a pose neutra original; os braços têm pose própria.

Durante a preparação, posições da pele do corpo são amostradas somente para
calcular o enquadramento. Não são convertidas em outra malha. Para cada resolução,
escala e orientação, calcula-se uma translação que mantém essas posições abaixo
do plano inferior da câmera, com margem padrão de 14 pixels. A geometria completa
continua sendo enviada ao renderer.

A instância acompanha a transformação da câmera existente. Os apoios das mãos
são definidos em relação à projeção das cartas, mas a câmera não é modificada:
posição, FOV, near plane, alvos, atenção aos dados e transições continuam intactos.

Os offsets globais do painel são aplicados sobre esse enquadramento. Ajustes
manuais podem trazer partes do corpo à imagem; o reset restaura a configuração
normal. Com zero cartas, ou ao desligar a apresentação, a instância inteira é
desativada — não há ocultação seletiva do corpo para produzir os braços.

## Pose e apoio do leque

O sistema original de cartas HTML, sua lógica de seleção e seu controlador de
reorganização permanecem sem alterações. As medidas vêm da seção existente da
mão, incluindo o recorte do leque denso com rolagem.

As mãos apoiam a parte inferior interna do leque. A abertura cresce de maneira
limitada com a largura real e diminui com poucas cartas. O limite de abertura
respeita o alcance de um esqueleto completo: os ombros não são levados até as
extremidades do leque.

Uma pose de dois segmentos orienta braço e antebraço; os punhos recebem ajustes
próprios. Somente quaternions dos ossos são alterados. As clavículas continuam
ligadas ao tronco e nenhuma translação ou escala local dos ossos é modificada.
Alvos além do alcance são limitados, sem alongar os braços.

A transição dos apoios é suave, sem balanço permanente. A pose deixa de ser
recalculada quando estabiliza. A preferência por movimento reduzido desliga a
interpolação. As medidas DOM são atualizadas por resize, mudança de cartas,
rolagem e fim de transição/arraste, sem leitura de layout por frame.

O modelo é apoio visual. Não controla cartas, não recebe raycast de interação,
não possui colisores e não altera a física dos dados. As cartas HTML continuam
acima da cena 3D, preservando números, cliques e drag.

## Rig Debug e calibração

Em uma partida de desenvolvimento, abra **Rig Debug → Jogador humano 3D**.

Controles disponíveis:

- Ativar/desativar o Igor humano.
- **Mostrar corpo inteiro (calibração)** e **Voltar ao enquadramento normal**.
- Posição X/Y/Z, rotação X/Y/Z e escala global.
- Abertura, intensidade da adaptação à largura, altura e avanço/recuo dos braços.
- Altura dos cotovelos e inclinação das mãos.
- Afastamento horizontal independente e apoio X/Y/Z de cada mão.
- Rotação X/Y/Z de ombro, cotovelo e punho de cada lado.
- Desativar a adaptação automática ao leque e mostrar eixos.
- Restaurar a pose-base dos braços ou resetar todos os ajustes.

Posições são offsets em pixels da apresentação; rotações são em graus. Os
padrões ficam em `humanSettings.ts`.

Na calibração, **a mesma instância completa** é temporariamente centralizada e
dimensionada para inspeção acima das cartas, com a inclinação base de jogo
removida da visualização. Não é outra cópia nem outra câmera. Os offsets e a pose
continuam sendo os mesmos; ao voltar ao jogo, reaplica-se o enquadramento normal
com os ajustes mantidos. A inspeção começa vendo as costas, coerente com o Igor
voltado à mesa; o controle Y permite inspecionar outras orientações.

Essa seção segue a política DEV do Rig Debug. A apresentação pública usa o modo
normal e não expõe os controles. A ponte explícita de contexto mantém os controles
funcionais dentro da raiz DOM separada criada pelo `Html`.

## Testes e evidências

- **132 testes aprovados** na suíte completa.
- Os três testes novos verificam a geometria completa e o isolamento do clone,
  corpo fora do enquadramento, posições/escalas locais dos ossos intactas e
  adaptação dos apoios dentro do alcance. Foram executados novamente após os
  ajustes finais de enquadramento.
- Build de produção aprovado, com os avisos de chunks grandes já conhecidos.
- Lint específico dos arquivos novos e alterados aprovado. O lint global mantém
  dois erros e um aviso anteriores em `src/components/table/GameTable.tsx` e
  `src/components/table/TableCenter.tsx`, que não foram modificados.
- **35 composições verificadas no navegador**: 1, 3, 7, 15 e 22 cartas nas
  resoluções 1920×1080, 1366×768, 1024×768, 1180×820, 844×390, 800×360 e 915×412.
- Em cada composição foram conferidos os 122.888 vértices, todos os índices,
  posições/escalas dos ossos preservadas e ausência de vértices de cabeça/tronco/
  pernas dentro da câmera normal. Capturas inspecionadas em desktop, tablet e celular.
- Calibração, transformações, ombros/cotovelos/punhos, apoios, reset, retorno ao
  jogo e ativação/desativação testados. A pose-base do Igor da mesa não mudou.
- Reordenação real por teclado e arraste, seleção, mão vazia e movimento reduzido
  verificados. Os fluxos finais não emitiram erros de console.
- Entrada pela interface normal, compra inicial, descarte humano, seleção D4/D6,
  lançamento físico e resultados visíveis aprovados.
- Com estado preparado para teste, bots compraram e descartaram cartas, lançaram
  dados e avançaram turnos. O descarte legal da última carta produziu a vitória
  oficial e o reinício funcionou.
- Hashes confirmaram que GLB, câmera, configuração da câmera, registro dos
  personagens, controlador/rig dos bots, mão de cartas, controlador de ordem,
  proporções e arquivos dos dados continuam iguais à base Git.

Evidências locais em `artifacts/full-human/`, ignorado pelo Git:
`responsive-results.json`, `browser-results.json`, `integration-results.json`,
`human-flow-results.json` e capturas por resolução/quantidade. O registro responsivo
guarda também uma tentativa inicial cuja checagem imediata do checkbox ocorreu
antes da atualização do portal. A calibração foi repetida aguardando o estado
observável; os testes finais passaram.

## Desempenho e limites

O teste de ativação mediu **um draw call e 227.444 triângulos adicionais**. Este
é o custo da malha completa solicitada. O GLB do Igor foi requisitado apenas uma
vez, compartilhado entre os dois usos; a geometria e textura também são compartilhadas.
Não há renderer adicional nem sombras extras do humano. A amostragem de pele
ocorre na preparação; o cálculo do enquadramento é armazenado e atualizado apenas
quando os parâmetros, viewport ou medidas do leque mudam.

Não foi feito benchmark de FPS/GPU em aparelhos físicos. Os testes de interação
e a medição de chamadas não garantem o mesmo desempenho em todo celular. Não foi
aberta uma sessão multiplayer real; a lógica online e seus testes existentes
foram preservados.

O apoio das cartas continua visual e híbrido: dedos não ocluem as cartas HTML,
nem existe preensão física. Os apoios ficam mais para dentro em leques muito
largos e podem ser limitados pelo alcance anatômico. Poses manuais extremas podem
afastar as mãos das cartas ou expor corpo; o reset retorna ao padrão. O modo de
inspeção compartilha a cena e pode sobrepor personagens/etiquetas existentes.
A aprovação estética e os refinamentos finais ficam disponíveis pelo painel.

## Git e capturas

Status final: três arquivos existentes modificados; diretório novo
`src/three/human/` com sete arquivos; este relatório novo. Nenhum arquivo existente
removido. Branch `desenvolvimento`, sem commit ou push. `git diff --check` aprovado.

[Desktop, 3 cartas](artifacts/full-human/1366x768-3.png) ·
[Desktop, 22 cartas](artifacts/full-human/1366x768-22.png) ·
[Celular, 7 cartas](artifacts/full-human/844x390-7.png) ·
[Celular, 22 cartas](artifacts/full-human/800x360-22.png) ·
[Corpo completo na calibração](artifacts/full-human/full-body-calibration.png).
