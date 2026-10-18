# Próxima geração de personagens: análise, sem implementação

## Estado atual restaurado

A integração experimental foi revertida. `GameScene` voltou a criar `PlayerSeat` sem preferências experimentais; `PlayerSeat` voltou a renderizar diretamente `PlayerAvatar`/`ReferenceAvatar`; `GraphicsSettings` voltou a oferecer somente a seleção de qualidade já existente.

Foram removidos os componentes e controles exclusivos (`KenneyAvatar`, `ExperimentalAvatar`, `KenneySettings`), o store de preferência, as funções/testes de pose e os cinco arquivos executáveis de inspeção/preview do experimento. Os oito assets fornecidos em `public/models/kenney/` permanecem intactos e sem referências no código de produção. O relatório anterior foi marcado como histórico; capturas e JSONs anteriores foram preservados.

Os modelos procedurais, identidades, acessórios, materiais, offsets de assento, cadeiras, posições, orientação e controladores originais não foram alterados. As melhorias de cartas, dados, iluminação e câmera anteriores ao experimento também foram preservadas. Não houve edição em regras, cartas, dados, Firebase ou multiplayer.

Validação da reversão: build TypeScript/Vite aprovado; lint dos três arquivos restaurados aprovado; 35 testes locais e 17 testes online aprovados (52 no total). Navegador com 2/3/4 jogadores em desktop e 4 em viewport móvel: avatares originais, leques de cartas, escala dos assentos, reações de compra/descarte, rolagem física, ausência de controles experimentais e nenhuma requisição de modelos externos. Evidências: `artifacts/original-avatars/` e `artifacts/original-avatars-check.mjs`. Não foi feita partida multiplayer com clientes conectados nem teste em celular físico.

## Direção visual a preservar

A identidade está em `characterIdentity.ts` e na construção de `ReferenceAvatar`, não apenas nas cores das roupas. Os personagens têm cabeça expressiva, olhos grandes, volumes arredondados, cabelo com silhueta reconhecível e materiais predominantemente foscos. Devem continuar legíveis na escala da mesa.

- Personagem 1: roupa verde, cabelo curto, símbolo de espadas e acentos lilases.
- Personagem 2: roupa vinho, cabelo bob, óculos, símbolo de copas e acentos rosados.
- Personagem 3: roupa azul-petróleo, cabelo penteado, barba, símbolo de ouros e acentos cianos.
- Preservar os tons de pele existentes, as relações entre cabeça/torso/mãos e as diferenças entre as três silhuetas.
- Priorizar superfícies limpas e cor sólida. Evitar rostos fotográficos em atlas de baixa resolução, aparência realista e detalhes que só funcionem em close-up.
- Modelar em relação à cadeira e à mesa reais: quadril apoiado, pés com apoio coerente, cotovelos livres, mãos capazes de segurar cartas sem cruzar o tampo.

## Alternativas

As avaliações abaixo são julgamentos de projeto, não benchmarks ou cotações de produção.

| Caminho | Qualidade e identidade | Personalização | Esforço e desempenho móvel |
| --- | --- | --- | --- |
| A. Evoluir as peças atuais com articulações hierárquicas e IK simples | Maior continuidade imediata; melhora gestos, mas ombros, cotovelos e punhos continuam limitados pela construção em partes rígidas | Excelente para cores, cabelo, barba e óculos já existentes | Menor esforço inicial. Pode evitar skinning; ainda precisa reduzir quantidade de meshes/draw calls |
| B. Criar uma base autoral no Blender com rig compartilhado | Melhor controle de silhueta e deformação. Permite reproduzir o elenco atual com curvas e articulações desenhadas para o estilo | Alta: corpos próximos compartilham rig/clipes; cabelo, acessórios, roupas e paleta são módulos | Maior esforço inicial de arte/rig. Melhor caminho de produção se malha, materiais e ossos forem limitados desde o início |
| C. Partir de uma base externa estilizada e remodelar profundamente | Qualidade variável; risco de repetir a incompatibilidade artística. Trocar só a textura não resolve proporções, rosto e silhueta | Depende da topologia, licença, rig e liberdade para remodelar | Esforço de adaptação imprevisível. Exige auditoria de geometria, materiais e animações; um pacote pronto não garante desempenho |

**Recomendação: B como destino de produção, com A como alternativa de menor investimento inicial.** A base autoral deve nascer das referências dos personagens atuais, em vez de tentar encaixar outro elenco na estética do jogo. C só faz sentido após aprovação visual de vistas estáticas já adaptadas.

## Como produzir a base autoral

