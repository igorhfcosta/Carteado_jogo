import type { CardModel } from "../state/types";

export function isPlayableCard(card: CardModel, sum: number | null | undefined) {
  if (sum === null || sum === undefined) return false;
  if (card.kind === "number") return card.value === sum;
  if (card.kind === "joker") return true;
  return false;
}

export function getPlayableCards(hand: CardModel[], sum: number | null | undefined) {
  return hand.filter((card) => isPlayableCard(card, sum));
}

export function hasPlayableCard(hand: CardModel[], sum: number | null | undefined) {
  return getPlayableCards(hand, sum).length > 0;
}

export function canDiscardCardsForSum(
  selectedCards: CardModel[],
  sum: number | null | undefined
) {
  return (
    selectedCards.length > 0 &&
    selectedCards.every((card) => isPlayableCard(card, sum))
  );
}
