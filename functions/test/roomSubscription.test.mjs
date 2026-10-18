import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
import {unlink} from 'node:fs/promises';

const output=new URL('../../artifacts/room-subscription-test.mjs',import.meta.url);
await build({
  stdin:{contents:`export {subscribeToRoom} from './src/services/roomService.js'; export {snapshots} from 'firebase/firestore';`,resolveDir:fileURLToPath(new URL('../../',import.meta.url))},
  outfile:fileURLToPath(output),bundle:true,platform:'node',format:'esm',
  plugins:[{name:'firebase-listener-fixture',setup(builder){
    builder.onResolve({filter:/firebase\/firestore|\/firebase\.js$|\/onlineTransport$/},({path})=>({path,namespace:'fixture'}));
    builder.onLoad({filter:/.*/,namespace:'fixture'},({path})=>({contents:
      path==='firebase/firestore'?`export const snapshots=new Map(); export const doc=(db,...path)=>path.join('/'); export const onSnapshot=(path,callback)=>{snapshots.set(path,callback);return()=>snapshots.delete(path);}; export const collection=()=>{}; export const query=()=>{}; export const orderBy=()=>{}; export const limit=()=>{};`:
      path.endsWith('/firebase.js')?`export const db={};export const auth={currentUser:{uid:'local'}};export const ensureAnonymousAuth=async()=>auth.currentUser;`:
      `export const ONLINE_VERSION=2;export const onlineContext=new Map();export const onlineCommand=async()=>({});export const onlineErrorMessage=e=>e.message;`
    }));
  }}],
});
const {subscribeToRoom,snapshots}=await import(output.href);
await unlink(output);

test('cache vazio não gera sala inexistente; sala e mão exigem a mesma revisão',async()=>{
  const received=[],errors=[];
  const stop=subscribeToRoom('AB2D3F',room=>received.push(room),error=>errors.push(error));
  await Promise.resolve();
  const roomSnapshot=snapshots.get('onlineRooms/AB2D3F');
  const handSnapshot=snapshots.get('onlineRooms/AB2D3F/hands/local');
  const snapshot=(data,fromCache=false)=>({exists:()=>data!==null,data:()=>data,metadata:{fromCache}});
  roomSnapshot(snapshot(null,true));
  assert.deepEqual(received,[]);
  const room={version:2,status:'playing',revision:2,matchId:'match',turnNumber:1,players:{local:{id:'local'},remote:{id:'remote',handCount:3}},log:[]};
  roomSnapshot(snapshot(room));
  handSnapshot(snapshot({revision:1,hand:[{id:'old-card'}],log:[]}));
  assert.deepEqual(received,[]);
  handSnapshot(snapshot({revision:2,hand:[{id:'private-card'}],log:[]}));
  assert.equal(received.length,1);
  assert.deepEqual(received[0].players.local.hand,[{id:'private-card'}]);
  assert.equal(received[0].players.remote.hand,undefined);
  roomSnapshot(snapshot(null));
  assert.equal(received.at(-1),null);
  assert.deepEqual(errors,[]);
  stop();
  assert.equal(snapshots.size,0);
});
