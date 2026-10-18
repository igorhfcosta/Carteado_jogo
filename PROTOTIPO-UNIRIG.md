# Protótipo UniRig dentro do Carteado

> A [Etapa 4](artifacts/rig-debug/etapa-4-relatorio.md) refina cotovelos/punhos e acrescenta âncoras locais das duas mãos, baseadas na palma, com eixos e calibração visual no Rig Debug. As configurações atuais ficam em `characterRegistry.ts`; o restante deste documento registra o histórico do protótipo.

> Estado atual: a [Etapa 3](artifacts/rig-debug/etapa-3-relatorio.md) restaura os braços próximos da mesa, remove o controlador de recuo/descida e centraliza modelos, perfis e ancoragens em `src/three/players/characterRegistry.ts`. O GLB continua padrão; Rig Debug continua exclusivo de desenvolvimento. Os registros abaixo descrevem etapas anteriores.

> Registro da Etapa 1. Na Etapa 2, o GLB passou a ser o avatar padrão de todos os assentos visíveis, inclusive em produção; Rig Debug agora controla somente a depuração. Consulte o estado atual e a validação em [etapa-2-relatorio.md](artifacts/rig-debug/etapa-2-relatorio.md). As instruções de troca pelo personagem original abaixo são históricas: ele agora aparece apenas como fallback de carregamento/erro.

## Como testar

1. Execute `npm.cmd run dev` e entre em uma partida normal.
2. Clique em **Rig Debug**, perto das configurações. Somente o primeiro adversário visual passa a usar o GLB.
3. Ative **Mostrar ossos e articulações**. Selecione pela lista ou pelas esferas do esqueleto; o osso selecionado fica amarelo e recebe os eixos XYZ.
4. Use os controles de rotação, a oscilação suave ou os presets experimentais.
5. **Recolher painel** mantém o GLB ativo e libera a visão da mesa. **Painel** reabre os controles.
6. **Personagem original** permite comparar o mesmo assento. Clicar novamente em **Rig Debug** desativa o experimento e restaura o avatar original.

O parâmetro `?rigDebug=1` abre o experimento automaticamente no desenvolvimento. Ele não habilita nada no build de produção. Não foi criado outro visualizador, página de demonstração ou Canvas.

## Arquivo e inspeção

Foi utilizado `public/models/characters/meu-personagem.glb`, conforme confirmado pelo usuário. O nome `personagem_final_rigged.glb` não foi presumido nem criado como cópia.

- SHA-256: `6871e4a6c98f1fdca5df93223c57906229c39bb7dd2216446e9118c5a65e9e3c`.
- 2.672.980 bytes; uma malha com skinning; 10.417 vértices; 9.004 triângulos.
- 34 ossos, nomes `bone_0` a `bone_33`.
- Um material PBR, com cor e normal embutidas em JPEG; roughness 0,5, metallic 0, double-sided.
- Nenhum clipe de animação e nenhum sistema de expressões faciais identificado neste arquivo.

A identificação utilizou a hierarquia, as posições acumuladas de repouso e os vértices influenciados por cada osso. A pose original e os dados detalhados estão registrados em `artifacts/rig-debug/inspection.json`. Os ossos não foram renomeados.

## Mapa anatômico verificado

O modelo fornecido olha para +Z. X+ corresponde ao lado esquerdo anatômico; essa convenção foi conferida na orientação dos pés e na visualização dentro do jogo.

| Ossos | Região e interpretação |
|---|---|
| `bone_0` | Quadril e raiz do corpo; ramifica para o tronco e as duas pernas. |
| `bone_1`, `bone_2`, `bone_3` | Tronco inferior, médio e tórax/base dos ombros. |
| `bone_4` | Pescoço/base da cabeça; os pesos também abrangem parte da região inferior da cabeça. |
| `bone_5` | Cabeça. Possui 4.216 vértices com peso maior que 0,2; não possui filhos. |
| `bone_6`, `bone_7`, `bone_8`, `bone_9` | Ombro/clavícula, braço, cotovelo/antebraço e punho/mão esquerdos. |
| `bone_16`, `bone_17`, `bone_18`, `bone_19` | Cadeia correspondente do lado direito. |
| `bone_10`–`bone_12` e `bone_13`–`bone_15` | Duas cadeias digitais na mão esquerda, identificadas como A e B. |
| `bone_20`–`bone_22` e `bone_23`–`bone_25` | Duas cadeias digitais na mão direita, identificadas como A e B. |
| `bone_26`, `bone_27`, `bone_28`, `bone_29` | Coxa/quadril, joelho/canela, tornozelo/pé e extremidade do pé esquerdos. |
| `bone_30`, `bone_31`, `bone_32`, `bone_33` | Cadeia correspondente da perna direita. |

