# Validação final — expressões, reações sociais e balões

**Aprovação posterior:** as 24 expressões de Igor, Ana e Rogério foram aprovadas definitivamente pelo usuário. A etapa seguinte trabalha exclusivamente nos diálogos; consulte [Personalidades e diálogos](RELATORIO-DIALOGOS-PERSONALIDADES.md). Os resultados abaixo documentam a rodada de validação anterior.

Atualizado em 21/10/2026. Esta rodada validou a implementação existente de Igor, Ana e Rogério. **Nenhum arquivo de execução do jogo nem textura foi alterado nesta rodada:** não foi reproduzido defeito nesses recursos que justificasse uma correção. Foram atualizados este relatório, as três comparações visuais e os roteiros/evidências locais em `artifacts/final/`.

Os modelos GLB originais foram preservados. As alterações de implementação que já estavam no workspace continuam presentes; nenhuma foi desfeita. Não houve commit nem push.

## Expressões e comparação visual

Foram renderizadas as oito expressões de cada personagem: Neutro, Feliz, Muito feliz, Pensativo, Confuso, Surpreso, Frustrado e Triste. Também foram exercitadas piscadas manuais e automáticas sobre as 24 seleções no jogo com Facial Debug, sem erros de textura ou JavaScript.

As comparações usam o GLB real, seu material original clonado e o mesmo `FacialController` com os recortes utilizados na partida. A câmera frontal e a iluminação são constantes entre as oito expressões; são imagens de inspeção, sem alterar a câmera do jogo.

- [Igor — oito expressões](docs/validacao-facial/igor-8-expressoes.png)
- [Ana — oito expressões](docs/validacao-facial/ana-8-expressoes.png)
- [Rogério — oito expressões](docs/validacao-facial/rogerio-8-expressoes.png)

**Inspeção técnica:** não observei costuras abertas, manchas de projeção, deformações da malha, pupilas deslocadas ou danos à boca nas imagens inspecionadas. As sobrancelhas de Rogério estão contínuas após a regeneração anterior, inclusive em Feliz, Confuso e Frustrado; não reapareceram os vazios alaranjados entre ilhas UV. Ana foi efetivamente renderizada e inspecionada nas oito expressões, inclusive Neutro.

O sorriso, os dentes e a geometria da boca permanecem originais. Triste conserva esse sorriso estrutural e comunica decepção pelos olhos e sobrancelhas. **As três pranchas, inclusive essa escolha, foram posteriormente aprovadas definitivamente pelo usuário.**

A verificação offline `compose_characters.py --verify` passou: derivados reproduzíveis, pixels protegidos preservados, 24 recortes de expressão e máscaras compatíveis com os atlas, e retângulos de amostragem correspondentes ao código. Neutro continua usando o mapa original do GLB.

## Balões: desktop, mobile e coordenadas

Foram executados **192 casos**: quatro viewports × partidas de 2/3/4 jogadores × personagens ocupados × duas mensagens × quatro posições. Tamanhos: desktop 1440×1000, celular em paisagem 844×390, tablet 768×1024 e celular em retrato 390×844. A matriz foi executada sem Facial Debug; os testes de posicionamento chamaram a API de apresentação existente, sem modificar o estado da partida.

Nos **136 casos visíveis**, os textos permaneceram horizontais e em uma linha, dentro da área visível, sem interseção com cronômetro/HUD, mão, dados, controles ou etiquetas dos jogadores medidas pelo roteiro. O balão também não capturou cliques. Nos outros **56 casos**, a apresentação foi ocultada pela orientação de tela ou por falta de posição segura; a expressão Feliz continuou selecionada. Não se força um balão sobre o HUD quando não há espaço.

A divergência anterior foi reproduzida ao trocar a emulação de desktop para celular sem recarregar: `clientWidth=844`, `innerWidth=1440`, `visualViewport.width=1440` e `visualViewport.scale≈0,5861`. Um retângulo CSS em x=1361 corresponde aproximadamente a x=798 na imagem de 844 pixels; compará-lo diretamente com 844 produzia uma conclusão incorreta. Na navegação já iniciada com emulação mobile, as medidas ficaram alinhadas e a escala foi 1. As verificações agora comparam coordenadas CSS entre si.

Também foi amostrado o redimensionamento desktop de 1440×1000 para 844×600 com um balão já visível no canto direito. Nenhuma amostra capturada ultrapassou a área visual; isso não garante todos os frames em todos os navegadores. Evidências: `artifacts/final/bubbles.json`, `resize-active.json`, `cycle.json` e capturas `bubble-*.png`.

## Reações durante partida real

Uma partida local de **quatro jogadores foi conduzida até o fim**, sem Facial Debug e no modo Leve: **45 turnos, 169 entradas de log e aproximadamente 507 segundos**. O roteiro utilizou as ações normais de selecionar cartas, escolher dados, rolar e confirmar a jogada. Não injetou mãos, resultados, classificação ou estados sociais; não encurtou temporizadores nem substituiu a física. Duas utilizações de Comprar carta numérica foram acionadas pela mesma API normal durante o acompanhamento.

