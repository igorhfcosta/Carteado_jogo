// Run only against demo-carteado emulators. No production credentials or writes.
import assert from 'node:assert/strict';
import {waitForEmulators} from './emulatorReady.mjs';
import {createRequire} from 'node:module';
// Exercise the application's SDK, not the transitive SDK of rules-unit-testing.
const clientRequire=createRequire(new URL('../../package.json',import.meta.url));
const {initializeApp,deleteApp}=clientRequire('firebase/app');
const {getAuth,connectAuthEmulator,signInAnonymously}=clientRequire('firebase/auth');
const {getFunctions,connectFunctionsEmulator,httpsCallable}=clientRequire('firebase/functions');
const {getFirestore,connectFirestoreEmulator,doc,getDoc,setDoc,collection,getDocs,onSnapshot,terminate}=clientRequire('firebase/firestore');
const clients=[];
await waitForEmulators();
async function waitForSnapshot(predicate) {
 const deadline=Date.now()+15000;
 while(!predicate()){if(Date.now()>deadline)throw Error('Listener não recebeu a atualização');await new Promise(resolve=>setTimeout(resolve,20));}
}
async function client() {
 const app=initializeApp({projectId:'demo-carteado',apiKey:'demo-key',authDomain:'localhost'},crypto.randomUUID());
 const auth=getAuth(app);connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});await signInAnonymously(auth);
 const db=getFirestore(app);connectFirestoreEmulator(db,'127.0.0.1',8080);
 const functions=getFunctions(app);connectFunctionsEmulator(functions,'127.0.0.1',5001);
 const c={app,db,uid:auth.currentUser.uid,code:null,call:async data=>{
  const result=(await httpsCallable(functions,'onlineCommand')({version:2,...data})).data;
  if(['create','join'].includes(data.type))c.code=result.code;
  if(data.type==='leave')c.code=null;
  return result;
 }};
 // Match browser presence while full matches and denied-access checks run.
 let inFlight=false;
 c.timer=setInterval(async()=>{
  if(!c.code||inFlight)return;
  inFlight=true;
  try{await c.call({type:'heartbeat',code:c.code});}catch(error){console.error('Presence:',error.message);}finally{inFlight=false;}
 },5000);
 clients.push(c);return c;
}
const room=async(c,code)=>(await getDoc(doc(c.db,'onlineRooms',code))).data();
async function action(c,code,type,args={}) {const r=await room(c,code);await c.call({type:'action',code,action:type,args,matchId:r.matchId,turnNumber:r.turnNumber,requestId:crypto.randomUUID()});}
try {
 for(const count of [2,3,4]) {
  const group=await Promise.all(Array.from({length:count},client)),host=group[0];
  const {code}=await host.call({type:'create',playerName:'Mesmo nome',roomName:`Teste ${count}`,visibility:'public',maxPlayers:count});
  const snapshots=[];const unsub=onSnapshot(collection(host.db,'publicRooms'),snap=>snapshots.push(snap.docs.map(d=>d.data())));
  await waitForSnapshot(()=>snapshots.some(list=>list.some(r=>r.code===code)));
  assert.ok((await getDocs(collection(group[1].db,'publicRooms'))).docs.some(d=>d.id===code));
  await assert.rejects(()=>getDoc(doc(group[1].db,'onlineRooms',code)));
  await Promise.all(group.slice(1).map(c=>c.call({type:'join',code,playerName:'Mesmo nome'})));
  assert.equal(Object.keys((await room(host,code)).players).length,count);
  assert.equal((await getDoc(doc(host.db,'publicRooms',code))).exists(),false);
  await waitForSnapshot(()=>snapshots.length>0&&!snapshots.at(-1).some(r=>r.code===code));
  await assert.rejects(()=>group[1].call({type:'start',code}));
  await host.call({type:'start',code});let state=await room(host,code);assert.equal(state.status,'starting');
  const matchId=state.matchId;
  await Promise.all(group.map(c=>c.call({type:'ready',code,matchId})));
  state=await room(host,code);assert.equal(state.status,'playing');
  for(const c of group) {
   assert.equal((await room(c,code)).matchId,matchId);
   const privateHand=(await getDoc(doc(c.db,'onlineRooms',code,'hands',c.uid))).data();assert.ok(privateHand.hand.length>0);
   assert.equal(state.players[c.uid].hand,undefined);
   assert.equal(state.numericDeck,undefined);
   const other=group.find(p=>p.uid!==c.uid);
   await assert.rejects(()=>getDoc(doc(c.db,'onlineRooms',code,'hands',other.uid)));
   await assert.rejects(()=>getDoc(doc(c.db,'onlineState',code)));
   await assert.rejects(()=>setDoc(doc(c.db,'onlineRooms',code),{winnerId:c.uid},{merge:true}));
   await assert.rejects(()=>setDoc(doc(c.db,'onlineRooms',code,'hands',other.uid),{hand:[]}));
  }
  await assert.rejects(()=>action(group[1],code,'rollDice'));
  await assert.rejects(()=>host.call({type:'action',code,action:'finishGame',matchId,turnNumber:state.turnNumber,requestId:crypto.randomUUID()}));
  const initialHand=(await getDoc(doc(host.db,'onlineRooms',code,'hands',host.uid))).data().hand;
  await action(host,code,'discardBeforeRoll',{cardId:initialHand.find(c=>c.kind==='number'||c.kind==='joker').id});
  await action(host,code,'selectDice',{die:6});await action(host,code,'selectDice',{die:10});
  const beforeRoll=await room(host,code);
  const intent={type:'action',code,action:'rollDice',matchId,turnNumber:beforeRoll.turnNumber,requestId:crypto.randomUUID()};
  await Promise.all([host.call(intent),host.call(intent)]);
  const rolled=await room(host,code);
  for(const c of group)assert.deepEqual((await room(c,code)).currentRoll,rolled.currentRoll);
  assert.equal(rolled.currentRoll.sum,rolled.currentRoll.results.reduce((a,b)=>a+b));
  await new Promise(resolve=>setTimeout(resolve,2900));
  await host.call({type:'heartbeat',code});state=await room(host,code);
  const pass={type:'action',code,action:'passTurn',matchId,turnNumber:state.turnNumber,requestId:crypto.randomUUID()};
  await host.call(pass);await host.call(pass);
  state=await room(host,code);assert.equal(state.turnNumber,pass.turnNumber+1);
  // Finish using normal actions, including the existing effect-trigger path.
  for(let step=0;step<800 && state.status!=='finished';step++) {
   const active=group.find(c=>c.uid===state.currentPlayerId);
   if(state.phase==='draw')await action(active,code,'drawCard');
   else if(state.phase==='preDiscard') {
    const hand=(await getDoc(doc(active.db,'onlineRooms',code,'hands',active.uid))).data().hand;
    const card=hand.find(c=>c.kind==='number'||c.kind==='joker'||c.kind==='effectTrigger')??hand[0];
    await action(active,code,'discardBeforeRoll',{cardId:card.id});
   } else if(state.phase==='chooseDice') {
    const selected=state.players[active.uid].selectedDice??[];
    if(selected.length===2)await action(active,code,'rollDice');
    else await action(active,code,'selectDice',{die:selected.includes(6)?10:6});
   } else if(state.phase==='rolling') {
    await new Promise(resolve=>setTimeout(resolve,Math.max(0,state.currentRoll.createdAt+2850-Date.now())));
    await active.call({type:'heartbeat',code});
   } else if(state.phase==='postRollDiscard') {
    const hand=(await getDoc(doc(active.db,'onlineRooms',code,'hands',active.uid))).data().hand;
    const effect=hand.find(c=>c.kind==='storedEffect'&&c.effect!=='loseTurn');
    if(effect)await action(active,code,'useEffectCard',{cardId:effect.id});
    else {
     const cards=hand.filter(c=>c.kind==='joker'||(c.kind==='number'&&c.value===state.currentRoll.sum));
     if(cards.length)await action(active,code,'discardCardsForSum',{cardIds:cards.map(c=>c.id)});
     else await action(active,code,'passTurn');
    }
   } else if(state.phase==='mustPass')await action(active,code,'passTurn');
   else throw Error(`Unexpected phase ${state.phase}`);
   state=await room(host,code);
  }
  assert.equal(state.status,'finished');assert.equal(state.placements.length,count);
  for(const c of group)assert.deepEqual((await room(c,code)).placements,state.placements);
  await group[1].call({type:'resume',code});assert.equal((await room(group[1],code)).matchId,matchId);
  await host.call({type:'leave',code});
  const remainingResult=await room(group[1],code);
  assert.equal(Object.keys(remainingResult.players).length,count);
  assert.deepEqual(remainingResult.placements,state.placements);
  await assert.rejects(()=>getDoc(doc(host.db,'onlineRooms',code)));
  await Promise.all(group.slice(1).map(c=>c.call({type:'leave',code})));unsub();
  console.log(`PASS ${count} clients: create, discover, join, start barrier, private hands, denied writes, shared match and ranking through finish`);
 }
 const [host,a,b]=await Promise.all([client(),client(),client()]);
 const {code}=await host.call({type:'create',playerName:'Host',roomName:'Última vaga',visibility:'public',maxPlayers:2});
 const attempts=await Promise.allSettled([a,b].map(c=>c.call({type:'join',code,playerName:'Visitante'})));
 assert.equal(attempts.filter(r=>r.status==='fulfilled').length,1);
 const winner=attempts[0].status==='fulfilled'?a:b;
 await host.call({type:'leave',code});let state=await room(winner,code);assert.equal(state.hostId,winner.uid);assert.equal(Object.keys(state.players).length,1);
 assert.ok((await getDoc(doc(winner.db,'publicRooms',code))).exists());
 await winner.call({type:'leave',code});assert.equal((await getDoc(doc(winner.db,'publicRooms',code))).exists(),false);
 const privateRoom=await host.call({type:'create',playerName:'Host',roomName:'Privada',visibility:'private',maxPlayers:2});
 assert.equal((await getDoc(doc(host.db,'publicRooms',privateRoom.code))).exists(),false);
 await host.call({type:'leave',code:privateRoom.code});
 console.log('PASS atomic last seat, host transfer, vacancy reappears, cleanup and private listing');
}finally{await Promise.all(clients.map(async c=>{clearInterval(c.timer);await terminate(c.db);await deleteApp(c.app);}));}
