# Personalidade por diálogos — Igor, Ana e Rogério

As 24 expressões foram aprovadas definitivamente pelo usuário. Esta etapa altera somente conteúdo e seleção de diálogos e acrescenta uma seção compacta ao Facial Debug. Não modifica texturas, GLBs, expressões, piscadas, animações, posicionamento/CSS dos balões ou qualquer regra do jogo. Não houve commit ou push.

## Arquivos desta etapa

- src/three/facial/dialogues.ts: 90 frases em português, dez eventos e seletor com memória por instância.
- src/three/facial/dialogues.test.mjs: testes da biblioteca, seleção, autorização, frequência e isolamento.
- src/three/facial/BubbleController.ts: permite resolver a frase somente depois das verificações de visibilidade local, prioridade e autorização global.
- src/three/facial/ReactionController.ts: encaminha o seletor ao caminho já existente do balão. Não altera o mapeamento ou a aplicação das expressões.
- src/three/facial/SocialController.ts: associa biblioteca à instância, resolve o evento de diálogo e expõe a inspeção manual. Mantém as condições e probabilidades de disparo.
- src/three/facial/socialTable.ts: encaminha o identificador visual do personagem ao registro social, sem usar nome ou posição na mesa para inferir identidade.
- src/three/facial/FacialExperiment.tsx: seção “Diálogos do personagem”. Controles anteriores preservados; simulações existentes também utilizam as bibliotecas apropriadas.
- Este relatório e uma nota de aprovação no relatório facial anterior. Roteiros e capturas locais: artifacts/final/dialogues-*.

## Biblioteca cadastrada

São três alternativas curtas por evento e personagem. Todas têm até 21 caracteres, sem palavras acima do limite existente de 12 caracteres. Não há geração de texto durante a partida.

### Igor — brincalhão e competitivo

| Evento | Alternativas |
| --- | --- |
| Pensando na jogada | Já tenho um plano... · Calma, tô bolando! · Deixa comigo... |
| Boa jogada | Boa, essa foi minha! · Tá ficando bom! · Pegou essa? |
| Grande descarte | Aí sim, de uma vez! · Olha essa limpeza! · Foi tudo junto! |
| Resultado desfavorável | Essa doeu, hein! · Opa, me pegou! · Ainda tem jogo! |
| Compra de carta | Mais uma pra conta! · Veio reforço! · Essa eu não pedi! |
| Grande jogada do adversário | Aí você caprichou! · Opa, jogou bonito! · Boa! Quero ver outra! |
| Adversário perto de vencer | Ei, espera por mim! · Já tá acabando? · Vou ter que correr! |
| Carta de efeito | Tem surpresa aí! · Mudou o jogo, hein! · Essa mexeu com tudo! |
| Vitória | Ganhei! Bora outra? · Essa rodada é minha! · Valeu a disputa! |
| Derrota | Na próxima eu busco! · Boa! Quero revanche! · Hoje você levou! |

### Ana — espontânea e expressiva

| Evento | Alternativas |
| --- | --- |
| Pensando na jogada | Pera, tive uma ideia! · Hum, deixa eu ver! · Já sei, já sei! |
| Boa jogada | Amei essa jogada! · Boa! Deu certinho! · Isso, consegui! |
| Grande descarte | Uau, foi tudo! · Que alívio, gente! · Olha quanta carta! |
| Resultado desfavorável | Ah, não acredito! · Poxa, quase deu! · Ai, essa complicou! |
| Compra de carta | Ai, mais uma? · Olha o que veio! · Minha mão só cresce! |
| Grande jogada do adversário | Uau, que jogada! · Gente, foi tudo? · Arrasou nessa! |
| Adversário perto de vencer | Ai, tá pertinho! · Já vai acabar? · Agora deu friozinho! |
| Carta de efeito | Eita, surpresa! · Opa, mudou tudo! · Essa foi inesperada! |
| Vitória | Ganhei, que alegria! · Deu certo, gente! · Adorei essa rodada! |
| Derrota | Poxa, eu tava perto! · Ah, valeu a rodada! · Quero tentar de novo! |

### Rogério — calmo e estrategista

