# HUD durante a partida

## Indicador de turno

O indicador antigo foi retirado da lateral na apresentação 3D. `TurnStatusBar` fica centralizado a 16 px do topo, com 420 px de largura e cerca de 58 px de altura em desktop. Em tablet a largura diminui; no mobile ocupa a largura disponível com margens de 12 px, numa segunda linha a 66 px do topo para não disputar espaço com engrenagem e menu.

Mostra avatar, nome, “Sua vez” para o jogador local ou “Turno atual” para os demais, cronômetro e barra. Nome/avatar recebem uma entrada curta quando muda a chave do turno. O componente não aparece durante estado ocioso, distribuição inicial ou partida finalizada, nem para participantes já classificados.

A captura em 1440×900 confirma que o indicador permanece acima do personagem superior, sem cobrir seu rosto. Câmera e personagens não foram deslocados.

## Fonte de tempo e alertas

O valor vem de `turnTimeRemaining`, já fornecido por `GamePresentation` a partir do `useTurnClock` existente. Esse hook não foi editado. Não existe outro timer para a barra.

A escala horizontal representa `tempo restante / 60`, com transição CSS linear de 1 segundo para suavizar as atualizações. Ao chegar a zero, a barra esvazia imediatamente, sem aguardar a transição. A chave do turno reinicia a barra sem arrastar o preenchimento anterior. O texto usa minutos e segundos.

- Acima de 15 s: violeta.
- Até 15 s: atenção em tom quente discreto.
- Até 5 s: cronômetro com pulsação suave e texto “Tempo acabando”, independente da percepção de cores.

`prefers-reduced-motion` desativa as animações. A barra tem semântica de progresso e valor acessível.

O sistema existente mantém contagem também nos turnos dos bots; por isso ela continua visível. A consequência de chegar a zero permanece a mesma: o hook chama `passTurn` uma vez para humanos nas fases já autorizadas; não acrescenta expiração para bots.

## Dicas contextuais

Os painéis fixos de dicas da apresentação 3D, incluindo a variante mobile, foram removidos. O texto é o mesmo `guidance` produzido por `useGame3DState`; não há outra implementação das regras de orientação.

O popover fica abaixo do indicador, sem ocupar espaço no layout. Abre no hover com atraso visual de 120 ms e fade curto, e fecha ao retirar o mouse do conjunto. O popover pode receber o ponteiro sem desaparecer no percurso. Por toque/clique, alterna entre aberto e fechado. Também abre pelo foco do teclado e pode ser dispensado com Escape. O botão informa `aria-expanded` e referencia o conteúdo associado.

“Ver regras” permanece na lateral junto da seleção de dados. No mobile, o acesso ao Registro foi apenas reposicionado para não ficar encoberto pelo indicador; conteúdo e comportamento do Registro não mudaram.

## Configurações e gráficos

O painel de configurações durante a partida recebeu acabamento roxo escuro, borda discreta, espaçamento e limite de altura com rolagem. Preserva volume, idioma, tela cheia e ações existentes da partida.

A opção gráfica saiu do canto inferior e passou para a seção “Gráficos”, com “Leve” e “Padrão”. `GraphicsSettings` e a cena leem a mesma preferência local usando `useSyncExternalStore`. A mudança continua alimentando o `lowQuality` já utilizado pelo renderizador, sem introduzir níveis ou recursos novos.

A preferência é salva em `localStorage`, na chave `carteado.graphics-quality`. Sem escolha anterior, permanece o padrão existente: modo leve em telas até 900 px. Se o armazenamento não estiver disponível, a escolha funciona em memória. Não existe sincronização dessa preferência pelo multiplayer.

As configurações do menu inicial não receberam a nova seção nem o estilo específico da partida.

## Arquivos

Criados:

- `src/components/hud/TurnStatusBar.tsx`
- `src/components/hud/GraphicsSettings.tsx`
- `src/components/hud/graphicsPreference.ts`
- `src/components/hud/hud.css`
- `artifacts/hud-harness.html`, `hud-harness.tsx`, `hud-check.mjs`, `hud-app-check.mjs`
- `HUD.md`

Alterados:

- `src/three/GameTable3D.tsx`: integra indicador, consome preferência gráfica e remove seletor inferior.
- `src/components/layout/SidePanelLeft.tsx`: variante compacta com engrenagem, dados e regras, preservando a apresentação clássica.
- `src/components/layout/SidePanelRight.tsx`: permite omitir somente a antiga dica mobile na apresentação 3D.
- `src/App.tsx`: seção gráfica e estilo do painel durante a partida; exporta o componente de configurações para a auditoria usar a implementação real.

Não foram editados cenário, modelos, câmera, iluminação, física, cartas, animações, regras, bots, ranking, tela final, menu inicial ou serviços multiplayer.

## Testes e capturas

`node artifacts/hud-check.mjs` aprovado:

- 60, 30, 15, 5, 1 e 0 segundos: valor, escala e nível visual.
- Hook real de tempo com relógio controlado no navegador: expiração humana uma vez, sem nova consequência para bot.
- Cinco situações de dicas: descarte inicial, seleção de dados, lançamento, carta compatível e ausência de carta jogável/passagem.
- Hover, saída do mouse e alternância por toque.
- Remoção dos painéis fixos e seletor inferior.
- Leve → Padrão e persistência após recarregar.

`node artifacts/hud-app-check.mjs` aprovado:

- Inicia uma partida pelo menu existente e abre as configurações pelo botão real.
- Confirma a mudança da flag de sombras do renderizador ao alternar Leve/Padrão.
- Confirma centralização, ausência de overflow horizontal em 390 px e indicador oculto durante distribuição/finalização.
- Captura configurações reais e cena mobile.

ESLint dos arquivos alterados e build de produção aprovados. O build mantém o aviso de tamanho dos chunks.

Capturas revisadas numa segunda passagem visual:

- [artifacts/hud-normal.png](artifacts/hud-normal.png) — 1440×900.
- [artifacts/hud-tip.png](artifacts/hud-tip.png) — 1440×900.
- [artifacts/hud-critical.png](artifacts/hud-critical.png) — 1440×900.
- [artifacts/hud-settings.png](artifacts/hud-settings.png) — 1440×900, aplicativo real.
- [artifacts/hud-mobile.png](artifacts/hud-mobile.png) — 390×844.

Os scripts usam Vite local e a instalação de Playwright de auditoria desta máquina. As capturas de limites de tempo usam valores controlados; a verificação de expiração executa o hook real.

## Pendências

Nenhuma pendência funcional identificada nos testes desta etapa. Touch foi verificado por emulação de navegador; avaliação em dispositivos físicos continua útil. A lógica online foi preservada e não recebeu alterações ou nova homologação de rede nesta tarefa.


## Revisão de 13/09/2026

A estrutura do HUD e os testes acima já existiam na pasta recebida. Nesta revisão foi criado `src/components/hud/GameSettingsModal.tsx` e foram alterados `src/App.tsx`, `src/components/hud/TurnStatusBar.tsx`, `src/components/hud/hud.css`, os scripts `artifacts/hud-check.mjs` e `artifacts/hud-app-check.mjs` e este documento.

O relógio e os arquivos de cena, câmera, personagens, física e regras não foram editados nesta revisão. Os testes foram ampliados para verificar travessia do ponteiro até a dica, fechamento com Escape/toque fora, contenção e retorno de foco do modal e acesso à confirmação de reiniciar.

O novo modal usa um diálogo nativo, com foco contido, Escape, fechamento pelo fundo e retorno de foco ao controle de origem. Durante a confirmação de reiniciar/sair, ele é desmontado para deixar a confirmação existente acessível. A dica permanece aberta ao mover o ponteiro para o popover; Escape também funciona quando ela foi aberta apenas por hover.
