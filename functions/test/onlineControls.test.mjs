import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
import {unlink} from 'node:fs/promises';

const root=fileURLToPath(new URL('../../',import.meta.url));
await build({
  stdin:{contents:`
    import React from 'react';
    import {renderToString} from 'react-dom/server';
    import {useOnlineGame} from './src/hooks/useOnlineGame';
    import {useGame3DState} from './src/three/hooks/useGame3DState';
    import {initialGameState} from './src/game/state/initialState';
    export {calls} from './src/services/onlineGameService';
    export function controls(connection='online',phase='chooseDice') {
      let result;
      function Probe() {
        const currentRoll=phase==='postRollDiscard'?{rollId:'roll-1',dice:[4,6],results:[2,3],sum:5,rolledBy:'local',createdAt:1}:null;
        const room={code:'AB2D3F',status:'playing',phase,currentRoll,currentPlayerId:'local',turnNumber:1,turnOrder:['local','remote'],players:Object.fromEntries(['local','remote'].map((id,i)=>[id,{id,name:id,seat:i?'top':'bottom',hand:[],handCount:0,isBot:false}])),log:[],placements:[]};
        const game=useOnlineGame({room,roomCode:room.code,language:'pt-BR',sound:initialGameState.sound,connection});
        result={game,view:useGame3DState(game)};
        return null;
      }
      renderToString(React.createElement(Probe));
      return result;
    }
  `,resolveDir:root,loader:'tsx'},
  outfile:fileURLToPath(new URL('../../artifacts/online-controls-test.mjs',import.meta.url)),
  bundle:true,platform:'node',format:'esm',packages:'external',
  define:{'import.meta.env.BASE_URL':'"/carteado-da-probabilidade/"'},
  plugins:[{name:'online-transport-stub',setup(builder){
    builder.onResolve({filter:/\/firebase$/},()=>({path:'auth',namespace:'stub'}));
    builder.onResolve({filter:/\/onlineGameService$/},()=>({path:'actions',namespace:'stub'}));
    builder.onLoad({filter:/.*/,namespace:'stub'},({path})=>({contents:path==='auth'?'export const auth={currentUser:{uid:"local"}};':`export const calls=[]; ${['discardBeforeRollOnline','discardCardsForSumOnline','passTurnOnline','rollDiceOnline','selectDiceOnline','useEffectCardOnline'].map(name=>`export const ${name}=(...args)=>{calls.push({name:'${name}',args});return Promise.resolve();};`).join('\n')}`}));
  }}],
});
const {controls,calls}=await import('../../artifacts/online-controls-test.mjs');
await unlink(new URL('../../artifacts/online-controls-test.mjs',import.meta.url));

test('escolha de dados exige uma rolagem antes de passar',()=>{
  calls.length=0;
  const {game}=controls();
  assert.equal(game.derived.primaryActionDisabled,true);
  game.actions.handlePrimaryAction();
  game.actions.passTurn();
  assert.deepEqual(calls,[]);
});

test('passagem fica disponivel depois do resultado obrigatorio',()=>{
  calls.length=0;
  const {game}=controls('online','postRollDiscard');
  assert.equal(game.derived.primaryActionDisabled,false);
  game.actions.handlePrimaryAction();
  assert.deepEqual(calls,[{name:'passTurnOnline',args:['AB2D3F']}]);
});

test('reconexao bloqueia acoes e controles da apresentacao online',()=>{
  calls.length=0;
  const {game,view}=controls('reconnecting');
  assert.equal(view.isLocalTurn,false);
  assert.equal(view.canSelectCards,false);
  assert.equal(game.derived.primaryActionDisabled,true);
  game.actions.handlePrimaryAction();
  game.actions.toggleDiceSelection(6);
  assert.deepEqual(calls,[]);
});