| Evento | Alternativas |
| --- | --- |
| Pensando na jogada | Uma coisa por vez. · Vamos pensar... · Tem um caminho aqui. |
| Boa jogada | Boa, encaixou. · Assim está bom. · Um passo a menos. |
| Grande descarte | A mão ficou leve. · Rendeu bem essa. · Tudo no seu lugar. |
| Resultado desfavorável | Hora de ajustar. · Faz parte do jogo. · Vou por outro lado. |
| Compra de carta | Mais uma opção. · Vamos com essa. · A mão ganhou peso. |
| Grande jogada do adversário | Bela escolha. · Essa rendeu. · Boa, bem pensado. |
| Adversário perto de vencer | Ficou perto, hein. · É bom ficar atento. · Hora de caprichar. |
| Carta de efeito | Mudança de planos. · Vamos nos ajustar. · Essa muda a conta. |
| Vitória | Deu certo o plano. · Boa partida, pessoal. · Hoje encaixou tudo. |
| Derrota | Fica o aprendizado. · Boa, você levou. · Na próxima ajusto. |

## Seleção e preservação do sistema

Cada instância tem seu próprio histórico, compartilhado entre os eventos daquele personagem. A seleção automática e o botão “Variar frase” excluem a última frase escolhida. Entre as alternativas restantes, priorizam as nunca usadas e depois a menos recente. Empates seguem a ordem da biblioteca. Assim, todas as alternativas de um evento são usadas antes de voltar às anteriores, sem repetição consecutiva. Não se usa o gerador aleatório de cartas, dados ou bots. A memória é limitada às frases cadastradas e é reiniciada com o contexto de uma nova partida ou ao desmontar a instância.

A probabilidade e a prioridade do evento são verificadas antes de solicitar o balão. O texto só é escolhido quando a textura/reação já está pronta e o controlador do balão passa pelas verificações locais e pelo coordenador global. Eventos negados não avançam o histórico. O bloqueio de repetição de 30 segundos continua associado à mensagem original do evento; mudar a frase não contorna esse bloqueio nem aumenta a frequência.

Permanecem: intervalo mínimo de dez segundos para balões comuns, chance de 25% nos eventos expressivos elegíveis, uma tentativa de 40% de reação de adversário, no máximo um balão e as prioridades existentes. Vitória continua especial e pode ultrapassar o intervalo comum; Derrota continua silenciosa na partida. Sua biblioteca é acessível nos testes manuais, sem criar um disparo automático.

Pensando, compra e efeitos discretos também preservam o silêncio automático existente. As frases correspondentes podem ser inspecionadas no debug. Não foram criados eventos novos, inferências a partir de valores dos dados, acesso a mãos ocultas ou gatilho automático para Confuso. Expressão e balão continuam independentes.

Sem personagem/evento apropriado, mantém-se a mensagem segura já existente. A biblioteca nova é em português; em inglês e espanhol o jogo conserva o fallback localizado anterior. A variação de personalidade e a garantia de não repetição desta biblioteca aplicam-se ao português. Não foram adicionadas traduções novas.

## Como testar no Facial Debug

1. Execute npm.cmd run dev -- --host 127.0.0.1 e abra http://127.0.0.1:5173/carteado-da-probabilidade/simulador.html?facialDebug=1, ajustando a porta se necessário.
2. Inicie uma partida local com quatro jogadores e abra Facial Debug. Selecione Igor, Ana ou Rogério no controle de personagem/instância.
3. Abra “Diálogos do personagem”. Selecione um dos dez eventos. Os três botões mostram exatamente as alternativas daquele personagem.
4. Clique em cada frase para inspecioná-la. A seleção direta permite repetição intencional para inspeção; essa exceção é exclusiva do teste manual. “Variar frase” utiliza o seletor sem repetição. “Última frase” mostra a escolha mais recente.
5. Os controles existentes de duração, prioridade, visibilidade e “Respeitar intervalo global nos testes” também se aplicam a essa seção. Um teste bloqueado não consome uma alternativa. Uma prioridade menor pode precisar aguardar/limpar o balão anterior.
6. Os botões de “Simular evento” continuam funcionando com as mesmas expressões e agora usam frases do personagem quando há categoria correspondente. Nenhum desses testes despacha ações ou altera mãos, dados ou classificação. A partida continua seguindo seus temporizadores normais.
7. Feche o painel para retomar as reações automáticas do personagem selecionado. Abra sem o parâmetro para conferir o jogo normal. A frequência não aumentou; não se espera um balão em cada evento.

