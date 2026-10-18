import { useEffect } from 'react';
import { getHandDiceRelease, type DiceReleasePair } from '../firstPerson/diceRelease';
import { emitDiceCue } from '../firstPerson/diceAudio';
import type { DiceVisualStage, PhysicalDiceRequest } from '../hooks/usePhysicalDice';

/** Presentation-only release. Keep the proven trajectory without a floating hand. */
export function DiceLaunch({ request, stage, onRelease }: {
  request: PhysicalDiceRequest | null;
  stage: DiceVisualStage;
  onRelease: (id: number, transforms: DiceReleasePair) => void;
}) {
  useEffect(() => {
    if (!request?.firstPerson || stage !== 'preparingRoll') return;
    const timer = window.setTimeout(() => {
      onRelease(request.id, getHandDiceRelease(request.dice));
      emitDiceCue('dice_release', request.id);
    }, 120);
    return () => window.clearTimeout(timer);
  }, [request, stage, onRelease]);
  return null;
}
