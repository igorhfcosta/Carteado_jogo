import type {CardModel,LanguageCode,StoredEffectType} from '../../game/state/types';
import {translate} from '../../i18n';
import {publicAsset} from '../../utils/assets';

export function getCardFrontImage(card: CardModel) {
  if (card.kind === "number") {
    return publicAsset(`cards/fronts/number${card.value}.png`);
  }

  if (card.kind === "joker") {
    return publicAsset("cards/fronts/joker.png");
  }

  if (card.kind === "effectTrigger") {
    return publicAsset("cards/fronts/effect-trigger.png");
  }

  if (card.kind === "storedEffect") {
    if (card.effect === "reroll") return publicAsset("cards/fronts/reroll.png");
    if (card.effect === "loseTurn") {
      return publicAsset("cards/fronts/lose-turn.png");
    }
    if (card.effect === "blockOpponent") {
      return publicAsset("cards/fronts/block-opponent.png");
    }
    if (card.effect === "drawNumber") {
      return publicAsset("cards/fronts/draw-number.png");
    }
  }

  return publicAsset("cards/fronts/number1.png"); // fallback
}

function getStoredEffectTitle(effect: StoredEffectType, language: LanguageCode) {
  return translate(language, `effects.${effect}`);
}

export function getCardTitle(card: CardModel, language: LanguageCode) {
  if (card.kind === "number") {
    return translate(language, "ui.cardNumber", { value: card.value });
  }
  if (card.kind === "joker") return translate(language, "ui.joker");
  if (card.kind === "effectTrigger") {
    return translate(language, "ui.drawEffectCard");
  }
  if (card.kind === "storedEffect") {
    return getStoredEffectTitle(card.effect, language);
  }
  return translate(language, "ui.card");
}

