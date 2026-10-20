# Carteado da Probabilidade — segunda etapa 3D

## Atualização — três personagens das referências

Cada prancha foi interpretada como **uma identidade**, combinando frente, perfil, costas e pose sentada. Foram integrados três modelos procedurais cartoon, associados aos índices visuais dos adversários; nomes, perfis, decisões dos bots e estado de jogo permanecem os existentes.

| Identidade | Características combinadas |
| --- | --- |
| Bot 01 | Pele escura, afro preto volumoso, barba, camiseta roxa com espadas, relógio e tênis claros com roxo |
| Bot 02 | Pele marrom, cachos vinho, óculos com hastes, argolas, camiseta roxa com coração e acessórios correspondentes |
| Bot 03 | Pele morena, cabelo curto com mechas direcionadas, barba, camiseta azul-petróleo com losango e detalhes claros |

Os corpos incluem pernas dobradas e calçados para a pose sentada. Cabeça, tronco e braços têm grupos independentes para animação; respiração, piscadas e pequenas inclinações usam apenas estado visual. O contrato `AvatarAnimationState` e a montagem de `PlayerSeat` foram mantidos. As cadeiras e os leques de cartas existentes continuam integrados.

Novos arquivos: `src/three/players/ReferenceAvatar.tsx`, `CharacterHair.tsx` e `characterIdentity.ts`. `PlayerAvatar.tsx` conserva a cadeira e reexporta o novo personagem pelo contrato anterior. Nenhuma mudança em HUD, câmera, ambiente, regras, turnos, decks, descarte, DiceZone, driver ou motor de física nesta atualização.

As partes arredondadas compartilham uma geometria de baixa resolução. Cada cabelo usa um único lote de instâncias para os cachos/mechas, além do volume base. Não foram adicionadas texturas grandes, dependências ou modelos externos. São aproximações 3D estilizadas das referências, sem pretensão de reproduzir os renders de alta resolução. Não há esqueleto de animação completo nem animação de caminhada; a implementação atende à postura sentada do jogo.

Na galeria isolada, nove conjuntos personagem/cadeira (três vistas de cada identidade) renderizaram 185.664 triângulos: aproximadamente 20.600 por conjunto em média. Essa medição não inclui a mesa e não é um benchmark de FPS. O orçamento final ainda deve ser medido nos dispositivos de destino.

Verificação: build e lint dos componentes de jogadores aprovados; sete testes físicos preservados; partidas com 2/3/4 participantes, lançamento humano e do bot e quatro resoluções verificadas no navegador sem erros. Capturas em `artifacts/avatars-*`; `avatars-multiple-views.png` mostra frente, perfil e costas dos três modelos reais para inspeção. A galeria de revisão fica apenas em `artifacts/`, fora da experiência pública e do build de produção.

Cópia do avatar anterior em `.local-backup/pre-reference-avatars/PlayerAvatar.tsx`.

## Escopo entregue

Evolução da primeira implementação, preservando `GameState`, `useGame`, reducer, regras, `DiceRollDriver`, leitura das faces, Rapier, bots e Firebase. A apresentação pública passou a ser exclusivamente 3D. A mesa foi reorganizada, os dados ganharam um ciclo visual temporário e o ambiente foi substituído por uma biblioteca procedural.

Não há botão de modo clássico, seletor 2D/3D nem interpretação de `?modo=classic`. O componente antigo permanece como referência interna, sem rota pública. Falhas WebGL mostram uma mensagem de compatibilidade e **Tentar novamente**, remontando a cena com o estado da partida preservado.

## Câmera e composição

- Desktop 1440×900: `position = [0, 7.398, 10.8]`, `target = [0, 0.12, 0]`, FOV **44°**.
- Durante o lançamento e a breve exibição do resultado, o target converge suavemente para `[-0.28, 0.12, 0.1]`; depois retorna. Não há corte de câmera.
- Proporções intermediárias usam distância 12. Em retrato, distância `14 / sqrt(aspect)`, altura `distância × 0.685` e FOV **52°**. O aspect considera o espaço efetivo do canvas.
- A borda frontal continua visível. Cartas locais menores ocupam o primeiro plano, a mesa ocupa a região central e os adversários ficam à frente da biblioteca.

A linha horizontal decorativa do ambiente anterior foi removida com a substituição de `Environment`. O plano escuro do descarte vazio também foi removido: resta somente o contorno. Na segunda inspeção, a parede traseira foi ampliada para que sua borda superior não formasse uma faixa horizontal em retrato.

## DiceZone e layout

