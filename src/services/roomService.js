import {collection,doc,onSnapshot,query,orderBy,limit} from 'firebase/firestore';
import {auth,db,ensureAnonymousAuth} from '../firebase.js';
import {onlineCommand,onlineContext,ONLINE_VERSION,onlineErrorMessage} from './onlineTransport';
export async function createRoom(options) {return (await onlineCommand({type:'create',...options,requestId:crypto.randomUUID()})).code;}
export async function joinRoom(options) {return onlineCommand({type:'join',...options});}
export async function addBotToRoom(code) {await onlineCommand({type:'addBot',code});}
export async function leaveRoom(code) {await onlineCommand({type:'leave',code});onlineContext.delete(code);}
export const getCurrentRoomUserId=()=>auth.currentUser?.uid??null;
export function subscribeToRoom(code,callback,onError) {
  let stopped=false,unsubscribe=()=>{},unsubscribeHand=()=>{};
  let room=null,hand=null;
  const emit=()=>{
    if(!room)return;
    if(room.version!==ONLINE_VERSION){onError?.(new Error('Versão incompatível. Atualize a página.'));return;}
    if(room.status==='closed'){callback(room);return;}
    const uid=auth.currentUser?.uid;
    if(!room.players[uid]||room.players[uid].replacedByBot||room.players[uid].departed){onError?.(new Error('Você não participa mais desta sala.'));return;}
    if(!hand||hand.revision!==room.revision)return;
    if(room.matchId)onlineContext.set(code,{matchId:room.matchId,turnNumber:room.turnNumber});
    callback({...room,players:{...room.players,[uid]:{...room.players[uid],hand:hand.hand}},log:[...room.log,...hand.log].sort((a,b)=>b.timestamp-a.timestamp)});
  };
  void ensureAnonymousAuth().then(user=>{
    if(stopped)return;
    const failed=error=>onError?.(new Error(onlineErrorMessage(error)));
    unsubscribe=onSnapshot(doc(db,'onlineRooms',code),snapshot=>{
      // An empty local cache is not evidence that the server room is missing.
      if(!snapshot.exists()&&snapshot.metadata.fromCache)return;
      room=snapshot.exists()?snapshot.data():null;if(!room)callback(null);else emit();
    },failed);
    unsubscribeHand=onSnapshot(doc(db,'onlineRooms',code,'hands',user.uid),snapshot=>{hand=snapshot.exists()?snapshot.data():null;emit();},failed);
  }).catch(error=>onError?.(new Error(onlineErrorMessage(error))));
  return ()=>{stopped=true;unsubscribe();unsubscribeHand();};
}
export function subscribeToPublicRooms(callback,onError) {
  let stopped=false,unsubscribe=()=>{};
  void ensureAnonymousAuth().then(()=>{
    if(stopped)return;
    unsubscribe=onSnapshot(query(collection(db,'publicRooms'),orderBy('createdAt','desc'),limit(50)),snapshot=>callback(snapshot.docs.map(d=>d.data()).filter(r=>r.version===ONLINE_VERSION && r.status==='waiting' && r.count<r.maxPlayers)),error=>onError?.(new Error(onlineErrorMessage(error))));
  }).catch(error=>onError?.(new Error(onlineErrorMessage(error))));
  return ()=>{stopped=true;unsubscribe();};
}
