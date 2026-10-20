# Menu inicial e preparação da partida

## Implementado

Uma janela central com navegação interna, sem recarregamento ou modais sobrepostos: principal, offline, online, criar sala, entrar, lobby, tutorial, Como jogar e configurações. Formulários preservam valores durante a sessão; início de partida desmonta o menu. Voltar/Escape, labels, formulários com Enter, foco visível e movimento reduzido são suportados. Janela de 700 px nas telas normais, com rolagem interna; o guia pode expandir.

O fundo padrão é uma composição CSS de biblioteca. A imagem WebP/AVIF é opcional; instruções em `public/menu/README.md`.

## Offline

Nome obrigatório com trim e limite de 24 caracteres; avatars existentes; 2/3/4 jogadores incluindo o humano. Dificuldades reais preservadas: Fácil (`easy`), Difícil (`hard`), Impossível (`impossible`). Não existe dificuldade média no motor atual.

Começar desmonta o menu e exibe loading. A mesa é preparada com os assentos selecionados e mãos vazias usando uma prévia de apresentação; o GameState da partida só é iniciado pelo `actions.startGame` existente após a preparação e o fade. A distribuição e a compra automática inicial continuam intactas.

## Loading e divisão de código

Antes de começar: React, menu/CSS/logo, código atual de regras e clientes Firebase já importados pela arquitetura existente. Não há Canvas, Three.js, personagens, Rapier ou WASM ativos no menu.

Depois de começar, quatro etapas reais:

1. Importação dinâmica de `GameTable3D` e dependências da cena/personagens procedurais.
2. Importação e inicialização do Rapier/WASM existente.
3. Carregamento/decodificação das imagens essenciais: cartas, logo e avatars. O cache do navegador atende a mão HTML e as texturas Three.
4. Montagem da cena sob loading, resolução de Suspense/física/texturas e compilação dos materiais com `compileAsync`.

Somente após essas etapas ocorre o fade de 220 ms. Esse tempo é transição visual, não progresso fictício. O cronômetro local é ativado depois da preparação. Os personagens e o cenário atuais são procedurais; não há GLB ou arquivos de cenário adicionais a baixar.

Cancelamento aborta a preparação de imagens, ignora conclusões obsoletas e desmonta a cena; erros de imagens têm recuperação na própria tela. Imports de módulos já concluídos permanecem no cache do navegador, mas Canvas/loop/física deixam de rodar ao sair.

## Online

Criar sala conecta ao `createRoom` existente, com título, nome, capacidade e metadado `visibility: public`. Lobby mostra código copiável, jogadores, vagas, botão de bot para anfitrião e condição existente de no mínimo dois participantes para começar. Entrada mantém códigos de **4 caracteres**, conforme o serviço real. Erros aparecem na janela.

Compatibilidade com documentos antigos preservada: nome e visibilidade são opcionais. Corrigida a verificação de sala cheia que considerava um visitante ainda ausente como já conectado. Erros de assinatura Firestore agora têm callback para a interface.

No online, início/distribuição continuam autoritativos no serviço existente; cada cliente usa loading antes de revelar a mesa. Não foi criado protocolo para aguardar o preload de todos os participantes.

### Limites explícitos

- **Salas privadas/senhas não estão disponíveis** no backend atual. A opção mostra esse estado e impede criação privada; o serviço também rejeita essa solicitação. Nenhuma senha é gravada ou comparada apenas no cliente. Implementação completa requer admissão validada no servidor/regras Firebase e proteção dos documentos. Não foram criadas ou implantadas regras de segurança sem a configuração existente.
- **Descoberta pública**: seção de UI preparada, sem consultas abertas a documentos de partidas. Próxima etapa: índice público com metadados mínimos e regras que não exponham mãos/decks.
- **Tutorial**: introdução e estado de navegação preparados; botão identificado e desativado com “em breve”. Partida guiada não faz parte desta etapa.
- Não foi executado teste contra o Firebase de produção. Serviço foi testado com Firestore simulado, e UI online com substituto do serviço; isso não comprova permissões/regras implantadas.

## Como jogar

Sete seções expansíveis e detalhes dos efeitos reutilizam as chaves `rules.*` do componente de regras existente, sem criar regras novas. Inconsistência preexistente identificada: o texto de fim de turno diz que só se passa pelo botão/efeito, mas a apresentação 3D também tem expiração automática do cronômetro em fases permitidas. Também há texto antigo de preparação no singular “o bot”, embora o jogo aceite até três bots. O motor e a fonte original desses textos não foram alterados.

## Arquivos

Criados em `src/components/menu`: `MainMenu.tsx`, `MenuShell.tsx`, `SetupFields.tsx`, `OnlineViews.tsx`, `HowToPlay.tsx`, `LoadingScreen.tsx`, `preloadGame.ts`, `menu.css`. Criado `src/three/SceneReady.tsx`.

Alterados: `src/App.tsx`, `src/components/table/GamePresentation.tsx`, `src/three/GameTable3D.tsx`, `src/three/GameScene.tsx`, `src/services/roomService.js` e sua declaração `.d.ts`. Na cena, as mudanças limitam-se ao sinal de prontidão. Regras, mãos, cartas, animação de dados, DiceZone, biblioteca, personagens e câmera preservados.

Verificações reproduzíveis em `artifacts/menu-check.mjs`, `menu-online-check.mjs`, `menu-loading-check.mjs` e `menu-room-service.test.mjs`; capturas `artifacts/menu-*.png`.

## Validação

- Build de produção e ESLint dos arquivos envolvidos.
- Navegação, validação de nome/código, preservação de formulário, tutorial, guia, responsividade em 390/768 px e ausência de Canvas/requests de Three/Rapier antes de começar.
- Offline real: 2/Fácil, 3/Difícil e 4/Impossível, loading, nome normalizado, distribuição e primeira compra automática.
- Online simulado: sala pública, lobby, adicionar bot, elegibilidade de início, entrada válida, código inexistente e sala cheia.
- Quatro testes do serviço com transações Firestore simuladas, incluindo compatibilidade com documentos antigos e recusa explícita de sala privada.
- Cancelamento de loading, falha de imagem, recuperação com tentar novamente e lançamento D6+D10 físico completo após a entrada: aprovados no navegador.
- Os 14 testes existentes de geometria, leitura física, estados das mãos, 144 lançamentos em pares e reações dos personagens passaram.
- SHA-256 de 45 arquivos protegidos: apenas `GameScene.tsx` e `GameTable3D.tsx` diferem, pelos callbacks de prontidão. Os outros 43 permanecem idênticos à base.
