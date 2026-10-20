import type {PlayerState} from '../../game/state/types';
import {getPlayerPositions} from '../utils/playerPositions.ts';
import {characterRegistry,getTableCharacterId} from './characterRegistry.ts';

/** Occupied opponents plus the human Igor; never request the compatibility GLB. */
export function tableCharacterPaths(players:PlayerState[]):string[]{
  const ids=new Set(getPlayerPositions(players,players[0]?.id).filter(seat=>!seat.isLocal).map(seat=>getTableCharacterId(seat.position)));
  ids.add('igor');
  return [...ids].map(id=>characterRegistry[id].modelPath);
}
