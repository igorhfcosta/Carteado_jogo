import { useEffect, useState } from "react";
import type { OnlineRoom } from "../../services/roomService";
import type { PlayerCount } from "../../game/state/types";
import { PlayerCountField } from "./SetupFields";
import { subscribeToPublicRooms, type PublicRoom } from '../../services/roomService';
import './online.css';

export type RoomForm={name:string;roomName:string;maxPlayers:PlayerCount;visibility:'public'|'private';code:string};
export function RoomSetup({mode,value,onChange,onSubmit,busy}:{mode:'create-room'|'join-room';value:RoomForm;onChange:(value:RoomForm)=>void;onSubmit:()=>void;busy:boolean}) {
  const create=mode==='create-room';
  return <form noValidate onSubmit={e=>{e.preventDefault();onSubmit();}}>
    <fieldset disabled={busy} className="entry-form-fields">
      {create && <label>Nome da sala<input maxLength={40} value={value.roomName} onChange={e=>onChange({...value,roomName:e.target.value})}/></label>}
      <label>Seu nome<input autoComplete="nickname" maxLength={24} value={value.name} onChange={e=>onChange({...value,name:e.target.value})}/></label>
      {create ? <>
        <PlayerCountField value={value.maxPlayers} onChange={maxPlayers=>onChange({...value,maxPlayers})}/>
        <label>Visibilidade<select value={value.visibility} onChange={e=>onChange({...value,visibility:e.target.value as RoomForm['visibility']})}><option value="public">Pública · aparece na lista</option><option value="private">Privada · somente por código</option></select></label>
      </> : <label>Código da sala<input maxLength={6} autoCapitalize="characters" autoComplete="off" value={value.code} onChange={e=>onChange({...value,code:e.target.value.toUpperCase()})} placeholder="AB2D3F"/></label>}
      {value.visibility==='private' && create && <p className="entry-muted">A sala não aparece na lista pública. Compartilhe o código apenas com quem deseja convidar.</p>}
      <button className="entry-primary" type="submit">{busy?'Conectando…':create?'Criar sala':'Entrar'}</button>
    </fieldset>
  </form>;
}

export function RoomLobby({room,code,isHost,busy,onStart,onAddBot,connection}:{room:OnlineRoom|null;code:string;isHost:boolean;busy:boolean;onStart:()=>void;onAddBot:()=>void;connection?:string}) {
  const [message,setMessage]=useState('');
  const players=Object.values(room?.players??{});
  return <div className="entry-lobby">
    <p className="entry-muted">{room?.visibility==='private'?'Privada · somente por código':'Pública · disponível na lista enquanto houver vagas'}</p>
    <p role="status">{room?.status==='closed'?'Sala encerrada. Volte para escolher outra sala.':connection==='reconnecting'?'Reconectando…':connection==='offline'?'Conexão perdida.':!room?'Entrando na sala…':'Aguardando jogadores…'}</p>
    <div className="entry-code"><span>Código da sala</span><strong>{code}</strong><button onClick={()=>{void navigator.clipboard?.writeText(code).then(()=>setMessage('Código copiado.'),()=>setMessage('Selecione o código acima para copiar.'));}}>Copiar código</button></div>
    <p role="status">{message}</p>
    <ul aria-live="polite">{players.map(player=><li key={player.id}>{player.name}<small>{player.id===room?.hostId?'Anfitrião · ':''}{player.isBot?'Bot':player.presence==='reconnecting'?'Reconectando…':'Conectado'}</small></li>)}{Array.from({length:Math.max(0,(room?.maxPlayers??2)-players.length)},(_,i)=><li className="entry-muted" key={`empty-${i}`}>Aguardando…</li>)}</ul>
    {isHost && room?.status==='waiting' ? <div className="entry-lobby-actions"><button disabled={busy || connection!=='online' || players.length>=room.maxPlayers} onClick={onAddBot}>Adicionar bot</button><button className="entry-primary" disabled={busy || connection!=='online' || players.length<2 || players.some(p=>!p.connected&&!p.isBot)} onClick={onStart}>{busy?'Preparando…':'Iniciar partida'}</button></div>:room?.status!=='closed' && <p className="entry-muted">Aguardando o anfitrião iniciar a partida.</p>}
  </div>;
}

export function PublicRooms({onJoin,onCreate,busy}:{onJoin:(code:string)=>void;onCreate:()=>void;busy:boolean}) {
  const [rooms,setRooms]=useState<PublicRoom[]>([]),[loaded,setLoaded]=useState(false),[error,setError]=useState('');
  useEffect(()=>subscribeToPublicRooms(value=>{setRooms(value);setLoaded(true);setError('');},e=>{setError(e.message);setLoaded(true);}),[]);
  return <div className="online-public-rooms">
    {!loaded && <p role="status">Buscando salas…</p>}
    {error && <p role="alert">{error}</p>}
    {loaded && !error && !rooms.length && <p>Nenhuma sala pública disponível no momento.</p>}
    <ul>{rooms.map(room=><li key={room.code}><div><strong>{room.name}</strong><span>Anfitrião: {room.hostName}</span><small>{room.count}/{room.maxPlayers} jogadores · Aberta</small></div><button disabled={busy} onClick={()=>onJoin(room.code)}>Entrar</button></li>)}</ul>
    <button className="entry-primary" disabled={busy} onClick={onCreate}>Criar sala</button>
  </div>;
}
