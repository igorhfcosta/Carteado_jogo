# Correção local das mãos em repouso

## Alterações

Somente a apresentação das mãos foi alterada. O modelo segmentado anterior deixou de ser renderizado. Cada mão agora usa uma malha contínua com contorno arredondado, palma com volume, dedos próximos e levemente curvados e polegar integrado. O punho continua parcialmente para fora do enquadramento.

A animação anterior de pegar/lançar foi preservada no componente `FirstPersonDiceThrow`, mas não está ativa. `FirstPersonRig` apresenta somente `restLeft` e `restRight` e encaminha a solicitação de rolagem para o handoff físico já existente, sem a preparação animada. Nenhum arquivo de dados, física ou driver foi alterado.

## Arquivos de aplicação

- Criado: `src/three/firstPerson/RestHands.tsx`.
- Alterado: `src/three/firstPerson/FirstPersonRig.tsx`.

Os scripts de captura/verificação e seus resultados ficam em `artifacts/rest-hands-*`, fora do build da aplicação.

## Posição, escala e material

As poses acompanham a câmera existente; não alteram seu transform, target ou FOV.

| Parâmetro | Desktop/paisagem | Retrato |
| --- | --- | --- |
| Anchor esquerdo em NDC | (-0,53; -0,87) | (-0,69; -0,32) |
| Anchor direito em NDC | (+0,53; -0,87) | (+0,69; -0,32) |
| Escala uniforme | 0,57 | 0,49 |
| Distância do anchor à câmera | 6 unidades | 6 unidades |

NDC usa -1/+1 nas bordas da área 3D. Em desktop, os anchors ficam aproximadamente em 23,5% e 76,5% da largura, a 93,5% da altura. O modelo se prolonga abaixo deles, mantendo somente parte do punho visível.

Rotação local esquerda: (-0,48; +0,62; -0,22) radianos. Direita: (-0,55; -0,66; +0,26). As mãos se voltam discretamente para dentro.

Material compartilhado: `MeshStandardMaterial`, cor `#b2947e`, roughness 0,96, metalness 0. Usa a iluminação existente, sem luz adicional, textura ou brilho emissivo. Não projeta novas sombras; pode receber as existentes.

Não há idle animado. O ciclo de render somente mantém as poses alinhadas à câmera e à proporção da tela. São duas malhas, sem bones, IK ou física.

## Revisão e limites

A primeira captura foi revisada e recebeu uma segunda passagem para reduzir a aparência plana: volume na palma, curvatura dos dedos e ajuste de orientação/cor. A solução continua sendo uma aproximação estilizada simples, não um modelo anatômico final nem um GLB.

O cenário, câmera, mesa, adversários, cartas, HUD, decks, descarte, DiceZone e regras foram protegidos por comparação de hashes em `artifacts/rest-hands-protected-before.json` (45 arquivos, nenhuma diferença na conferência).

O primeiro roteiro pela interface demorou durante as capturas e atingiu a expiração normal do turno; não foi tratado como aprovação integral. A revisão final usa o harness da aplicação para capturar as mãos e conferir a rolagem sem depender desse cronômetro de navegação.

Captura final principal: `artifacts/rest-hands-final-4.png`. Demais resoluções e relatório: `artifacts/rest-hands-final-*.png` e `artifacts/rest-hands-review-results.json`.

Validação funcional: rolagem física D4+D10 resolvida em 3+3=6, remoção dos dados confirmada, cenas com 2/3/4 jogadores e resoluções 1440×900, 1024×768, 768×1024 e 390×844 verificadas. Nenhum erro JavaScript e nenhum transbordamento horizontal nos testes concluídos. Build e lint dos dois arquivos de aplicação aprovados; permanece o aviso já existente de tamanho dos bundles Three.js/Rapier.

Pendências: avaliação estética pelo usuário e, futuramente, eventual substituição por um GLB adequado. Sem manipulação de cartas, nova animação de lançamento, áudio ou outras funcionalidades nesta etapa.
