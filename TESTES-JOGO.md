# Checklist manual de regras do jogo

Use este checklist depois de mudanças em turnos, fases, bots, online ou vitória.

## Regra central

- A partida termina imediatamente quando qualquer jogador fica com `hand.length === 0`.
- Essa regra vale para humano, bot, jogador online e jogador substituído por bot.
- Cartas de efeito armazenadas ficam na mesma `hand`; portanto contam pela mesma regra.

## Modo local

- 2 jogadores: humano compra, descarta antes de rolar, escolhe 2 dados, rola, descarta por soma ou passa.
- 2 jogadores: bot compra, descarta antes de rolar, rola, descarta por soma ou passa.
- 2 jogadores: humano com 0 cartas encerra a partida.
- 2 jogadores: bot com 0 cartas encerra a partida.
- 3 jogadores: ordem de turno não trava e qualquer posição pode vencer.
- 4 jogadores: ordem esperada bottom -> right -> top -> left.
- 4 jogadores: bots em sequência jogam sem duplicar ações.
- Após vitória: botões de ação ficam inativos, bots param e o registro mostra o vencedor.
- Teste de erro: clique rápido em rolar, passar turno e cartas não deve criar ação duplicada.

## Modo online

- 2 abas: jogador 1 compra e jogador 2 vê a atualização.
- 2 abas: jogador 1 descarta antes da rolagem e jogador 2 vê o descarte.
- 2 abas: jogador 1 rola e todos veem os mesmos dados e soma.
- 2 abas: jogador 1 passa turno e `currentPlayerId` vira jogador 2.
- 2 abas: jogador fora da vez não consegue agir.
- 2 abas: qualquer jogador com 0 cartas finaliza a sala com `status: "finished"` e `phase: "finished"`.
- Online com bot: somente o host executa o bot.
- Online com bot: bot não compra, descarta, rola ou passa duas vezes para a mesma fase.
- Online com bot: bot com 0 cartas finaliza a sala.
- Jogador desconectado/substituído por bot mantém cartas e pode vencer.
- Host saindo: partida continua com novo host humano quando houver um disponível.

## Estados inválidos

- `currentPlayerId` deve existir em `players` e estar em `turnOrder`.
- Sala `playing` precisa ter `turnOrder` com pelo menos 2 ids.
- Fase `postRollDiscard` precisa ter `currentRoll`.
- Fase `draw`/`preDiscard` não deve manter `currentRoll` antigo após passar turno.
- Se um jogador estiver com 0 cartas e a partida ainda estiver `playing`, a próxima ação deve finalizar a partida antes de continuar.
