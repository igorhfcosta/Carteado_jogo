# Lançamento com a mão direita atual

A mão contínua de repouso agora executa uma sequência visual de 1,70 s. A esquerda conserva sua posição. A geometria, material e pose de repouso anteriores são reutilizados, sem dedos físicos, IK, modelos ou dependências novos.

## Sequência

- `rest`: nenhum dado visível antes do clique.
- `open` / `grabDice`: preparação; os dois dados selecionados aparecem no anchor aos 0,24 s.
- `holdingDice`: a mão sustenta o par.
- `throwPreparation`: recuo discreto.
- `throwRelease`: avanço para a DiceZone; soltura aos 1,08 s.
- `followThrough`: continuação curta até 1,28 s.
- `returnToRest`: retorno suave, encerrado aos 1,70 s.

Os estados pertencem somente à apresentação. A mão se orienta com a palma para cima e aproxima-se da mesa; sua escala é interpolada durante o gesto e restaurada no repouso. O `DiceGripAnchor` é filho da mão direita, com compensação de escala para manter o tamanho real dos dados. A compensação de orientação coincide, no release, com as transformações canônicas de `getHandDiceRelease`.

No release, o par temporário é ocultado imediatamente e `onRelease` recebe uma única chamada por pedido. O fluxo existente monta os rigid bodies nas mesmas posições e orientações; impulso, torque, leitura das faces, resolução da Promise e remoção continuam sendo responsabilidade da implementação existente. A mão deixa de controlar os dados nesse ponto.

Não há timers novos. Pedido cancelado/oculto limpa a sequência e restaura o repouso; desmontagem remove o anchor. As travas existentes contra duplicação e pedidos obsoletos foram preservadas. Bots continuam usando sua rolagem física sem gesto local.

## Código alterado

- `src/three/firstPerson/FirstPersonRig.tsx`: coordena a animação usando a mão atual; a implementação antiga de malha segmentada continua inativa.
- `src/three/firstPerson/RestHands.tsx`: permite animar a direita após calcular a pose original e incluir o anchor como filho.

Também foram acrescentados capturas e verificações em `artifacts`, sem dependências de produção.

## Validação

- Build de produção aprovada; aviso existente de chunks grandes.
- ESLint dos dois arquivos de produção alterados aprovado.
- Comparação SHA-256: os 45 arquivos protegidos de cena, câmera, HUD, cartas, física, regras e personagens permanecem idênticos à base.
- 14 testes Node aprovados, incluindo geometria/leitura das faces, estados, correspondência grip/release, 72 lançamentos físicos padrão e 72 lançamentos a partir da mão.
- As seis combinações passaram no navegador com Rapier real: D4+D6, D4+D8, D4+D10, D6+D8, D6+D10, D8+D10.
- Verificados: apenas o par escolhido, ausência de corpos físicos durante a pegada, resultado/soma no motor, uma rolagem apesar de clique duplo, limites da DiceZone, remoção e retorno ao repouso.
- Cancelamento por reinício, desmontagem e mudança de turno; bot sem gesto local e nova rolagem humana após o bot.
- Layout sem overflow em 1024×768, 768×1024 e 390×844.
- Capturas por estado em desktop e celular, com inspeção visual da pegada e do follow-through; ambas as execuções também chegaram ao resultado físico.

A pegada é estilizada e aproximada, conforme o escopo; não há fechamento individual de dedos.