As cadeias digitais A/B são reais, mas não equivalem a cinco dedos controláveis separadamente. Não foram atribuídos nomes como indicador ou polegar sem evidência suficiente. O painel mostra os pais, filhos, posição de repouso e quantidade de vértices influenciados de todos os 34 ossos.

Se a hierarquia ou as coordenadas de referência do arquivo forem trocadas, os presets anatômicos são bloqueados. A ferramenta não aplica esse mapa cegamente a qualquer GLB com 34 ossos.

## Integração e movimentos

Os personagens existentes são `ReferenceAvatar`, reexportados por `PlayerAvatar`, dentro de `PlayerSeat`. Seus movimentos usam pivôs procedurais de `CharacterAnimator` e os eventos visuais de `characterAnimations`. Esses pivôs não são AnimationClips retargetáveis diretamente para um rig genérico.

A alternativa experimental foi adicionada no mesmo `PlayerSeat`. Ela reutiliza a cadeira e o `OpponentHand`, incluindo o `CardFanAnchor` usado pelas animações de distribuição, compra e descarte. O cartão experimental mostra somente o verso e não pertence à mão ou aos baralhos da partida.

O carregamento usa `useGLTF`; `SkeletonUtils.clone` cria um esqueleto independente. O cache, os materiais e as texturas originais permanecem compartilhados e não recebem alterações de depuração. A geometria, pesos, posições e escalas locais dos ossos não são modificados.

A adaptação usa escala **uniforme 3,7×** no contêiner do GLB, dentro do assento existente, que já possui escala 1,18. O quadril sentado é alinhado a aproximadamente `[0, -0.38, 0.02]` no espaço do avatar. Escala, orientação Y e altura adicional podem ser ajustadas no painel, sem deformar as proporções.

Foram preparados estes testes, sem ligação automática aos eventos de jogo:

- **Pose original:** restaura exatamente os quaternions importados; apresentação em pé sobre o piso.
- **Sentado:** coxas orientadas para a frente, canelas para baixo e pés preservando sua direção original; braços baixos.
- **Mãos próximas à mesa:** braços e antebraços aproximam as mãos do tampo e do leque existente.
- **Levantar braço direito:** gesto moderado próximo à altura da cabeça, mantendo o outro braço na mesa.
- **Alcançar cartão:** pequena inclinação do tronco e extensão do braço até a região de um cartão de teste.
- **Segurar cartão:** punho orientado, flexão parcial das duas cadeias digitais e cartão preso à hierarquia da mão direita. É uma demonstração de vínculo e alinhamento, ainda sem pinça natural validada para cada dedo.

As transições usam slerp e smoothstep de 0,7 s, partindo da orientação atual. Ao terminar, os valores-alvo são copiados exatamente, inclusive na restauração. A oscilação manual é de ±8° no X local. A preferência de movimento reduzido, lida ao carregar o experimento, remove a interpolação e a oscilação. Não há atualizações de estado React por frame.

## Limitações observadas e próximos ajustes

- Sentar, orientar a cabeça, mover os braços e retornar à pose original funcionaram na partida real. A integração inicial é visualmente utilizável para estudar o rig.
- Alcançar é um gesto aproximado: ainda não há IK, restrição de alcance, colisão de membros ou contato exato com o tampo. O protótipo não promete contato físico com cartas reais.
- Segurar uma carta ainda precisa de ajuste de punho, dedos e ponto de contato. O vínculo à mão funciona, mas as duas cadeias digitais não permitem reproduzir cinco dedos independentes. Não deve ser tratado como animação final de preensão.
- Limites articulares e correções de deformação ainda precisam ser definidos. Rotações manuais extremas podem deformar ombros, pescoço e quadris; os sliders são deliberadamente ferramentas de diagnóstico.
- Não existem clipes de idle, compra, descarte, lançamento ou reações no GLB. A associação dos eventos do jogo ao novo rig ficou para uma etapa posterior, após aprovação visual.
- Os testes móveis usaram viewport no Edge automatizado. Não houve medição de FPS, temperatura ou memória em celular físico. As texturas originais foram preservadas; otimização de resolução/compressão pode ser avaliada posteriormente.

