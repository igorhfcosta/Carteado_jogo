/**
 * Configurações centrais do jogo.
 *
 * A ideia é concentrar valores fixos em um lugar só.
 * Assim, quando você quiser ajustar regra ou ritmo, não precisa caçar no projeto.
 */

import type { DiceType } from "../state/types";

export const gameConfig = {
  maxPlayers: 4,
  startingHandSize: 7,
  defaultTurnTimeSeconds: 120,
  availableDice: [4, 6, 8, 10] as DiceType[],

  /**
   * Se quiser tornar o jogo mais rápido depois,
   * pode diminuir esse tempo sem tocar na engine.
   */
  animation: {
    diceRollMs: 860,
    cardPlayMs: 260,
    turnTransitionMs: 240,
  },
} as const;
