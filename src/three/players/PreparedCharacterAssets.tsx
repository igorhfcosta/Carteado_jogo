import type {ReactNode} from 'react';
import {useGLTF,useTexture} from '@react-three/drei';
import type {PlayerState} from '../../game/state/types';
import {publicAsset} from '../../utils/assets';
import {tableCharacterPaths} from './tableCharacterPaths';
import {CARD_BACK_TEXTURE} from '../cards/cardTextures';

/** Read single-URL cache entries before constructing any private skeletons.
 * Preload starts them in parallel; this avoids cloning early arrivals again
 * while a sibling model or the shared card texture still suspends. */
export function PreparedCharacterAssets({players,children}:{players:PlayerState[];children:ReactNode}){
  useTexture(CARD_BACK_TEXTURE);
  return <CharacterResource paths={tableCharacterPaths(players)} index={0}>{children}</CharacterResource>;
}
function CharacterResource({paths,index,children}:{paths:string[];index:number;children:ReactNode}):ReactNode{
  useGLTF(publicAsset(paths[index]));
  return index+1<paths.length?<CharacterResource paths={paths} index={index+1}>{children}</CharacterResource>:children;
}
