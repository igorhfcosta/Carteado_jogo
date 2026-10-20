# Refino das mãos do jogador humano

Esta etapa preserva a implementação do Igor completo que já estava pendente na
branch `desenvolvimento`, sobre `1d399b7`. Não houve commit ou push.

## Arquivos desta etapa

- `src/three/human/humanSettings.ts`: parâmetros centralizados, abertura,
  interpolação e resets independentes.
- `src/three/human/HumanPlayer.tsx`: usa a velocidade configurável na interpolação.
- `src/three/human/HumanPlayerPanel.tsx`: subseção de calibração das mãos.
- `src/three/human/fullIgor.test.mjs`: limites, adaptação, resets e suavização.
- Este relatório.

Os três arquivos de integração já modificados antes desta etapa não receberam
novas alterações. O GLB, a geometria completa, os materiais e o solucionador de
braços conectados permanecem preservados.

## Abertura e valores padrão

A medida continua vindo dos limites reais das cartas HTML, com o recorte do
contêiner quando há rolagem. Não há medição de layout por frame.

Para `R = clamp(min(larguraDaTela / 1024, alturaDaTela / 540), 0,58, 1)`,
a distância proposta é:

`70 × R + max(0, larguraVisível − larguraDaCarta) × 0,72 + max(0, quantidade − 1) × 2 × R`.

A intensidade da adaptação interpola essa proposta a partir da distância base.
O resultado é limitado entre `80 × R` e `500 × R` pixels. O fator responsivo
fica estável ao adicionar cartas na mesma resolução: a redução individual das
cartas no modo denso não reduz também o alcance dos braços. Limites invertidos no
painel são ordenados automaticamente. Cada apoio fica, no máximo, a 46% da
largura visível de distância do centro, antes dos ajustes manuais. Isso evita
que a contagem de cartas ocultas empurre as mãos para fora de um leque recortado.

O máximo anterior era 420 pixels de referência. Leques largos agora permitem
até 500. A largura é a contribuição principal; a quantidade tem peso secundário.
Com a adaptação desligada, usa-se a distância base sujeita aos mesmos limites.

A suavização exponencial usa velocidade padrão **12 por segundo**, limitada a
50 ms por atualização. Zero significa aplicação imediata; movimento reduzido
também aplica diretamente. A pose para de ser resolvida ao estabilizar.

Demais padrões: abertura multiplicativa 1; abertura adicional 0; intensidade 1;
altura, avanço, compensação dos cotovelos, inclinação, offsets e rotações
manuais iguais a zero. A escala global permanece 1.

## Rig Debug

Abra **Jogador humano 3D → Ajuste das mãos do jogador**.

- Adaptação automática, distância base, fatores por largura e quantidade,
  limites mínimo/máximo e velocidade da interpolação.
- Offsets X/Y/Z e rotações X/Y/Z independentes para cada mão.
- Abertura multiplicativa e adicional, intensidade, altura, avanço/recuo,
  compensação global da pose pelos cotovelos e inclinação das mãos.
- Reset de todos os ajustes das mãos, somente offsets, somente rotações e
  restauração do preset padrão. O reset das mãos preserva transformação global
  e opções de inspeção; os resets parciais preservam os demais ajustes.
- A ativação do Igor humano permite comparar ligado/desligado. Os controles
  anteriores de transformação, inspeção do corpo e ombros/cotovelos continuam.

Os ajustes são temporários na apresentação atual. Não há persistência em disco
ou alteração dos personagens sentados. Os controles continuam exclusivos de DEV.

## Verificação

- Build de produção aprovado; o projeto conserva os chunks grandes já
  conhecidos. Os controles de calibração não entram na versão pública.
- Lint dos arquivos do humano e das três integrações aprovado.
- O lint global mantém dois erros e um aviso anteriores em
  `src/components/table/GameTable.tsx` e `TableCenter.tsx`, que não foram alterados.
- Suíte de código em `src`: 114 testes aprovados. Após estabilizar o fator
  responsivo, os cinco testes específicos do humano foram executados novamente
  e passaram, incluindo o GLB real, integridade do rig e enquadramento.
- Controles no navegador: distância base, fatores, limites, suavização,
  compensação geral e os seis ajustes de cada mão; resets independentes,
  restauração do preset, adaptação ligada/desligada e comparação de visibilidade.
- Reordenação real por teclado e arraste, seleção, zero cartas e movimento
  reduzido passaram. A pose-base do Igor sentado e a posição da câmera se mantêm.
- Entrada pela interface normal, descarte humano, escolha de D4/D6 e lançamento
  físico com resultado visível passaram. O fluxo existente dos bots executou
  compra/descarte, avanço de turno, vitória oficial e reinício.
- Console sem erros nos fluxos funcionais. O Igor continua sendo solicitado uma
  única vez e reutilizado pelos dois usos.
- Ativar/desativar o humano mantém a diferença de um draw call e 227.444
  triângulos. Nenhuma nova malha, textura ou instância de renderer foi adicionada.

Evidências e scripts reproduzíveis ficam em `artifacts/human-spread/`, ignorado
pelo Git. As capturas incluem desktop, tablet e celular horizontal com 3, 5, 7,
9, 11, 13 e 22 cartas. As verificações usam a geometria integral e também
inspecionam a posição do corpo em relação à câmera real.

A rodada final do navegador passou em **52 verificações**: 49 composições
(1920×1080, 1366×768, 1024×768, 1180×820, 844×390, 800×360 e 915×412), mais
controles/custo de renderização, interação com cartas e zero cartas/movimento
reduzido/cache/console. O arquivo `browser-results.json` contém essa rodada final.
Os scripts passaram a aguardar a atualização observável do React antes de ler
sliders e contagens, evitando a corrida encontrada nas tentativas iniciais.

Em 1366×768, a distância projetada entre os punhos foi aproximadamente 181 px
com 3 cartas, 410 px com 7, 456 px com 13 e 480 px com 22. Nos celulares menores,
o teto responsivo é alcançado mais cedo; o alcance real pode ficar abaixo do
alvo e variar um pouco conforme a altura do leque. Não se força o esqueleto para
atingir posições impossíveis.

## Limites

O alcance físico do esqueleto é preservado: alvos manuais extremos podem não ser
atingidos. Não são esticados ossos nem deslocadas suas raízes. As cartas HTML
permanecem sobre a camada 3D, legíveis e clicáveis; não há preensão física nem
oclusão dos dedos sobre elas.

Não há benchmark em aparelhos físicos ou garantia de FPS para todos os celulares.
Não foi aberta uma sessão multiplayer real nesta etapa.

## Git

Branch `desenvolvimento`, sem commit/push. Estado final verificado desta etapa:

```text
 M src/three/GameScene.tsx
 M src/three/GameTable3D.tsx
 M src/three/rig/RigExperiment.tsx
?? IGOR-HUMANO-COMPLETO.md
?? REFINO-MAOS-HUMANAS.md
?? src/three/human/
```

Os três arquivos existentes modificados, o relatório anterior e o diretório do
humano já estavam pendentes antes do refino. Nenhum arquivo existente foi
removido. `git diff --check` passou.
