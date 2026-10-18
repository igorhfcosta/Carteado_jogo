import { useRef, useState, type ReactNode } from "react";
import type { LanguageCode } from "../../game/state/types";
import type { OnlineRoom } from "../../services/roomService";
import { translate } from "../../i18n";
import { publicAsset } from "../../utils/assets";
import { MenuShell } from "./MenuShell";
import { OfflineSetup, type OfflineProfile } from "./SetupFields";
import { PublicRooms, RoomLobby, RoomSetup, type RoomForm } from "./OnlineViews";
import { HowToPlay } from "./HowToPlay";
import { GameSettingsModal } from "../hud/GameSettingsModal";
import { GearIcon } from "../icons/GearIcon";
import { cleanRoomForm, validRoomCode } from './menuValidation';

type MenuView='main'|'modes'|'offline'|'online'|'create-room'|'join-room'|'public-rooms'|'lobby'|'tutorial'|'how-to-play'|'settings';
const titles:Record<MenuView,string>={main:'welcome',modes:'modes',offline:'offline',online:'onlineTitle','create-room':'create','join-room':'join','public-rooms':'publicRooms',lobby:'waitingRoom',tutorial:'tutorialTitle','how-to-play':'guide',settings:'settings'};
const parents:Partial<Record<MenuView,MenuView>>={modes:'main',offline:'modes',online:'modes','create-room':'online','join-room':'online','public-rooms':'online',tutorial:'how-to-play','how-to-play':'main',settings:'main'};
type Props={language:LanguageCode;settings:ReactNode;room:OnlineRoom|null;roomCode:string;isHost:boolean;busy:boolean;error:string;connection?:string;
  onOffline:(profile:OfflineProfile)=>void;onTutorial:(profile:OfflineProfile)=>void;onCreate:(form:RoomForm,avatar:string)=>Promise<void>;onJoin:(form:RoomForm,avatar:string)=>Promise<void>;onStartRoom:()=>void;onAddBot:()=>void;onLeave:()=>void;onClearError:()=>void};
export function MainMenu(props:Props) {
  const [view,setView]=useState<MenuView>('main');
  const [profile,setProfile]=useState<OfflineProfile>({name:'',avatarPath:publicAsset('avatar/avatar1.png'),botDifficulty:'easy',playerCount:2});
  const [roomForm,setRoomForm]=useState<RoomForm>({name:'',roomName:'',maxPlayers:2,visibility:'public',code:''});
  const [error,setError]=useState('');
  const [launchBusy,setLaunchBusy]=useState(false);
  const submitLock=useRef(false);
  const active=props.roomCode?'lobby':view;
  const busy=props.busy||launchBusy;
  const t=(key:string)=>translate(props.language,key);
  const m=(key:string)=>t('menu.'+key);
  function navigate(next:MenuView){if(busy||submitLock.current)return;setError('');props.onClearError();setView(next);}
  function back(){
    if(busy||submitLock.current)return;
    if(active==='lobby'){
      if(window.confirm(m('confirmLeave'))){props.onLeave();setView('online');}return;
    }
    navigate(parents[active]??'main');
  }
  async function submitRoom(){
    if(busy||submitLock.current)return;
    const clean=cleanRoomForm(roomForm);setError('');
    if(!clean.name){setError(m('emptyName'));return;}
    if(active==='create-room'&&!clean.roomName){setError(m('emptyRoomName'));return;}
    if(active==='join-room'&&!validRoomCode(clean.code)){setError(m('invalidCode'));return;}
    setRoomForm(clean);submitLock.current=true;
    try{if(active==='create-room')await props.onCreate(clean,profile.avatarPath);else await props.onJoin(clean,profile.avatarPath);}
    finally{submitLock.current=false;}
  }
  function launch(tutorial=false){
    if(busy||submitLock.current)return;
    if(!tutorial&&!profile.name.trim()){setError(m('emptyName'));return;}
    submitLock.current=true;setLaunchBusy(true);setError('');
    try{
      if(tutorial)props.onTutorial({...profile,name:profile.name.trim()||roomForm.name.trim()||t('ui.you'),playerCount:2,botDifficulty:'easy'});
      else props.onOffline({...profile,name:profile.name.trim()});
    }catch(e){console.error('Entry launch failed',e);submitLock.current=false;setLaunchBusy(false);setError(m('operationFailed'));}
  }
  const button=(target:MenuView,label:string,primary=false,hint?:string)=><button key={target} data-menu-target={target} className={primary?'entry-primary':undefined} disabled={busy} onClick={()=>navigate(target)}><strong>{label}</strong>{hint&&<span>{hint}</span>}</button>;
  const title=active==='lobby'?(props.room?.name||m('waitingRoom')):active==='how-to-play'?t('ui.howToPlay'):m(titles[active==='settings'?'main':active]);
  return <MenuShell language={props.language} busy={busy} view={active==='settings'?'main':active} title={title} onBack={active==='main'||active==='settings'?undefined:back}>
    {(active==='main'||active==='settings')&&<><nav className="entry-actions entry-home-actions" aria-label={t('ui.title')}>
      {button('modes',m('play'),true)}{button('how-to-play',t('ui.howToPlay'))}
    </nav><button data-menu-target="settings" className="entry-settings" onClick={()=>navigate('settings')}><GearIcon size={18}/>{t('ui.settings')}</button></>}
    {active==='modes'&&<div className="entry-actions entry-mode-options">{button('offline',m('offline'),false,m('offlineHint'))}{button('online',m('online'),false,m('onlineHint'))}</div>}
    {active==='offline'&&<OfflineSetup language={props.language} profile={profile} busy={busy} onChange={setProfile} onSubmit={()=>launch()}/>}
    {active==='online'&&<><p className="entry-intro">{m('roomHint')}</p><div className="entry-actions">{button('create-room',m('create'),true)}{button('join-room',m('join'))}{button('public-rooms',m('publicRooms'))}</div></>}
    {active==='public-rooms'&&<PublicRooms language={props.language} busy={busy} onCreate={()=>navigate('create-room')} onJoin={code=>{setRoomForm({...roomForm,code});navigate('join-room');}}/>}
    {(active==='create-room'||active==='join-room')&&<RoomSetup language={props.language} mode={active} value={roomForm} onChange={setRoomForm} onSubmit={()=>void submitRoom()} busy={busy}/>}
    {active==='lobby'&&<RoomLobby language={props.language} room={props.room} code={props.roomCode} isHost={props.isHost} busy={busy} onStart={props.onStartRoom} onAddBot={props.onAddBot} connection={props.connection}/>}
    {active==='tutorial'&&<div className="entry-tutorial"><span className="entry-pill">{m('noTimer')}</span><p>{m('tutorialIntro')}</p><button disabled={busy} className="entry-primary" data-action="start-tutorial" onClick={()=>launch(true)}>{m('startTutorial')}</button><p className="entry-muted">{m('tutorialHint')}</p>{button('how-to-play',m('guide'))}</div>}
    {active==='how-to-play'&&<><div className="entry-guide-action">{button('tutorial',m('tutorial'),true)}</div><HowToPlay language={props.language}/></>}
    {active==='settings'&&<GameSettingsModal title={t('ui.settings')} closeLabel={t('ui.close')} onClose={()=>navigate('main')}>{props.settings}</GameSettingsModal>}
    {(error||props.error)&&<p className="entry-error" role="alert">{error||props.error}</p>}
  </MenuShell>;
}
