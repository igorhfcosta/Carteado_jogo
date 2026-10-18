import {initializeApp} from 'firebase-admin/app';
import {getFirestore} from 'firebase-admin/firestore';
import {onCall,HttpsError} from 'firebase-functions/v2/https';
import {onSchedule} from 'firebase-functions/v2/scheduler';
import {randomInt,randomUUID} from 'node:crypto';
import {startGame} from './engine.js';
import {VERSION,TURN_MS,RECONNECT_MS,applyIntent,commitUpdates,advanceGame,reconcilePresence,removePlayer,projectRoom,publicListing} from './authority.js';
initializeApp();
const db=getFirestore();
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const fail=(message,code='failed-precondition')=>{throw new HttpsError(code,message);};
const codeOf=value=>{const code=String(value??'').trim().toUpperCase();if(!/^[A-HJ-NP-Z2-9]{4,6}$/.test(code))fail('Código inválido.','invalid-argument');return code;};
const cleanName=value=>{const name=String(value??'').trim().slice(0,40);if(!name)fail('Informe um nome.','invalid-argument');return name;};
const avatarOf=value=>{const match=String(value??'').match(/avatar([1-4])\.png$/);return `/carteado-da-probabilidade/avatar/avatar${match?.[1]??1}.png`;};
const member=(room,uid)=>{if(!room.players[uid]||room.players[uid].replacedByBot||room.players[uid].departed)fail('Você não participa mais desta sala.','permission-denied');};
const human=(uid,data,seat,now)=>({id:uid,name:cleanName(data.playerName).slice(0,24),avatar:avatarOf(data.avatar),seat,connected:true,presence:'online',ready:false,isBot:false,lastSeen:now});
function save(tx,room,previous=null) {
  const now=Date.now();room={...room,revision:(previous?.revision??0)+1,updatedAt:now};
  tx.set(db.doc(`onlineState/${room.code}`),room);
  tx.set(db.doc(`onlineRooms/${room.code}`),projectRoom(room));
  const listing=publicListing(room);
  if(listing)tx.set(db.doc(`publicRooms/${room.code}`),listing);else tx.delete(db.doc(`publicRooms/${room.code}`));
  for(const player of Object.values(room.players))if(!player.isBot&&!player.departed)tx.set(db.doc(`onlineRooms/${room.code}/hands/${player.id}`),{hand:player.hand??[],revision:room.revision,matchId:room.matchId??null,log:(room.log??[]).filter(e=>e.actorId===player.id && e.messageKey==='log.receivedEffect')});
  for(const old of Object.values(previous?.players??{}))if(!room.players[old.id]||room.players[old.id].replacedByBot||room.players[old.id].departed)tx.delete(db.doc(`onlineRooms/${room.code}/hands/${old.id}`));
  return room;
}
export const onlineCommand=onCall({region:'us-central1',timeoutSeconds:30,maxInstances:20},async request=>{
  const uid=request.auth?.uid;if(!uid)fail('Entre novamente para jogar.','unauthenticated');
  const data=request.data??{};
  if(data.version!==VERSION)fail('Versão incompatível. Atualize a página.');
  const now=Date.now();
  const sessionRef=db.doc(`onlineSessions/${uid}`);
  if(data.type==='create') {
    const name=cleanName(data.roomName);const maxPlayers=data.maxPlayers;
    if(data.requestId!==undefined && (typeof data.requestId!=='string'||!data.requestId.length||data.requestId.length>80))fail('Solicitação inválida.','invalid-argument');
    if(![2,3,4].includes(maxPlayers)||!['private','public'].includes(data.visibility))fail('Configuração de sala inválida.','invalid-argument');
    for(let attempt=0;attempt<8;attempt++) {
      const code=Array.from({length:6},()=>alphabet[randomInt(alphabet.length)]).join('');
      const result=await db.runTransaction(async tx=>{
        const [existing,session]=await Promise.all([tx.get(db.doc(`onlineState/${code}`)),tx.get(sessionRef)]);
        if(existing.exists)return null;
        if(data.requestId && session.data()?.createRequestId===data.requestId)return {code:session.data().code};
        if(session.exists && now-session.data().updatedAt<RECONNECT_MS)fail('Você já está em uma sala. Retorne a ela ou saia antes de criar outra.');
        const room={code,name,maxPlayers,visibility:data.visibility,version:VERSION,status:'waiting',hostId:uid,players:{[uid]:human(uid,data,'bottom',now)},createdAt:now,turnOrder:[],currentPlayerId:null,log:[],matchId:null,turnDuration:TURN_MS};
        save(tx,room);tx.set(sessionRef,{code,updatedAt:now,...(data.requestId?{createRequestId:data.requestId}:{})});return {code};
      });
      if(result)return result;
    }
    fail('Não foi possível criar a sala. Tente novamente.');
  }
  if(data.type==='recover') {
    const session=await sessionRef.get();return {code:session.exists?session.data().code:null};
  }
  const code=codeOf(data.code);
  return db.runTransaction(async tx=>{
    const ref=db.doc(`onlineState/${code}`);
    const snapshot=await tx.get(ref);
    const session=await tx.get(sessionRef);
    if(!snapshot.exists)fail('Sala inexistente. Confira o código.','not-found');
    const previous=snapshot.data();
    if(previous.version!==VERSION)fail('Versão incompatível. Crie uma nova sala com a versão atual.');
    let room=previous;
    if(data.type==='leave') {
      if(room.players[uid]){room=removePlayer(room,uid,now);save(tx,room,previous);}
      if(session.data()?.code===code)tx.delete(sessionRef);return {code};
    }
    if(data.type==='join') {
      if(session.exists && session.data().code!==code && now-session.data().updatedAt<RECONNECT_MS)fail('Saia da sala atual antes de entrar em outra.');
      if(room.status==='closed')fail('Esta sala foi encerrada.');
      if(room.players[uid]?.departed)fail('Você já saiu desta partida. Crie ou entre em outra sala.');
      if(room.status!=='waiting'&&!room.players[uid])fail('A partida já foi iniciada.');
      if(room.players[uid]?.replacedByBot)fail('Seu período de reconexão terminou.');
      room=reconcilePresence(room,now);
      if(room.status==='closed')fail('Esta sala foi encerrada.');
      if(room.players[uid]?.replacedByBot)fail('Seu período de reconexão terminou.');
      if(!room.players[uid]) {
        if(Object.keys(room.players).length>=room.maxPlayers)fail('Sala cheia.');
        const used=new Set(Object.values(room.players).map(p=>p.seat));
        room.players[uid]=human(uid,data,['bottom','top','left','right'].find(s=>!used.has(s)),now);
      }
    } else member(room,uid);
    if(data.type!=='join' && now-(room.players[uid]?.lastSeen??0)>=RECONNECT_MS)fail('Seu período de reconexão terminou.');
    if(room.status==='closed')fail('Esta sala foi encerrada.');
    room={...room,players:{...room.players,[uid]:{...room.players[uid],connected:true,presence:'online',lastSeen:now}}};
    room=reconcilePresence(room,now);
    if(data.type==='heartbeat' && data.readyMatch && data.readyMatch===room.matchId)room.players[uid].ready=true;
    if(data.type==='start') {
      if(room.hostId!==uid)fail('Apenas o anfitrião pode iniciar.','permission-denied');
      if(room.status!=='waiting')fail('A sala não está aguardando jogadores.');
      if(Object.values(room.players).some(p=>!p.connected&&!p.isBot))fail('Aguarde a reconexão dos jogadores.');
      if(Object.keys(room.players).length<2)fail('Aguarde pelo menos dois jogadores.');
      const initial=startGame(room,uid);
      room={...room,...initial,status:'starting',matchId:randomUUID(),startingAt:now,turnStartedAt:null,players:Object.fromEntries(Object.values(initial.players).map(p=>[p.id,{...p,ready:!!p.isBot}]))};
    } else if(data.type==='ready') {
      if(data.matchId!==room.matchId)fail('Esta partida já mudou. Atualize a sala.');
      room.players[uid].ready=true;
    } else if(data.type==='addBot') {
      if(room.hostId!==uid||room.status!=='waiting')fail('Somente o anfitrião pode adicionar bots no lobby.','permission-denied');
      const count=Object.keys(room.players).length;if(count>=room.maxPlayers)fail('Sala cheia.');
      const id=`bot_${randomUUID()}`;const used=new Set(Object.values(room.players).map(p=>p.seat));
      room.players[id]={...human(id,{playerName:['Igor Bot','Luna Bot','Orion Bot'][count-1],avatar:`avatar${count+1}.png`},['bottom','top','left','right'].find(s=>!used.has(s)),now),isBot:true,ready:true};
    } else if(data.type==='action') {
      if(data.matchId!==room.matchId)fail('Esta partida já mudou. Atualize a sala.');
      if(typeof data.requestId!=='string'||data.requestId.length>80)fail('Ação inválida.','invalid-argument');
      if(room.receipts?.includes(`${uid}:${data.requestId}`))return {code};
      if(data.turnNumber!==room.turnNumber)fail('O turno mudou. Aguarde a atualização.');
      if(room.turnStartedAt && now-room.turnStartedAt>TURN_MS+1500 && room.phase!=='rolling')fail('O tempo deste turno terminou.');
      try {room=commitUpdates(room,applyIntent(room,uid,data.action,data.args,now),now);}catch(error){fail(error.message,'invalid-argument');}
      room.receipts=[...(room.receipts??[]),`${uid}:${data.requestId}`].slice(-128);
    } else if(!['join','resume','heartbeat'].includes(data.type))fail('Ação desconhecida.','invalid-argument');
    if(room.status==='starting'&&Object.values(room.players).every(p=>p.ready||p.isBot))room={...room,status:'playing',turnStartedAt:now};
    room=advanceGame(room,now);
    save(tx,room,previous);tx.set(sessionRef,{code,updatedAt:now});
    return {code,serverTime:now};
  });
});
// Firestore has no onDisconnect: server leases plus scheduled cleanup survive closed tabs.
export const onlineMaintenance=onSchedule({schedule:'every 1 minutes',region:'us-central1',timeoutSeconds:120},async()=>{
  let cursor=null;
  do {
    let query=db.collection('onlineState').orderBy('__name__').limit(200);if(cursor)query=query.startAfter(cursor);
    const page=await query.get();if(page.empty)break;
    for(const entry of page.docs)await db.runTransaction(async tx=>{
      const snapshot=await tx.get(entry.ref);if(!snapshot.exists)return;
      const old=snapshot.data(),now=Date.now();
      if(['closed','finished'].includes(old.status)) {
        if(now-old.updatedAt>86400000) {
          tx.delete(entry.ref);tx.delete(db.doc(`onlineRooms/${old.code}`));tx.delete(db.doc(`publicRooms/${old.code}`));
          for(const id of Object.keys(old.players))tx.delete(db.doc(`onlineRooms/${old.code}/hands/${id}`));
        }
        return;
      }
      let room=reconcilePresence(old,now);
      if(room.status==='starting'&&Object.values(room.players).every(p=>p.ready||p.isBot))room={...room,status:'playing',turnStartedAt:now};
      room=advanceGame(room,now);save(tx,room,old);
    });
    cursor=page.docs.at(-1);if(page.size<200)break;
  }while(cursor);
});
