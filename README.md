# Carteado da Probabilidade

Jogo de cartas e dados feito em React, TypeScript e Vite.

## Comandos

```bash
npm.cmd run dev
npm.cmd run build
npm.cmd run lint
```

No PowerShell do Windows, use `npm.cmd` caso `npm` seja bloqueado pela política de execução de scripts.

## Estrutura

- `src/hooks/useGame.ts`: fluxo principal da partida e ações disponíveis para a interface.
- `src/game/state`: tipos, estado inicial, reducer e seletores.
- `src/game/config/gameConfig.ts`: constantes de regra e ritmo do jogo.
- `src/components`: componentes visuais da mesa, painéis e mãos dos jogadores.
- `public/cards`, `public/dice`, `public/avatar`: assets usados na interface.

## Observações

As imagens das cartas de efeito armazenadas ainda serão adicionadas em `public/cards/fronts`.
Os arquivos esperados atualmente são `reroll.png`, `lose-turn.png`, `block-opponent.png` e `draw-number.png`.