Configuração compartilhada em `src/three/dice/diceZone.ts`. Coordenadas mundiais, com a superfície da mesa em `y = 0`:

| Parâmetro | Valor |
| --- | --- |
| Limites X | −4.2 a −0.35 |
| Limites Z | −1.75 a 1.95 |
| Paredes invisíveis | quatro cuboides, espessura 0.12, altura 3.4 |
| Primeiro dado | `[-3.2, 1.15, 1.3]` |
| Segundo dado | `[-1.75, 1.3, 1.3]` |
| Deck numérico | `[1, 0.025, -0.85]` |
| Deck de efeitos | `[1, 0.025, 1.05]` |
| Descarte | `[3, 0.018, 0.25]` |

`getDiceReleaseTransform()` fornece a posição frontal de soltura e permite integrar uma mão animada futuramente. Impulso para frente, variação lateral moderada e torque iniciam o movimento. A mesma configuração alimenta lançamento, barreiras, detecção de escape e testes. Piso e borda física oval foram conservados.

Os decks e o descarte ficam à direita das barreiras. Não existe desenho, helper ou material visível para a DiceZone. A zona permanece no mesmo lugar com 2, 3 ou 4 participantes.

## Ciclo dos dados

`hidden → spawning → rolling → settling → resolved → removing → hidden`

Antes de clicar em **Rolar dados**, nenhum modelo de dado fica montado na cena. O HUD mantém os quatro ícones de seleção. Ao lançar, somente o par solicitado pelo driver é criado — para humanos e bots locais.

A física continua determinando o resultado. Após repouso e leitura válida, o driver resolve a Promise para o motor. Os modelos recebem um destaque discreto, permanecem por **1.5 segundo**, passam por **0.2 segundo** de remoção visual e são desmontados. A soma continua disponível no HUD enquanto necessária à fase de descarte e no registro da partida.

O lançamento preserva massa 0.12, atrito 0.85, restituição 0.28, CCD e amortecimento existentes. A verificação exige repouso sustentado; uma posição ilegível provoca novo lançamento físico, limitado a duas repetições. Não há escolha artificial de face nem sorteio paralelo. Falhas devolvem o controle ao fluxo de escolha de dados.

## Direção visual

- **Mesa:** feltro roxo escuro `#3e285e`, roughness alta, borda quase preta e detalhe violeta fino. Espessura e pedestal continuam em geometria 3D.
- **Biblioteca:** quatro estantes traseiras e duas laterais no modo Padrão; madeira escura, livros simples de tamanhos e cores sóbrias, duas luminárias, pequena placa com o logo existente, planta e globo estilizado.
- **Livros:** um `InstancedMesh` por estante, 420 livros no Padrão e 144 no Leve. Sem títulos inventados ou texturas externas.
- **Luz:** ambiente e hemisfério quentes, luz principal direcional de intensidade 2, uma luz âmbar para o ambiente e uma violeta discreta sobre o jogo. As luminárias usam emissive, sem gerar uma fonte de luz cada uma.
- **Assentos:** adversário superior diante do jogador; laterais girados para o centro. A segunda revisão afastou os laterais para `x = ±5.05`, `z = -0.7`, evitando torso apoiado dentro do feltro. Cabeça, cabelo, pescoço, torso, braços e cadeiras permanecem procedurais, com respiração e pequenos movimentos.
- **Cartas adversárias:** somente versos, leque reduzido, máximo de sete meshes e contador real da mão.
- **Cartas locais:** leque com rotação gradual, arco, hover moderado e seleção elevada. Até sete cartas usam tamanho normal; 8–10 diminuem; 11–14 diminuem e sobrepõem mais; 15+ permitem rolagem horizontal. Seleção, teclado e reordenação existentes foram preservados.
- **Decks:** pilhas com espessura proporcional à quantidade, textura real e rótulo/contador combinados. Descarte vazio tem contorno discreto e, ocupado, mostra as últimas cartas.
- **HUD:** painéis mais estreitos, ícones menores, registro com scroll, etiquetas compactas e indicador discreto de turno. Em celular o registro abre como overlay; em retrato as dicas ficam abaixo da mesa.

## Arquivos desta etapa

