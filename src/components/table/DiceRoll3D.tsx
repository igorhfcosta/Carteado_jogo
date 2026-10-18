import type { DiceType } from "../../game/state/types";
import { publicAsset } from "../../utils/assets";

type DiceRoll3DProps = {
  dice: DiceType[];
  results: [number, number] | null;
  rollKey: number;
  isRolling: boolean;
};

type DiceSide = "left" | "right";

const diceImages: Record<DiceType, string> = {
  4: publicAsset("dice/base/d4.png"),
  6: publicAsset("dice/base/d6.png"),
  8: publicAsset("dice/base/d8.png"),
  10: publicAsset("dice/base/d10.png"),
};

export function DiceRoll3D({ dice, results, rollKey, isRolling }: DiceRoll3DProps) {
  if (dice.length !== 2) return null;

  return (
    <div className="dice-physics-layer dice-sprite-stage" aria-hidden="true">
      <VisualDie
        key={`${rollKey}-left`}
        die={dice[0]}
        value={results?.[0] ?? null}
        side="left"
        isRolling={isRolling}
      />
      <VisualDie
        key={`${rollKey}-right`}
        die={dice[1]}
        value={results?.[1] ?? null}
        side="right"
        isRolling={isRolling}
      />
    </div>
  );
}

function VisualDie({
  die,
  value,
  side,
  isRolling,
}: {
  die: DiceType;
  value: number | null;
  side: DiceSide;
  isRolling: boolean;
}) {
  return (
    <div
      className={`dice-token dice-token--${side} dice-token--d${die} ${
        isRolling ? "dice-token--rolling" : "dice-token--settled"
      }`}
    >
      <div className="dice-token-shadow" />
      <div className="dice-token-body">
        <img
          className="dice-token-image"
          src={diceImages[die]}
          alt={`D${die}`}
          draggable={false}
        />
        {value !== null && <span className="rolled-die-value">{value}</span>}
      </div>
    </div>
  );
}
