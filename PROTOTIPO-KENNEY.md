# Protótipo de personagem Kenney articulado

> Registro histórico: integração experimental revertida a pedido do usuário. Os controles e arquivos de código descritos abaixo foram removidos; os avatares originais voltaram a ser o único caminho da cena. Os assets fornecidos em `public/models/kenney/` e as evidências históricas foram preservados. As instruções abaixo documentam o teste anterior e não descrevem a versão atual.

## Como testar

Entre em uma partida no modo 3D e abra a engrenagem de configurações. Em **Personagem experimental**, ative **Testar humano Kenney em um assento**. Apenas o primeiro adversário na ordem visual recebe o modelo novo. Desative a opção para restaurar o original. A segunda opção liga/desliga o idle adaptado.

O padrão continua sendo o personagem procedural. A preferência é local, em memória, não é enviada ao multiplayer e volta ao padrão ao recarregar a página. O protótipo também pode ser usado com as qualidades Leve e Padrão. O personagem não substitui o retrato do jogador no HUD.

## Estrutura existente e integração

`PlayerSeat` mantém assento, cadeira, orientação, offset e etiqueta. `PlayerAvatar` continua exportando `ReferenceAvatar`, cujos pivôs são animados por `CharacterAnimator` e pelos eventos de `characterAnimations`. Nenhum desses modelos ou controladores foi removido.

O caminho experimental é isolado por `ExperimentalAvatar`, com importação dinâmica, Suspense local e ErrorBoundary local. Enquanto carrega ou se o FBX falhar, mostra o original sem ocultar mesa, biblioteca ou outros jogadores. O teste de navegador confirmou que os três assets Kenney não são requisitados antes da ativação.

O avatar experimental mantém o nome `avatar-ID`, o `CardFanAnchor` e `OpponentHand`. As cartas continuam exibindo apenas versos e contagem, sem receber faces privadas dos adversários. O leque acompanha o ponto médio entre as mãos, e a animação existente de compra/descarte encontra a mesma âncora. O novo modelo executa apenas a pose sentada e o idle: gestos e reações próprios dele ainda serão produzidos. As animações procedurais dos demais avatares permanecem em uso.

## Arquivos e compatibilidade

Os caminhos reais do pacote diferem da descrição inicial e são sensíveis a maiúsculas em servidores Linux:

| Asset | Resultado da inspeção |
| --- | --- |
| `public/models/kenney/model/characterMedium.fbx` | 167.212 bytes; uma SkinnedMesh, 4.812 vértices armazenados, UVs e pesos |
| Rig | 58 objetos Bone na hierarquia, incluindo auxiliares e terminações; 45 referências na Skeleton da malha |
| `animation/idle.fbx` | `Root\|Idle`, duração 1,067 s; 138 tracks |
| `animation/jump.fbx` | `Root\|Jump`, duração 0,5 s; 138 tracks |
| `animation/run.fbx` | `Root\|Run`, duração 0,667 s; 138 tracks |
| Todos os arquivos de animação | Incluem também `Root\|0.Targeting Pose`, que não deve ser escolhido como animação |
| `skins/humanMaleA.png` | Atlas humano masculino, 256×256; textura escolhida no protótipo |
| `skins/humanFemaleA.png` | Atlas humano feminino; disponível, não utilizado neste protótipo |
| `skins/zombieMaleA.png`, `skins/zombieFemaleA.png` | Variantes zumbis, não utilizadas |

As quatro imagens são atlas alternativos para as UVs do corpo, não mapas separados de cabeça, roupa ou normal. A textura escolhida é aplicada explicitamente ao material `skin` via MeshStandardMaterial, em sRGB, rugosidade 0,85 e metalness zero. A revisão visual confirmou rosto, cabelo, camiseta, jeans e tênis nos lugares esperados. As outras skins não foram avaliadas visualmente neste trabalho.

Todos os alvos das tracks dos três FBXs existem no modelo: não foi necessário renomear ossos ou fazer retargeting. O modelo é clonado com SkeletonUtils para separar os ossos da instância do asset em cache. O AnimationMixer pertence apenas à instância; não há atualizações de estado React a cada frame. Materiais e recursos da Skeleton da instância têm cleanup; geometria e textura carregadas permanecem compartilhadas no cache.