## Validação executada

- **67 testes automatizados passaram**, sem falhas ou casos ignorados: biblioteca, seleção por recência, identidade por personagem, autorização antes da seleção, probabilidades e prioridades, bloqueios de dez e trinta segundos, reações sem balão, controles de simulação existentes e proteção do estado público. A suíte também inclui os testes anteriores de rosto, entrada e personagens.
- **180 casos no navegador passaram**: todas as 90 frases em desktop 1440×1000 e celular em paisagem 844×390, com quatro jogadores e sem Facial Debug. Nos casos capturados, todos os balões ficaram visíveis, horizontais, em uma linha, dentro dos limites medidos, sem colisão com os elementos de HUD/controles verificados e sem corte do texto. O estado da partida e a expressão selecionada permaneceram iguais antes/depois da chamada de apresentação.
- O painel foi exercitado para Igor, Ana e Rogério: quatro cliques em “Variar frase” no evento Vitória, três primeiras alternativas distintas, nenhuma repetição consecutiva e indicação correta da última frase. As outras categorias foram exercitadas pelos testes automatizados e pela matriz de 180 casos.
- Os cliques do painel foram repetidos após o ajuste final do callback exigido pelo lint, novamente com os três personagens e sem exceções JavaScript. Evidências: `artifacts/final/dialogues-ui-final.json` e `dialogues-debug-final.png`.
- O navegador não registrou exceções JavaScript nessas execuções. As capturas finais foram inspecionadas, incluindo o painel e o balão de Rogério.
- **TypeScript e build de produção passaram**, com código de saída 0. Permanecem os avisos de chunks grandes e tempo de plugins. Nenhuma supressão foi acrescentada.
- **Lint final de todo o diretório facial/social passou**, com zero erros e zero avisos. O lint geral foi repetido depois da correção do callback novo e continua reprovado somente pelos dois erros anteriores em `GameTable.tsx:235` e `TableCenter.tsx:48`, além do aviso em `GameTable.tsx:390`. Esses arquivos não foram alterados. Resultados completos em `artifacts/final/dialogues-lint-results.json`.
- SHA-256 dos três GLBs corresponde aos modelos originais registrados; a textura aprovada de olhos fechados de Igor também mantém seu hash original. Não foi alterado nenhum arquivo de textura, modelo, shader, piscada ou animação nesta etapa.

Evidências locais: [desktop](artifacts/final/dialogues-1440.png), [celular](artifacts/final/dialogues-844.png), [painel](artifacts/final/dialogues-debug.png), `artifacts/final/dialogues-browser.json`, `dialogues-summary.json`, `dialogues-tests-final.log` e `dialogues-build-final.log`.

Os testes de navegador desta etapa exercitaram diretamente o caminho de apresentação e os controles reais do painel; não constituem uma nova partida completa até a classificação final. A autorização de eventos automáticos foi verificada pelos testes do coordenador social com snapshots públicos, inclusive nos limiares de 25% e 40%. Não foi medida uma nova distribuição estatística em partidas longas.

Comandos para repetir as verificações de código:

```powershell
node --test src/three/facial/*.test.mjs src/three/SceneReady.test.mjs src/three/scenePreparation.test.mjs src/three/players/*.test.mjs src/three/rig/rigAnimation.test.mjs
npx.cmd eslint src/three/facial
npm.cmd run lint
npm.cmd run build
```

Não foram adicionadas dependências. O teste de biblioteca e os demais testes existentes utilizam os recursos já disponíveis no projeto.

## Limitações preservadas

- A biblioteca de personalidade é em português. Inglês e espanhol mantêm as mensagens localizadas anteriores, sem a nova variação por personagem.
- Escolha direta de uma alternativa no debug pode repeti-la intencionalmente. A seleção normal e “Variar frase” evitam repetição consecutiva.
- Eventos anteriormente silenciosos continuam silenciosos na partida, mesmo possuindo frases cadastradas para inspeção.
- Não foram executados testes em celular físico, outros navegadores ou multiplayer conectado nesta etapa. Não foram declarados aprovados.

