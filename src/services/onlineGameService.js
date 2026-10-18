// Transport only: the existing rules execute in Firebase Functions.
import {onlineCommand,sendOnlineAction} from './onlineTransport';
export const startOnlineGame=code=>onlineCommand({type:'start',code});
export const drawCardOnline=code=>sendOnlineAction(code,'drawCard');
export const discardBeforeRollOnline=(code,cardId)=>sendOnlineAction(code,'discardBeforeRoll',{cardId});
export const selectDiceOnline=(code,die)=>sendOnlineAction(code,'selectDice',{die});
export const clearSelectedDiceOnline=code=>sendOnlineAction(code,'clearSelectedDice');
export const rollDiceOnline=code=>sendOnlineAction(code,'rollDice');
export const completeRollOnline=(code,rollId)=>sendOnlineAction(code,'completeRoll',{rollId});
export const discardCardsForSumOnline=(code,cardIds)=>sendOnlineAction(code,'discardCardsForSum',{cardIds});
export const passTurnOnline=code=>sendOnlineAction(code,'passTurn');
export const useEffectCardOnline=(code,cardId)=>sendOnlineAction(code,'useEffectCard',{cardId});
export {leaveRoom} from './roomService.js';
