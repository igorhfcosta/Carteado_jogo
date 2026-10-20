import {useGLTF} from '@react-three/drei';
import type {PlayerState} from '../../game/state/types';
import {publicAsset} from '../../utils/assets';
import {tableCharacterPaths} from './tableCharacterPaths';

/** Warm the exact single-URL cache entries consumed by both Igor instances. */
export function preloadTableCharacters(players:PlayerState[],previousError?:Error){
  for(const path of tableCharacterPaths(players)){
    const url=publicAsset(path);
    // Rejected useLoader entries persist. Retry only the failed resource,
    // retaining successfully decoded GLBs shared by other instances.
    if(previousError?.message.includes(path))useGLTF.clear(url);
    useGLTF.preload(url);
  }
}