| Evento real | Resultado confirmado |
| --- | --- |
| Início de turno e dados | Transições reais por escolha, rolagem física e resultado; atenção/Pensativo como estado base. Sem inferir emoção apenas de soma alta/baixa ou cartas ocultas. |
| Compra | Frustração discreta; expressão independente de balão. |
| Descarte | Feliz nos três personagens; Muito feliz em descarte múltiplo. |
| Cartas de efeito | Compra/revelação de efeito e perda de turno no log; Pensativo de Igor durante uso de efeito e reações às consequências públicas. |
| Ações dos adversários | Pensativo quando um adversário ficou perto de terminar; Frustrado após outro jogador vencer. |
| Vitória | Rogério em primeiro: Muito feliz e “Ganhei!”. A partida prosseguiu para outras posições. |
| Derrota/classificação | Igor em segundo e Ana em terceiro: Triste nas confirmações; quarto lugar automático do humano encerrou a partida. |

O registro posterior contém **58 conclusões de reação**, entre ações próprias e de adversários, e **sete balões**. Os intervalos entre os balões capturados foram 42,839; 56,136; 145,885; 84,961; 10,443 e 69,941 segundos. Nenhuma exceção JavaScript ou recurso HTTP com status de erro foi registrado nessa partida.

**Probabilidades e prioridades:** testes automatizados de fronteira confirmaram uma tentativa de 40% por evento para selecionar no máximo um observador e o limiar de 25% para balões expressivos. Essas chances não significam que exatamente 40%/25% dos eventos de uma partida curta produzirão apresentação: elegibilidade, repetição, prioridade e bloqueios também se aplicam. Sete balões não constituem validação estatística dessas frequências.

Os testes confirmaram bloqueio global de **dez segundos para balões comuns**, proteção contra repetição, concorrência entre personagens e expressão funcionando quando o balão é negado. A vitória é especial, de prioridade 3, e pode interromper um balão inferior e ultrapassar o intervalo comum; esse comportamento existente foi preservado. Prioridades inferiores não interrompem uma reação superior ativa.

**Confuso permanece manual. Não foi criado gatilho automático.** Surpreso foi validado visualmente e pelo controlador, mas não apareceu espontaneamente na partida completa observada. Cada subtipo de efeito não apareceu naturalmente nessa única partida; os cenários controlados cobrem consequências públicas adicionais. Vitória e derrota de cada personagem, em todas as posições possíveis, não foram repetidas em partidas completas.

Evidências: `artifacts/final/play-4.json`, `live-social.json`, `play-4.png` e `src/three/facial/social.test.mjs`.

## Funcionamento geral, memória e desempenho

- As 12 inicializações da matriz responsiva terminaram o carregamento e apresentaram a mesa e os personagens correspondentes a 2/3/4 jogadores, sem Facial Debug.
- A inicialização com `facialDebug=1` foi exercitada na validação das 24 expressões e piscadas dos três personagens.
- O **build de produção** abriu a mesa com 2/3/4 jogadores em primeiro plano e carregou as texturas dos personagens ocupados sem erros HTTP ou JavaScript. O painel de debug não apareceu mesmo com `facialDebug=1`.
- Retorno por Configurações, confirmação de saída e novas partidas de três e depois dois jogadores passaram sem recarregar. Ao sair, foram observados **pool facial=0, membros sociais=0 e balões=0**; as novas partidas registraram somente os personagens ocupados.
- Não foram conduzidas partidas de dois e três jogadores até a classificação final: nesses formatos foram validados inicialização, distribuição, apresentação, posicionamento e reinício. A execução completa de eventos até encerramento ocorreu com quatro jogadores.

Houve um timeout inicial de produção ao abrir o teste deliberadamente numa aba oculta: a preparação ficou esperando imagens, cujas respostas HTTP eram 200. Ao trazer a aba para primeiro plano, a preparação terminou imediatamente; as três repetições em primeiro plano passaram. Não foi aplicado temporizador, erro ignorado ou alteração no carregamento para contornar esse comportamento em segundo plano.

O cache facial da partida completa ficou limitado a **12 entradas compartilhadas**: três mapas por personagem, incluindo olhos fechados, mais uma máscara por personagem. Cada controlador apresentou no máximo quatro seleções carregadas contando Neutro. Os recortes mantêm a densidade original e usam aproximadamente 2,80 MiB (Igor), 7,09 MiB (Ana) e 6,26 MiB (Rogério) por textura RGBA com mipmaps. O máximo estimado desses recursos faciais para os três personagens é cerca de **64,6 MiB**, além dos recursos originais; não é uma medição da memória total da GPU. Abrir todas as expressões no debug aumenta temporariamente o cache selecionado.

Amostras de cinco segundos no Edge automatizado deste computador:

| Condição | Mediana por quadro | Percentil 95 | Heap JS observado |
| --- | --- | --- | --- |
| Leve, durante a partida | 16,8 ms | 50 ms | ~148 MiB |
| Leve, perto do encerramento | 33,2 ms | 33,8 ms | ~150 MiB |
| Padrão, início de outra partida com quatro jogadores | 50,2 ms | 83,3 ms | ~149 MiB |

São momentos diferentes, numa sessão automatizada com outras tarefas locais, não um benchmark comparativo isolado. Padrão mostrou custo maior nessa sessão. Não houve crescimento contínuo evidente do heap nas amostras, e a liberação das entradas faciais ao sair foi observada; isso não prova ausência de vazamento em sessões longas. **Desempenho em celular físico e orçamento de memória móvel continuam sem validação.**

## TypeScript, lint, testes e build

| Verificação | Resultado |
| --- | --- |
| TypeScript dos projetos app e node | Passou via `tsc -b`, antes do build. |
| Testes de rosto, reação, social, entrada, personagens e animação | **58 passaram, zero falhas, zero ignorados.** |
| Lint de `src/three/facial`, `GameScene.tsx` e `rig/RigModel.tsx` | Passou sem diagnósticos. |
| `npm.cmd run lint` geral | **Falhou: dois erros e um aviso fora do sistema facial/social.** |
| `npm.cmd run build` | Passou, com avisos de chunks grandes e tempo de plugins. |
| Verificação offline de atlas, máscaras e recortes | Passou. |
| Navegador de produção 2/3/4 jogadores | Passou em primeiro plano nas execuções finais. |

Erros gerais de lint: `src/components/table/GameTable.tsx:235` e `src/components/table/TableCenter.tsx:48` (`react-hooks/set-state-in-effect`). Aviso de dependência de hook: `GameTable.tsx:390`. Esses arquivos não foram alterados pela implementação facial e continuam sem modificações nesta rodada. Corrigi-los ampliaria o escopo solicitado.

Comandos executados:

```powershell
node --test src/three/facial/*.test.mjs src/three/SceneReady.test.mjs src/three/scenePreparation.test.mjs src/three/players/*.test.mjs src/three/rig/rigAnimation.test.mjs
npx.cmd eslint src/three/facial src/three/GameScene.tsx src/three/rig/RigModel.tsx
npm.cmd run lint
npm.cmd run build
python -B scripts/facial/compose_characters.py --verify
```

O verificador Python requer NumPy e Pillow; foram usados os pacotes já presentes em `%TEMP%/carteado-image-tools`, via `PYTHONPATH`. Não foram instaladas dependências no projeto nesta validação.

## Como conferir no navegador

1. Execute `npm.cmd run dev -- --host 127.0.0.1` e abra `http://127.0.0.1:5173/carteado-da-probabilidade/simulador.html?facialDebug=1`. Se a porta estiver ocupada, use a informada pelo Vite.
2. Inicie uma partida local com quatro jogadores. Abra Facial Debug, escolha a instância de cada personagem e percorra as oito expressões. Compare com as pranchas. Teste piscada manual e automática.
3. No painel, teste mensagens e posições. Configure a emulação **antes de recarregar**, especialmente para celular; teste 844×390, 768×1024 e 390×844. Em retrato estreito, respeite a orientação de tela existente. Confira cronômetro, HUD, cartas e controles.
4. Para eventos reais, feche o painel e mantenha reações automáticas ligadas, ou abra a URL sem `?facialDebug=1`. Faça compras, descartes e use efeitos permitidos pela partida. Balões são probabilísticos; ausência de balão não implica ausência de expressão.
5. Saia por Configurações → Sair do jogo → Sim, sair. Inicie partidas com três e dois jogadores. Acompanhe o fim do carregamento e os personagens ocupados.
6. Para produção, execute `npm.cmd run build` e `npm.cmd run preview -- --host 127.0.0.1`. Abra o endereço informado seguido de `/simulador.html` se ele já incluir a base `/carteado-da-probabilidade/`. Mantenha a aba em primeiro plano na conferência. O painel Facial Debug é exclusivo de desenvolvimento.

## Pendências e limites

A aprovação estética das 24 expressões já foi concedida. O lint geral desta rodada permaneceu reprovado pelos pontos externos descritos. Não foram executados testes em aparelho móvel físico, outros motores de navegador, sessões longas ou partidas multiplayer conectadas; nenhuma dessas situações foi declarada aprovada. Testes de integração online não foram executados nesta rodada, pois não houve alteração no multiplayer.

As falhas encontradas nos roteiros de captura/emulação foram corrigidas somente nas ferramentas locais de validação: captura antecipada do neutro de Ana, importação do renderizador de comparação e mistura de coordenadas CSS com pixels emulados. Elas não exigiram mudanças no jogo. Regras, bots, câmera, cenário, cartas, dados, física e multiplayer permanecem preservados.
