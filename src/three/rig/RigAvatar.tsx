import type { CharacterSnapshot } from '../players/characterAnimations';
import { lazy, Suspense, useCallback, useState } from 'react';
import type { PlayerState } from '../../game/state/types';
import { defaultRigControls, type RigMeta } from './rigTypes';
import { resolveCharacter, type CharacterDefinition } from '../players/characterRegistry';
import { RigModel as Model } from './RigModel';

const Debug = import.meta.env.DEV ? lazy(() => import('./RigExperiment')) : null;

/** Each occupied visible seat owns its pose and cloned skeleton; the loader cache is shared. */
export function RigAvatar({player,snapshot,debug=false,characterId}:{player:PlayerState;snapshot?:CharacterSnapshot;debug?:boolean;characterId?:string}) {
  const character=resolveCharacter(player,characterId);
  return <CharacterInstance key={character.id} player={player} snapshot={snapshot} debug={debug} character={character}/>;
}

function CharacterInstance({player,snapshot,debug,character}:{player:PlayerState;snapshot?:CharacterSnapshot;debug:boolean;character:CharacterDefinition}) {
  const [controls,setControls]=useState(()=>defaultRigControls(character));
  const [meta,setMeta]=useState<RigMeta|null>(null);
  const select=useCallback((selected:number)=>setControls(old=>({...old,selected})),[]);
  const ready=useCallback((value:RigMeta)=>{if(debug)setMeta(value);},[debug]);
  return <>
      <Model snapshot={snapshot} player={player} character={character} controls={controls} onReady={ready} onSelect={select}/>
    {debug&&Debug&&<Suspense fallback={null}><Debug language={snapshot?.language} player={player} character={character} controls={controls} setControls={setControls} meta={meta}/></Suspense>}
  </>;
}