Referências oficiais usadas: [FBXLoader](https://threejs.org/docs/pages/FBXLoader.html), [SkeletonUtils.clone](https://threejs.org/docs/pages/module-SkeletonUtils), [sistema de animações](https://threejs.org/manual/pages/animation-system.html).

## Decisão sobre GLB

O protótipo usa FBX diretamente. O loader já está no Three instalado e o modelo/idle carregaram sem avisos de binding. A geometria é pequena e há apenas uma instância experimental. Não foi acrescentada ferramenta de conversão nem alterado o pacote original.

GLB pode ser útil na etapa de produção para empacotar modelo, textura e clipes sentados, retirar tracks auxiliares e medir redução de tráfego/tempo de parse. Ainda não foi produzido um GLB nem medido um ganho que justificasse a conversão nesta etapa. O FBXLoader fica no chunk experimental carregado sob demanda.

## Pose sentada e idle

- Escala uniforme adicional: 0,0075, mantendo os transforms importados; o grupo do assento já usa escala 1,18.
- Modelo orientado para +Z, como os avatares existentes; a rotação final pertence ao assento.
- Quadril centralizado e posicionado em Y = -0,35 nas coordenadas do avatar.
- Coxas para frente, canelas para baixo, pés ajustados conforme o eixo tornozelo/dedos do rig; ombros/cotovelos reorientados para aproximar as mãos do leque.
- Apenas rotações articulares são alteradas. Nenhum osso é alongado, nenhuma escala não uniforme é aplicada e pesos/bind matrices não são reescritos.
- O idle original anima também controles, quadril, pernas e braços de um personagem em pé. O clipe experimental copia somente as rotações de Spine, Chest, UpperChest, Neck e Head. O clipe fonte fica intacto.
- `jump` e `run` foram inspecionados quanto aos alvos do rig, mas não são reproduzidos à mesa.

A revisão em frente, perfil, três quartos e costas não encontrou explosões da malha. Há limites visuais claros: pernas curtas deixam os pés sem contato com o chão da cadeira atual; a pegada ainda não articula os dedos individualmente em torno das cartas; a textura de 256×256 perde definição nos close-ups. A pose é uma prova funcional, não uma animação sentada final. Ajustar cadeira/apoio e criar uma pegada autoral é preferível a alongar ossos ou deformar a malha. Não foram feitas essas mudanças estruturais.

## Validação

- Build TypeScript/Vite aprovado. Permanecem avisos de chunks grandes/tempo de plugins.
- ESLint dos oito arquivos de código de produção alterados/adicionados: aprovado.
- `npm.cmd run lint` completo: dois erros `react-hooks/set-state-in-effect` em `src/components/table/GameTable.tsx:234` e `TableCenter.tsx:48`, além de um aviso de dependência em `GameTable.tsx:389`. São arquivos não alterados nesta etapa; log em `artifacts/kenney-prototype/lint-all.log`. O lint global não está aprovado.
- 38 testes locais aprovados: física, zona dos dados, liberação, personagens, colocações, resultados e três testes novos do rig Kenney. Incluem 144 lançamentos de pares com Rapier real.
- 17 testes do servidor online aprovados (`npm.cmd run test:online`).
- Testes novos: alvos de todas as tracks compatíveis, UV/skinning presentes, atlas 256×256, clonagem independente, comprimentos e escalas de ossos preservados, pernas sentadas, quadril/pés fixos durante 120 frames do idle e bounds da malha finitos.
- Edge headless/WebGL: 1440×900 e 390×844, um único assento Kenney, demais avatares originais, idle móvel com quadril fixo, alternância repetida, âncora das cartas, compra/descarte, rolagem física e controles reais de configurações. Sem erros JavaScript ou avisos de alvos de animação ausentes nesses cenários.
- Falha de download do FBX induzida: avatar original e base da cena preservados.
- Quatro vistas isoladas da pose sentada, também com StrictMode. Capturas e JSON em `artifacts/kenney-prototype/`.

Não houve teste em celular físico nem partida online conectada a um servidor nesta etapa; os testes online executados são os automatizados do servidor. O teste de importação não equivale a uma revisão visual de jump/run ou de todas as skins.

## Animações específicas para o jogo de cartas

Ordem sugerida para a próxima etapa:

1. **Idle sentado autoral**: respiração discreta, base estável, variantes de olhar para mesa, mão e jogador ativo; transições suaves entre os alvos.
2. **Segurar e reorganizar o leque**: punhos e dedos ajustados às cartas, sem atravessar as faces; pose de uma mão livre para interagir.
3. **Receber/comprar carta**: alcançar o baralho, pegar, trazer e inserir no leque, com marcadores de contato sincronizados ao CardMotion.
4. **Selecionar e descartar**: retirar uma carta do leque, levar ao descarte, soltar e retornar; preservar a carta como objeto único durante a transferência.
5. **Usar carta de efeito**: apresentar a carta e recolher o braço, sincronizado à apresentação existente.
6. **Acompanhar dados e passar turno**: olhar e pequenos gestos sentados; manter o lançamento limpo atual, sem reintroduzir mãos soltas.
7. **Reações curtas**: jogada possível, surpresa, frustração, vitória e encerramento; uma reação por evento, voltando à pose sentada.

Cada clipe deve ser criado sobre o mesmo rig, sem deslocamento global e com mãos compatíveis com o leque. Marcadores visuais de pegar/soltar não devem decidir resultados nem despachar ações de jogo. Jump/run não substituem essas animações.

## Arquivos de produção

Modificados: `src/three/GameScene.tsx`, `src/three/players/PlayerSeat.tsx`, `src/components/hud/GraphicsSettings.tsx`.

Adicionados: `src/three/players/KenneyAvatar.tsx`, `ExperimentalAvatar.tsx`, `kenneyPose.ts`, `kenneyPreference.ts`, `kenneyPose.test.mjs` e `src/components/hud/KenneySettings.tsx`.

Ferramentas de validação adicionadas: `artifacts/kenney-inspect.mjs`, `kenney-check.mjs`, `kenney-view.html`, `kenney-view.tsx`, `kenney-view-check.mjs`, JSONs e capturas. Este relatório também é novo. O build atualiza `dist/`; o teste online executa o build existente das functions.
