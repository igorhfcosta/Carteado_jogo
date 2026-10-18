import { useEffect, useState } from 'react';
import type { OnlineRoom, PublicRoom } from '../../services/roomService';
import { subscribeToPublicRooms } from '../../services/roomService';
import { translate } from '../../i18n';
import type { LanguageCode, PlayerCount } from '../../game/state/types';
import { PlayerCountField } from './SetupFields';
import './online.css';

export type RoomForm={name:string;roomName:string;maxPlayers:PlayerCount;visibility:'public'|'private';code:string};
export function RoomSetup({mode,value,onChange,onSubmit,busy,language}:{language:LanguageCode;mode:'create-room'|'join-room';value:RoomForm;onChange:(value:RoomForm)=>void;onSubmit:()=>void;busy:boolean}) {
 const t=(key:string)=>translate(language,'menu.'+key),create=mode==='create-room';
 return <form aria-busy={busy} noValidate onSubmit={e=>{e.preventDefault();onSubmit();}}>
  <fieldset disabled={busy} className="entry-form-fields">
   {create&&<label>{t('roomName')}<input required autoComplete="off" maxLength={40} value={value.roomName} onChange={e=>onChange({...value,roomName:e.target.value})}/></label>}
   <label>{t('name')}<input required autoComplete="nickname" maxLength={24} value={value.name} onChange={e=>onChange({...value,name:e.target.value})}/></label>
   {create?<>
    <PlayerCountField language={language} value={value.maxPlayers} onChange={maxPlayers=>onChange({...value,maxPlayers})}/>
    <label>{t('visibility')}<select value={value.visibility} onChange={e=>onChange({...value,visibility:e.target.value as RoomForm['visibility']})}><option value="public">{t('public')}</option><option value="private">{t('private')}</option></select></label>
   </>:<label>{t('code')}<input required spellCheck={false} inputMode="text" maxLength={12} autoCapitalize="characters" autoComplete="off" value={value.code} onChange={e=>onChange({...value,code:e.target.value.toUpperCase()})} placeholder="AB2D3F"/></label>}
   {value.visibility==='private'&&create&&<p className="entry-muted">{t('privateHint')}</p>}
   <button className="entry-primary" type="submit">{t(busy?(create?'creating':'joining'):(create?'create':'join'))}</button>
  </fieldset>
 </form>;
}
export function RoomLobby({room,code,isHost,busy,onStart,onAddBot,connection,language}:{language:LanguageCode;room:OnlineRoom|null;code:string;isHost:boolean;busy:boolean;onStart:()=>void;onAddBot:()=>void;connection?:string}) {
 const t=(key:string)=>translate(language,'menu.'+key);
 const [message,setMessage]=useState('');
 const players=Object.values(room?.players??{});
 return <div className="entry-lobby">
  <p className="entry-muted">{t(room?.visibility==='private'?'privateLabel':'publicLabel')}</p>
  <p role="status">{t(room?.status==='closed'?'closed':connection==='reconnecting'?'reconnecting':connection==='offline'?'disconnected':!room?'entering':'waiting')}</p>
  <div className="entry-code"><span>{t('code')}</span><strong>{code}</strong><button onClick={()=>{
   if(!navigator.clipboard){setMessage('copyManual');return;}
   void navigator.clipboard.writeText(code).then(()=>setMessage('copied'),()=>setMessage('copyManual'));
  }}>{t('copy')}</button></div>
  <p role="status">{message&&t(message)}</p>
  <ul aria-live="polite">{players.map(player=><li key={player.id}>{player.name}<small>{player.id===room?.hostId?t('host')+' · ':''}{t(player.isBot?'bot':player.presence==='reconnecting'?'reconnecting':'connected')}</small></li>)}{Array.from({length:Math.max(0,(room?.maxPlayers??2)-players.length)},(_,i)=><li className="entry-muted" key={'empty-'+i}>{t('emptySeat')}</li>)}</ul>
  {isHost&&room?.status==='waiting'?<div className="entry-lobby-actions"><button disabled={busy||connection!=='online'||players.length>=room.maxPlayers} onClick={onAddBot}>{t('addBot')}</button><button className="entry-primary" disabled={busy||connection!=='online'||players.length<2||players.some(p=>!p.connected&&!p.isBot)} onClick={onStart}>{t(busy?'preparing':'start')}</button></div>:room?.status!=='closed'&&<p className="entry-muted">{t('waitHost')}</p>}
 </div>;
}
export function PublicRooms({onJoin,onCreate,busy,language}:{language:LanguageCode;onJoin:(code:string)=>void;onCreate:()=>void;busy:boolean}) {
 const t=(key:string)=>translate(language,'menu.'+key);
 const [rooms,setRooms]=useState<PublicRoom[]>([]),[loaded,setLoaded]=useState(false),[error,setError]=useState('');
 useEffect(()=>{
  let active=true;
  const unsubscribe=subscribeToPublicRooms(value=>{if(active){setRooms(value);setLoaded(true);setError('');}},e=>{if(active){setError(e.message);setLoaded(true);}});
  return ()=>{active=false;unsubscribe();};
 },[]);
 return <div className="online-public-rooms"><p className="entry-intro">{t('publicHint')}</p>
  {!loaded&&<p role="status">{t('searching')}</p>}{error&&<p role="alert">{error}</p>}
  {loaded&&!error&&!rooms.length&&<p>{t('noRooms')}</p>}
  <ul>{rooms.map(room=><li key={room.code}><div><strong>{room.name}</strong><span>{t('host')}: {room.hostName}</span><small>{room.count}/{room.maxPlayers} · {t('open')}</small></div><button disabled={busy} onClick={()=>onJoin(room.code)}>{t('join')}</button></li>)}</ul>
  <button className="entry-primary" disabled={busy} onClick={onCreate}>{t('create')}</button>
 </div>;
}
