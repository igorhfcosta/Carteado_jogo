import type { DiceType } from "../state/types";

/** The presentation returns measured faces; game rules remain in useGame. */
export type DiceRollDriver = (
  dice: [DiceType, DiceType]
) => Promise<[number, number]>;

export function isValidDiceRoll(
  dice: [DiceType, DiceType],
  results: unknown
): results is [number, number] {
  return (
    Array.isArray(results) &&
    results.length === 2 &&
    results.every(
      (value, index) =>
        Number.isInteger(value) && value >= 1 && value <= dice[index]
    )
  );
}