| Área | Arquivos |
| --- | --- |
| Apresentação única e recuperação | `src/components/table/GamePresentation.tsx`, `src/three/SceneErrorBoundary.tsx`, `src/three/text.ts` |
| Cena, câmera e HUD | `src/three/GameScene.tsx`, `GameCamera.tsx`, `GameTable3D.tsx`, `GameTable.tsx`, `game3d.css` |
| Ciclo e limites físicos | `src/three/hooks/usePhysicalDice.ts`, `src/three/dice/DicePhysics.tsx`, **novo** `diceZone.ts`, **novo** `diceZone.test.mjs` |
| Ambiente | `src/three/environment/Environment.tsx`, `Lighting.tsx`, **novos** `GameLibrary.tsx`, `Bookshelf.tsx`, `LibraryLamp.tsx` |
| Jogadores e mão | `src/three/utils/playerPositions.ts`, `src/three/players/PlayerAvatar.tsx`, `PlayerSeat.tsx`, `OpponentHand.tsx`, `src/components/players/PlayerHand.tsx` |
| Organização das cartas | **novo** `src/three/utils/tableLayout.ts`, `src/three/cards/CardDeck3D.tsx`, `DiscardPile3D.tsx`, `CardMotion.tsx` |
| Entrega | `IMPLEMENTACAO-3D.md`, build em `dist/`, verificações locais em `artifacts/` |

Não foram adicionadas dependências de execução, modelos GLB ou assets externos. A cópia anterior a esta etapa está em `.local-backup/pre-polish-2026-09-11T13-01-54-218Z/`.

## Execução

```powershell
npm.cmd run dev
```

Abra `/carteado-da-probabilidade/simulador.html` no endereço informado pelo Vite. Use **Jogar local**, escolha 2, 3 ou 4 jogadores e **Começar jogo**. Descarte uma carta numérica, selecione dois dados e lance.

```powershell
npm.cmd run build
npm.cmd run preview
node --test src/three/dice/dicePhysics.test.mjs src/three/dice/diceZone.test.mjs
```

## Desempenho e limites

Leve: DPR 1, sombras desativadas, quatro estantes com menos livros e sem estantes laterais. Padrão: DPR limitado a 1.5, sombra principal de 1024² e biblioteca completa. Sem bloom, SSAO, DOF, HDR grande ou reflexos em tempo real. Dados e seus recursos são desmontados após uso.

A cena e o Rapier continuam separados do carregamento inicial. A cena compilada tem aproximadamente 998 kB sem gzip e o Rapier 2.24 MB incluindo WASM. O aviso de chunks grandes permanece. Não há promessa de 60 FPS: ainda falta medir em hardware escolar real.

O Firebase e a autoridade de resultados online não foram alterados. A apresentação pública online também é 3D, mas sincronização de animações físicas entre clientes continua fora desta etapa; os resultados online permanecem os do serviço existente. Nenhuma sala real foi modificada durante a verificação.

## Verificação

- Build TypeScript/Vite aprovado.
- Sete testes físicos aprovados: geometria convexa e orientações dos quatro dados, rejeição de apoio em aresta, 64 lançamentos individuais e 72 lançamentos de pares (144 dados) dentro da DiceZone.
- O teste espacial verifica centros e vértices contra as quatro paredes a cada passo, sustentação sobre a mesa, repouso e leitura válida dentro do limite de tentativas. É um ensaio de robustez, não uma prova de equiprobabilidade.
- ESLint da camada alterada aprovado. O lint global conserva os **dois erros e dois avisos preexistentes** em `GameTable.tsx`, `TableCenter.tsx` e `useGame.ts`; não foram ocultados.
- Primeira inspeção do build no navegador: 2/3/4 jogadores, `?modo=classic` sem abrir interface antiga, mesa limpa, D4+D10 físicos, resultado e remoção; console sem erros. Layouts 1440×900, 1024×768, 768×1024 e 390×844 sem overflow horizontal.
- Capturas inspecionadas e segunda passagem aplicada: assentos laterais afastados, luz principal e livros suavizados, parede ampliada e layout de tablet ajustado.
- Verificação final do build: D4+D10 humanos, D10+D6 do bot, D6+D8 humanos, seleção por teclado, modal de regras, qualidade Leve e perda de WebGL induzida seguida de **Tentar novamente**. A mesma mão foi recuperada em 3D. Nenhum erro de console nos fluxos normais; o erro deliberado de perda de contexto foi tratado separadamente.

Os resultados finais de navegador e as capturas ficam em `artifacts/polish-*`. Essa pasta é local, ignorada no controle de versão e não entra no build.

## Próxima etapa

Medir desempenho nos computadores de destino e otimizar as imagens existentes, depois evoluir modelos/gestos e mãos 3D através dos contratos preservados. GLBs, mãos complexas, arraste de cartas no espaço 3D, áudio e sincronização física multiplayer não foram incluídos nesta etapa de polimento.

O ambiente não dispõe de Git e esta pasta não possui `.git`; não houve commit, push ou publicação remota.