## Produção e desempenho

- A entrada para o experimento fica atrás de `import.meta.env.DEV` e usa import dinâmico.
- O build foi inspecionado: não contém `Rig Debug`, `rig-debug-panel`, `unirig-model` ou a URL do carregador experimental nos arquivos JS/CSS.
- A versão de produção foi executada com `?rigDebug=1`: sem painel, sem carregamento do personagem experimental e com os personagens originais.
- No desenvolvimento, com o modo desligado, o GLB não é solicitado. Há somente o Canvas já existente.
- A visualização do esqueleto só é montada quando solicitada: um conjunto instanciado de marcadores, linhas e os eixos do osso selecionado. Não foram adicionados iluminação, pós-processamento ou bibliotecas.
- Como qualquer arquivo de `public`, o GLB continua sendo copiado para `dist`; isso não ativa o painel nem seu carregamento no jogo público.

## Arquivos alterados

Existentes, com alteração localizada:

- `src/three/GameScene.tsx`: seleciona somente o primeiro adversário visual para a alternativa DEV.
- `src/three/players/PlayerSeat.tsx`: ponto de alternância, carregamento dinâmico e fallback para o avatar original.

Novos:

- `src/three/rig/RigExperiment.tsx`: controles e recuperação em caso de falha do GLB.
- `src/three/rig/RigModel.tsx`: clone, posicionamento, interpolação e cartão de teste.
- `src/three/rig/RigSkeleton.tsx`: desenho e seleção dos ossos no Canvas existente.
- `src/three/rig/rigProfile.ts`: mapa anatômico validado e poses experimentais.
- `src/three/rig/rig-debug.css`: estilos exclusivos da ferramenta DEV.
- `src/three/rig/rigProfile.test.mjs`: testes com os dados reais do GLB.
- `artifacts/rig-debug/`: inspeção, scripts, capturas e resultados dos testes.

A comparação de hashes confirmou que os demais arquivos preexistentes de `src` e o GLB não foram alterados. HUD, câmera, regras, dados, serviços Firebase e multiplayer permaneceram intactos.

## Validação

- Build de produção com TypeScript aprovado. Durante a implementação foi corrigida a tipagem de material único/array do `AxesHelper`; não restou erro de compilação. Permanece o aviso preexistente de chunks maiores que 500 kB do jogo/Rapier.
- ESLint dos módulos novos e dos dois componentes alterados.
- 23 testes aprovados: quatro do rig e 19 existentes de física, lançamentos e animações dos personagens.
- Navegador na partida real com quatro jogadores: uma substituição, outros dois avatares originais, 34 opções, clique no esqueleto, rotação da cabeça, seis presets, restauração contra o JSON real do GLB, materiais com cor/normal, um Canvas, comparação com original e viewport móvel.
- Teste da produção e do desenvolvimento com modo inicialmente desligado; confirmação de carregamento sob demanda.
- Capturas e relatórios em `artifacts/rig-debug/`; `scope-results.json` registra a verificação do escopo e do build público.

Comandos de verificação:

```text
npm.cmd run build
node node_modules/eslint/bin/eslint.js src/three/rig src/three/players/PlayerSeat.tsx src/three/GameScene.tsx
node --test src/three/rig/rigProfile.test.mjs src/three/players/characterAnimations.test.mjs src/three/dice/dicePhysics.test.mjs src/three/dice/diceZone.test.mjs src/three/firstPerson/handAnimationState.test.mjs src/three/firstPerson/handPhysics.test.mjs
node artifacts/rig-debug/browser-check.mjs
node artifacts/rig-debug/isolation-check.mjs
```

Os scripts de navegador usam o Edge/Playwright já disponíveis no ambiente. O teste de isolamento usa o servidor DEV na porta 5200 e o preview de produção na porta 5290; para repeti-lo, inicie `npm.cmd run preview -- --host 127.0.0.1 --port 5290 --strictPort` após o build. O preview temporário desta verificação foi encerrado ao concluir os testes. Nenhuma dependência foi instalada no projeto.
