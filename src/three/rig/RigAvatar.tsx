import type { CharacterSnapshot } from '../players/characterAnimations';
import { Component, lazy, Suspense, useCallback, useState, type ReactNode } from 'react';
import type { PlayerState } from '../../game/state/types';
import { defaultRigControls, type RigMeta } from './rigTypes';
import { resolveCharacter, type CharacterDefinition } from '../players/characterRegistry';

const Model = lazy(() => import('./RigModel').then(module => ({default:module.RigModel})));
const Debug = import.meta.env.DEV ? lazy(() => import('./RigExperiment')) : null;

class AssetBoundary extends Component<{children:ReactNode;fallback:ReactNode},{failed:boolean}> {
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true};}
  render(){return this.state.failed?this.props.fallback:this.props.children;}
}

/** Each occupied visible seat owns its pose and cloned skeleton; the loader cache is shared. */
export function RigAvatar({player,snapshot,debug=false,characterId,children}:{player:PlayerState;snapshot?:CharacterSnapshot;debug?:boolean;characterId?:string;children:ReactNode}) {
  const character=resolveCharacter(player,characterId);
  return <CharacterInstance key={character.id} player={player} snapshot={snapshot} debug={debug} character={character}>{children}</CharacterInstance>;
}

function CharacterInstance({player,snapshot,debug,character,children}:{player:PlayerState;snapshot?:CharacterSnapshot;debug:boolean;character:CharacterDefinition;children:ReactNode}) {
  const [controls,setControls]=useState(()=>defaultRigControls(character));
  const [meta,setMeta]=useState<RigMeta|null>(null);
  const select=useCallback((selected:number)=>setControls(old=>({...old,selected})),[]);
  const ready=useCallback((value:RigMeta)=>{if(debug)setMeta(value);},[debug]);
  return <>
    <AssetBoundary fallback={children}><Suspense fallback={children}>
      <Model snapshot={snapshot} player={player} character={character} controls={controls} onReady={ready} onSelect={select}/>
    </Suspense></AssetBoundary>
    {debug&&Debug&&<Suspense fallback={null}><Debug language={snapshot?.language} player={player} character={character} controls={controls} setControls={setControls} meta={meta}/></Suspense>}
  </>;
}
