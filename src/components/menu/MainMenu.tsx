import { useState, type ReactNode } from "react";
import type { LanguageCode } from "../../game/state/types";
import type { OnlineRoom } from "../../services/roomService";
import { publicAsset } from "../../utils/assets";
import { MenuShell } from "./MenuShell";
import { OfflineSetup, type OfflineProfile } from "./SetupFields";
import { PublicRooms, RoomLobby, RoomSetup, type RoomForm } from "./OnlineViews";
import { HowToPlay } from "./HowToPlay";
import { GearIcon } from "../icons/GearIcon";

type MenuView='main'|'offline'|'online'|'create-room'|'join-room'|'public-rooms'|'lobby'|'tutorial'|'how-to-play'|'settings';
const titles:Record<MenuView,string>={main:'Escolha como deseja jogar.',offline:'Jogar offline',online:'Jogar online','create-room':'Criar sala','join-room':'Entrar em uma sala','public-rooms':'Salas públicas',lobby:'Sala de espera',tutorial:'Modo tutorial','how-to-play':'Como jogar',settings:'Configurações'};
type Props={language:LanguageCode;settings:ReactNode;room:OnlineRoom|null;roomCode:string;isHost:boolean;busy:boolean;error:string;connection?:string;
  onOffline:(profile:OfflineProfile)=>void;onTutorial:(profile:OfflineProfile)=>void;onCreate:(form:RoomForm,avatar:string)=>void;onJoin:(form:RoomForm,avatar:string)=>void;onStartRoom:()=>void;onAddBot:()=>void;onLeave:()=>void;onClearError:()=>void};
export function MainMenu(props:Props) {
  const [view,setView]=useState<MenuView>('main');
  const [profile,setProfile]=useState<OfflineProfile>({name:'',avatarPath:publicAsset('avatar/avatar1.png'),botDifficulty:'easy',playerCount:2});
  const [roomForm,setRoomForm]=useState<RoomForm>({name:'',roomName:'',maxPlayers:2,visibility:'public',code:''});
  const [error,setError]=useState('');
  const active=props.roomCode?'lobby':view;
  function navigate(next:MenuView) {if(props.busy)return;setError('');props.onClearError();setView(next);}
  function back() {
    if(props.busy)return;
    if(active==='lobby'){props.onLeave();setView('online');return;}
    navigate(active==='create-room'||active==='join-room'||active==='public-rooms'?'online':'main');
  }
  function submitRoom() {
    if(props.busy)return;
    setError('');
    if(!roomForm.name.trim()) {setError('Informe seu nome.');return;}
    if(active==='create-room' && !roomForm.roomName.trim()){setError('Informe o nome da sala.');return;}
    if(active==='join-room' && !/^[A-HJ-NP-Z2-9]{4,6}$/.test(roomForm.code.trim())){setError('Informe um código válido de 4 a 6 caracteres.');return;}
    const clean={...roomForm,name:roomForm.name.trim(),roomName:roomForm.roomName.trim(),code:roomForm.code.trim()};
    if(active==='create-room')props.onCreate(clean,profile.avatarPath);else props.onJoin(clean,profile.avatarPath);
  }
  return <MenuShell view={active} title={active==='lobby'?(props.room?.name||titles.lobby):titles[active]} onBack={active==='main'?undefined:back}>
    {active==='main' && <><nav className="entry-actions" aria-label="Menu principal">
      <button className="entry-primary" onClick={()=>navigate('offline')}>Jogar offline</button>
      <button onClick={()=>navigate('online')}>Jogar online</button>
      <button onClick={()=>navigate('tutorial')}>Tutorial</button>
      <button onClick={()=>navigate('how-to-play')}>Como jogar</button>
    </nav><button className="entry-settings" onClick={()=>navigate('settings')}><GearIcon size={17}/>Configurações</button></>}
    {active==='offline' && <OfflineSetup profile={profile} onChange={setProfile} onSubmit={()=>{if(!profile.name.trim()){setError('Informe seu nome para começar.');return;}props.onOffline({...profile,name:profile.name.trim()});}}/>}
    {active==='online' && <><p className="entry-intro">Compartilhe a mesa com outras pessoas.</p><div className="entry-actions"><button className="entry-primary" onClick={()=>navigate('create-room')}>Criar sala</button><button onClick={()=>navigate('join-room')}>Entrar em uma sala</button><button onClick={()=>navigate('public-rooms')}>Salas públicas</button></div></>}
    {active==='public-rooms' && <PublicRooms busy={props.busy} onCreate={()=>navigate('create-room')} onJoin={code=>{setRoomForm({...roomForm,code});navigate('join-room');}}/>}
    {(active==='create-room'||active==='join-room') && <RoomSetup mode={active} value={roomForm} onChange={setRoomForm} onSubmit={submitRoom} busy={props.busy}/>}
    {active==='lobby' && <RoomLobby room={props.room} code={props.roomCode} isHost={props.isHost} busy={props.busy} onStart={props.onStartRoom} onAddBot={props.onAddBot} connection={props.connection}/>}
    {active==='tutorial' && <div className="entry-tutorial"><span className="entry-pill">Sem limite de tempo</span><p>Aprenda a jogar o Carteado da Probabilidade enquanto participa de uma partida guiada.</p><button className="entry-primary" data-action="start-tutorial" onClick={()=>props.onTutorial({...profile,name:profile.name.trim()||roomForm.name.trim()||'Você',playerCount:2,botDifficulty:'easy'})}>Começar tutorial</button><p className="entry-muted">Uma partida contra um bot fácil, com cartas iniciais preparadas para aprender. Você escolhe os dados e os resultados vêm do lançamento real.</p><button onClick={()=>navigate('how-to-play')}>Abrir guia</button></div>}
    {active==='how-to-play' && <HowToPlay language={props.language}/>}
    {active==='settings' && props.settings}
    {(error||props.error) && <p className="entry-error" role="alert">{error||props.error}</p>}
  </MenuShell>;
}