1. Preparar folhas de frente, perfil, costas e três quartos, com paleta e proporções extraídas dos personagens atuais. Aprovar também uma pose sentada com cartas na escala real da mesa.
2. Modelar apenas um personagem piloto. Construir loops suficientes nos ombros, cotovelos, punhos, quadris e joelhos; evitar articulações feitas pela interseção de volumes separados.
3. Criar um esqueleto comum: raiz, quadril, coluna, peito, pescoço/cabeça, ombros, braços, antebraços, mãos, pernas e pés. Incluir dedos simplificados suficientes para uma pegada convincente, sem uma mão de alta complexidade.
4. Usar IK no arquivo de autoria para mãos/pés e exportar o resultado em keyframes. Não depender da exportação de controles e constraints do Blender para que a animação funcione no navegador.
5. Validar a pose sentada e os extremos de movimento antes de produzir os demais personagens. Cadeira e cartas são referências geométricas reais, não ajustes feitos depois do rig.
6. Criar variantes modulares mantendo medidas e nomes do rig compatíveis; alterações grandes de corpo exigirão revisão dos pesos e dos contatos das mãos, mesmo com esqueleto comum.

GLB é uma boa proposta para essa pipeline autoral porque o exportador glTF do Blender suporta malhas articuladas, animações e shape keys. É uma escolha para a produção futura, não uma exigência para todo protótipo. Fonte: [manual do exportador glTF do Blender](https://docs.blender.org/manual/en/3.0/addons/import_export/scene_gltf2.html).

Em runtime, cada personagem com animação independente precisa de sua própria instância de ossos/mixer. Geometrias e materiais podem ser compartilhados onde apropriado. A clonagem precisa preservar a associação da SkinnedMesh com seus ossos; [SkeletonUtils.clone](https://threejs.org/docs/pages/module-SkeletonUtils) existe para esse caso. Compartilhar o rig de autoria não significa compartilhar uma única pose entre jogadores.

## Movimento natural para um jogo de cartas

O problema principal é autoria de movimento e contato, não simplesmente trocar pivôs por um esqueleto. A animação deve ter antecipação discreta, aceleração, desaceleração e retorno suave, com cabeça, tronco e braços reagindo em tempos ligeiramente diferentes. Evitar balanço contínuo exagerado e movimentos simultâneos de todas as articulações.

Clipes prioritários:

1. Idle sentado, com respiração discreta e pequenas mudanças de atenção, mantendo quadril e pés estáveis.
2. Segurar o leque; selecionar e reorganizar cartas, com punhos e dedos coerentes.
3. Comprar/receber carta, inserir no leque, retirar e descartar.
4. Apresentar carta de efeito e voltar à postura de espera.
5. Observar dados, olhar para o jogador ativo e passar turno com gestos curtos.
6. Reagir a uma jogada possível, surpresa, frustração, vitória e encerramento.

Mãos e cartas precisam de marcadores de pegar/soltar e de âncoras previsíveis. As regras e o resultado dos dados continuam pertencendo à lógica existente; a animação apenas apresenta o evento. O lançamento limpo dos dados deve ser preservado, sem reintroduzir mãos soltas.

Para expressões, começar com poucos controles de sobrancelhas, pálpebras e boca. Shape keys oferecem mais controle facial, mas têm custo de memória e autoria: usar somente um conjunto pequeno se a diferença for perceptível na câmera de jogo. Retargeting ou captura de movimento podem servir de referência de timing, mas exigem limpeza para mãos, cartas, contatos e proporções cartunescas.

## Orçamento inicial para mobile

Estes números são metas propostas para um piloto e devem ser revisados com medições no jogo inteiro, não garantias de desempenho:

- Aproximadamente 5–10 mil triângulos por personagem; validar os três adversários simultâneos com ambiente, cartas e dados.
- Cerca de 30–45 ossos deformantes por personagem, com dedos simplificados e até quatro influências por vértice. Controles de autoria não precisam ir ao arquivo de runtime.
- Buscar 1–3 chamadas de desenho por personagem. Poucos materiais compartilhados e acessórios agrupados onde viável; evitar um material e uma malha para cada detalhe.
- Cores sólidas/vertex colors e atlas de 512×512 quando suficiente. Reservar 1024×1024 para ganho visual comprovado, sem tentar simular um rosto realista.
- Cabelo como volume sólido, sem fios com transparência; sem física de roupa, cabelo dinâmico ou novas luzes com sombra para cada personagem.
- Testar atualizações de animação a 30 Hz no modo leve, com delta acumulado correto; avaliar visualmente antes de adotar. Não vincular passos da lógica do jogo à taxa visual.
- Medir tempo de frame, draw calls, triângulos, memória e estabilidade em celular físico intermediário. Como critério inicial, buscar 30 FPS sustentados para a cena completa no modo leve, sem prometer esse resultado antes da medição.

Uma malha articulada bem agrupada pode reduzir draw calls em comparação com muitas peças separadas, mas o skinning acrescenta trabalho por vértice. Por isso, mais ossos ou menos polígonos isoladamente não provam que a nova solução será mais leve.

## Próxima decisão — ainda sem implementação

Aprovar primeiro a direção visual e uma pose sentada estática de um único personagem autoral. Depois validar rig, pegada e um idle no assento real. Só então produzir compra/descarte e ampliar para o elenco. Nesta tarefa não foram criados novos modelos, rigs, assets ou animações.
