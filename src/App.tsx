import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { createInitialGameState } from "./game/state/initialState";
import { useGame } from "./hooks/useGame";
import { useOnlineGame } from "./hooks/useOnlineGame";
import { GameSettingsModal } from "./components/hud/GameSettingsModal";
import { GraphicsSettings } from "./components/hud/GraphicsSettings";
import { EndGameExperience } from "./components/results/EndGameExperience";
import { GamePresentation as GameTable } from "./components/table/GamePresentation";
import { createEntryRequest } from "./components/menu/entryRequest";
import { MainMenu } from "./components/menu/MainMenu";
import { TutorialSession } from "./tutorial/TutorialSession";
import type { OfflineProfile } from "./components/menu/SetupFields";
import type { RoomForm } from "./components/menu/OnlineViews";
import { translate } from "./i18n";
import { publicAsset } from "./utils/assets";
import {
  addBotToRoom,
  createRoom,
  getCurrentRoomUserId,
  joinRoom,
  leaveRoom,
  subscribeToRoom,
  type OnlineRoom,
} from "./services/roomService";
import { startOnlineGame } from "./services/onlineGameService";
import { onlineCommand } from "./services/onlineTransport";
import { useOnlineConnection } from "./hooks/useOnlineConnection";
import type {
  LanguageCode,
} from "./game/state/types";

const GAME_FONT_FAMILY =
  'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

type MenuPanel = "settings" | "online" | "onlineLobby" | null;

function App() {
  const game = useGame();
  const { state, actions } = game;
  const [launchProfile, setLaunchProfile] = useState<OfflineProfile | null>(null);
  const [tutorialProfile, setTutorialProfile] = useState<OfflineProfile | null>(null);
  const stagingState=useMemo(()=>{
    if(!launchProfile)return null;
    const preview=createInitialGameState({playerCount:launchProfile.playerCount});
    return {...preview,players:preview.players.map((player,index)=>({...player,hand:[],
      ...(index===0?{name:launchProfile.name,avatarPath:launchProfile.avatarPath}:{})}))};
  },[launchProfile]);
  const [menuPanel, setMenuPanel] = useState<MenuPanel>(null);
  const [onlineRoomCode, setOnlineRoomCode] = useState("");
  const [onlineRoom, setOnlineRoom] = useState<OnlineRoom | null>(null);
  const [onlineError, setOnlineError] = useState("");
  const [onlineLoading, setOnlineLoading] = useState(false);
  const entryRequest=useRef(createEntryRequest());
  const acceptedEntryCode=useRef('');
  useEffect(()=>{
    // Each effect lifetime gets its own guard, including React StrictMode remounts.
    const guard=createEntryRequest();entryRequest.current=guard;
    return ()=>guard.dispose();
  },[]);
  const [onlinePreparedMatch,setOnlinePreparedMatch]=useState<string|null>(null);
  const {connection,clockOffset}=useOnlineConnection(onlineRoomCode,setOnlineError,onlinePreparedMatch);
  const [confirmAction, setConfirmAction] = useState<"restart" | "exit" | null>(
    null
  );
  const [isFullscreenMode, setIsFullscreenMode] = useState(false);
  const t = (key: string, params?: Record<string, string | number | undefined>) =>
    translate(state.language, key, params);
  const onlineGame = useOnlineGame({
    room: onlineRoom,
    roomCode: onlineRoomCode,
    language: state.language,
    sound: state.sound,
    connection,clockOffset,
  });

  useEffect(() => {
    const syncFullscreenMode = () => {
      setIsFullscreenMode(Boolean(document.fullscreenElement));
    };

    document.addEventListener("fullscreenchange", syncFullscreenMode);
    return () => {
      document.removeEventListener("fullscreenchange", syncFullscreenMode);
    };
  }, []);

  const toggleFullscreenMode = () => {
    if (isFullscreenMode) {
      setIsFullscreenMode(false);
      if (document.fullscreenElement) {
        const exitRequest = document.exitFullscreen?.();
        void exitRequest?.catch(() => undefined);
      }
      return;
    }

    setIsFullscreenMode(true);
    const fullscreenRequest = document.documentElement.requestFullscreen?.();
    void fullscreenRequest?.catch(() => undefined);
  };

  useEffect(() => {
    if (!onlineRoomCode) return;

    const unsubscribe = subscribeToRoom(onlineRoomCode, (room) => {
      setOnlineRoom(room);
      if (!room) {
        setOnlineError(translate(state.language, "online.roomNotFound"));
      }
      if(room && room.status!=='closed')setOnlineError(current=>current===translate(state.language,"online.roomNotFound")?'':current);
      if(room?.status==='closed')setOnlineError('Esta sala foi encerrada. Volte para escolher outra sala.');
    }, error => setOnlineError(error.message));

    return unsubscribe;
  }, [onlineRoomCode, state.language]);

  useEffect(() => {
    if (!onlineRoomCode) return;

    localStorage.setItem('carteado-online-room',onlineRoomCode);
  }, [onlineRoomCode]);

  useEffect(()=>{
    const code=localStorage.getItem('carteado-online-room');if(!code)return;
    let cancelled=false,timer=0;
    const restore=async()=>{
      setOnlineLoading(true);
      try {
        await onlineCommand({type:'resume',code});
        if(!cancelled){setOnlineRoomCode(code);setOnlineError('');}
      } catch(error) {
        if(cancelled)return;
        setOnlineError(error instanceof Error?error.message:'Não foi possível recuperar a sala.');
        const key=(error as {code?:string}).code;
        if(['functions/not-found','functions/permission-denied','functions/failed-precondition'].includes(key??''))localStorage.removeItem('carteado-online-room');
        else timer=window.setTimeout(()=>void restore(),10000);
      } finally {if(!cancelled)setOnlineLoading(false);}
    };
    void restore();return()=>{cancelled=true;window.clearTimeout(timer);};
  },[]);

  const handleEntryFailure = (error:unknown) => {
    console.error('Online entry failed',error);
    setOnlineError(error instanceof Error && error.message==='entry-timeout' ? t('menu.timeout') : error instanceof Error ? error.message : t('online.genericError'));
    setOnlineLoading(false);
  };
  const handleCreateOnlineRoom = async (form: RoomForm, avatar: string) => {
    if(onlineLoading||entryRequest.current.busy)return;
    if(!form.name.trim()){setOnlineError(t('online.emptyName'));return;}
    setOnlineError('');setOnlineLoading(true);
    await entryRequest.current.run(()=>createRoom({playerName:form.name.trim(),avatar,maxPlayers:form.maxPlayers,roomName:form.roomName.trim(),visibility:form.visibility}),code=>{
      acceptedEntryCode.current=code;setOnlineRoomCode(code);setMenuPanel('onlineLobby');setOnlineLoading(false);
    },code=>acceptedEntryCode.current===code?Promise.resolve():leaveRoom(code),handleEntryFailure);
  };
  const handleJoinOnlineRoom = async (form: RoomForm, avatar: string) => {
    if(onlineLoading||entryRequest.current.busy)return;
    if(!form.name.trim()){setOnlineError(t('online.emptyName'));return;}
    if(!form.code.trim()){setOnlineError(t('online.emptyCode'));return;}
    setOnlineError('');setOnlineLoading(true);
    await entryRequest.current.run(()=>joinRoom({code:form.code.trim().toUpperCase(),playerName:form.name.trim(),avatar}),result=>{
      acceptedEntryCode.current=result.code;setOnlineRoomCode(result.code);setMenuPanel('onlineLobby');setOnlineLoading(false);
    },result=>acceptedEntryCode.current===result.code?Promise.resolve():leaveRoom(result.code),handleEntryFailure);
  };

  const handleStartOnlineRoom = async () => {
    if (!onlineRoomCode || onlineLoading || entryRequest.current.busy) return;

    setOnlineError("");
    setOnlineLoading(true);

    try {
      await startOnlineGame(onlineRoomCode);
    } catch (error) {
      setOnlineError(error instanceof Error ? error.message : t("online.genericError"));
    } finally {
      setOnlineLoading(false);
    }
  };

  const handleAddOnlineBot = async () => {
    if (!onlineRoomCode || onlineLoading || entryRequest.current.busy) return;

    setOnlineError("");
    setOnlineLoading(true);

    try {
      await addBotToRoom(onlineRoomCode);
    } catch (error) {
      setOnlineError(error instanceof Error ? error.message : t("online.genericError"));
    } finally {
      setOnlineLoading(false);
    }
  };

  const resetOnlineRoom = () => {
    acceptedEntryCode.current='';
    localStorage.removeItem('carteado-online-room');
    setOnlinePreparedMatch(null);
    setOnlineRoomCode("");
    setOnlineRoom(null);
    setOnlineError("");
    setMenuPanel("online");
  };

  const handleLeaveOnlineRoom = async () => {
    const roomCode = onlineRoomCode;
    if(!navigator.onLine){resetOnlineRoom();return;}

    setOnlineError("");
    setOnlineLoading(true);

    try {
      if (roomCode) {
        await leaveRoom(roomCode);
      }
      resetOnlineRoom();
    } catch (error) {
      const code=(error as {code?:string}).code;
      if(['functions/not-found','functions/permission-denied'].includes(code??''))resetOnlineRoom();
      else setOnlineError(error instanceof Error ? error.message : t("online.genericError"));
    } finally {
      setOnlineLoading(false);
    }
  };

  const handleLeaveOnlineMatch = () => {
    if (!window.confirm(t("online.confirmLeaveMatch"))) return;
    void handleLeaveOnlineRoom();
  };

  const reconnectingPlayers=Object.values(onlineRoom?.players??{}).filter(player=>
    player.id!==getCurrentRoomUserId()&&!player.isBot&&player.presence==='reconnecting'
  );

  if (onlineRoomCode && (onlineRoom?.status === "starting" || onlineRoom?.status === "playing" || onlineRoom?.status === "finished")) {
    return (
      <>
        <style>{menuResponsiveStyles}</style>
        {(connection!=='online'||onlineError||onlineGame.actionError||reconnectingPlayers.length>0) && <div className="online-connection-notice" role="status">{onlineError||onlineGame.actionError||(connection==='online'?`${reconnectingPlayers.map(player=>player.name).join(', ')}: reconectando…`:connection==='offline'?'Conexão perdida. Volte ao menu para entrar novamente.':'Reconectando… Sua vaga está reservada por até 90 segundos.')}<button onClick={()=>void handleLeaveOnlineRoom()}>Sair da sala</button></div>}
        <EndGameExperience state={onlineGame.state} localPlayerId={onlineGame.derived.humanPlayer?.id} online onMenu={handleLeaveOnlineRoom}>
        <GameTable
          game={onlineGame}
          isFullscreenMode={isFullscreenMode}
          onOpenSettings={() => setMenuPanel("settings")}
          waitingForPlayers={onlineRoom.status==='starting'}
          onScenePrepared={()=>setOnlinePreparedMatch(onlineRoom.matchId??null)}
          onCancel={()=>void handleLeaveOnlineRoom()}
        />
        </EndGameExperience>

        {menuPanel === "settings" && !confirmAction && state.status !== "finished" && onlineRoom?.status !== "finished" && (
          <GameSettingsModal title={t("ui.settings")} closeLabel={t("ui.close")} onClose={() => setMenuPanel(null)}>
              <SettingsPanel inMatch
                canManageMatch={false}
                isFullscreenMode={isFullscreenMode}
                language={state.language}
                soundVolume={state.sound.effectsVolume}
                onChangeLanguage={actions.setLanguage}
                onChangeSoundVolume={actions.setSoundVolume}
                onToggleFullscreen={toggleFullscreenMode}
                onRequestLeaveOnline={handleLeaveOnlineMatch}
                t={t}
              />
            </GameSettingsModal>
        )}
      </>
    );
  }

  if (tutorialProfile) return <TutorialSession profile={tutorialProfile} initialSettings={{language:state.language,sound:state.sound}}
    isFullscreenMode={isFullscreenMode} onToggleFullscreen={toggleFullscreenMode} onExit={() => setTutorialProfile(null)} />;

  if (state.status === "idle" && !launchProfile) {
    return <MainMenu language={state.language} room={onlineRoom} roomCode={onlineRoomCode}
      isHost={onlineRoom?.hostId===getCurrentRoomUserId()} busy={onlineLoading} error={onlineError} connection={connection}
      onOffline={profile=>{setMenuPanel(null);setLaunchProfile(profile);}}
      onTutorial={profile=>{setMenuPanel(null);setTutorialProfile(profile);}}
      onCreate={handleCreateOnlineRoom} onJoin={handleJoinOnlineRoom}
      onStartRoom={handleStartOnlineRoom} onAddBot={handleAddOnlineBot} onLeave={handleLeaveOnlineRoom}
      onClearError={()=>setOnlineError("")}
      settings={<SettingsPanel canManageMatch={false} isFullscreenMode={isFullscreenMode}
        language={state.language} soundVolume={state.sound.effectsVolume}
        onChangeLanguage={actions.setLanguage} onChangeSoundVolume={actions.setSoundVolume}
        onToggleFullscreen={toggleFullscreenMode} t={t}/>}/>;
  }

  return (
    <>
      <style>{menuResponsiveStyles}</style>
      <EndGameExperience state={state} localPlayerId={game.derived.humanPlayer?.id} onReplay={() => { setMenuPanel(null); setConfirmAction(null); actions.restartGame(); }} onMenu={() => { setMenuPanel(null); setConfirmAction(null); actions.resetGame(); }}>
      <GameTable
        game={stagingState ? {...game,state:{...stagingState,language:state.language,sound:state.sound}} : game}
        onPrepared={launchProfile ? () => { actions.startGame(launchProfile); setLaunchProfile(null); } : undefined}
        onCancel={() => { setLaunchProfile(null); actions.resetGame(); }}
        isFullscreenMode={isFullscreenMode}
        onOpenSettings={() => setMenuPanel("settings")}
      />
      </EndGameExperience>

      {menuPanel === "settings" && !confirmAction && state.status !== "finished" && onlineRoom?.status !== "finished" && (
        <GameSettingsModal title={t("ui.settings")} closeLabel={t("ui.close")} onClose={() => setMenuPanel(null)}>
              <SettingsPanel inMatch
              canManageMatch
              isFullscreenMode={isFullscreenMode}
              language={state.language}
              soundVolume={state.sound.effectsVolume}
              onChangeLanguage={actions.setLanguage}
              onChangeSoundVolume={actions.setSoundVolume}
              onToggleFullscreen={toggleFullscreenMode}
              onRequestRestart={() => setConfirmAction("restart")}
              onRequestExit={() => setConfirmAction("exit")}
              t={t}
            />
            </GameSettingsModal>
      )}

      {confirmAction && state.status !== "finished" && (
        <div className="app-modal-overlay" style={styles.modalOverlay} onClick={() => setConfirmAction(null)}>
          <div
            className="app-modal-card"
            style={{ ...styles.modalCard, ...styles.confirmCard }}
            onClick={(event) => event.stopPropagation()}
          >
            <h2 style={styles.modalTitle}>
              {confirmAction === "restart"
                ? t("ui.confirmRestartTitle")
                : t("ui.confirmExitTitle")}
            </h2>
            <p style={styles.modalText}>
              {confirmAction === "restart"
                ? t("ui.confirmRestartText")
                : t("ui.confirmExitText")}
            </p>
            <div className="modal-actions" style={styles.modalActions}>
              <button
                type="button"
                style={styles.modalClose}
                onClick={() => setConfirmAction(null)}
              >
                {t("ui.continueGame")}
              </button>
              <button
                type="button"
                style={styles.modalPrimary}
                onClick={() => {
                  if (confirmAction === "restart") {
                    actions.restartGame();
                  } else {
                    actions.resetGame();
                  }
                  setConfirmAction(null);
                  setMenuPanel(null);
                }}
              >
                {confirmAction === "restart" ? t("ui.yesRestart") : t("ui.yesExit")}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

const menuResponsiveStyles = `
  .volume-slider {
    appearance: none;
    width: 100%;
    height: 18px;
    border-radius: 999px;
    background: linear-gradient(180deg, rgba(18,0,47,.95), rgba(18,0,47,.95));
    border: 1px solid rgba(168,85,247,.28);
    box-shadow: inset 0 2px 8px rgba(0,0,0,.45), 0 0 18px rgba(95,34,200,.14);
    cursor: pointer;
    padding: 0;
  }

  .volume-slider::-webkit-slider-runnable-track {
    height: 18px;
    border-radius: 999px;
    background: linear-gradient(90deg, rgba(95,34,200,.96), rgba(139,61,241,.9));
    box-shadow: inset 0 1px 0 rgba(255,255,255,.2);
  }

  .volume-slider::-webkit-slider-thumb {
    appearance: none;
    width: 28px;
    height: 28px;
    margin-top: -5px;
    border-radius: 999px;
    border: 3px solid rgba(255,255,255,.86);
    background: radial-gradient(circle at 35% 30%, #ffffff, #a855f7 38%, #5f22c8 100%);
    box-shadow: 0 0 18px rgba(139,61,241,.82), 0 8px 18px rgba(0,0,0,.32);
  }

  .volume-slider::-moz-range-track {
    height: 18px;
    border-radius: 999px;
    background: linear-gradient(90deg, rgba(95,34,200,.96), rgba(139,61,241,.9));
    box-shadow: inset 0 1px 0 rgba(255,255,255,.2);
  }

  .volume-slider::-moz-range-thumb {
    width: 24px;
    height: 24px;
    border-radius: 999px;
    border: 3px solid rgba(255,255,255,.86);
    background: radial-gradient(circle at 35% 30%, #ffffff, #a855f7 38%, #5f22c8 100%);
    box-shadow: 0 0 18px rgba(139,61,241,.82), 0 8px 18px rgba(0,0,0,.32);
  }

  .language-switch {
    position: relative;
  }

  .language-option {
    transform: scale(.98);
    opacity: .72;
    transition: flex .2s ease, transform .2s ease, opacity .2s ease, box-shadow .2s ease, border-color .2s ease, background .2s ease;
  }

  .language-option--active {
    flex: 1.28 !important;
    transform: scale(1);
    opacity: 1;
    border-color: rgba(139,61,241,.95) !important;
    background: linear-gradient(180deg, #8b3df1, #5f22c8) !important;
    box-shadow: 0 12px 24px rgba(0,0,0,.32), 0 0 18px rgba(95,34,200,.45), inset 0 1px 0 rgba(255,255,255,.22) !important;
  }

  .profile-modal-overlay {
    background:
      radial-gradient(circle at 50% 22%, rgba(43,11,99,.2), transparent 24%),
      radial-gradient(circle at 50% 100%, rgba(43,11,99,.26), transparent 30%),
      linear-gradient(180deg, rgba(18,0,47,.92), rgba(18,0,47,.96)) !important;
  }

  .profile-modal-card::before {
    content: "";
    position: absolute;
    inset: 10px;
    border: 1px solid rgba(95,34,200,.44);
    clip-path: polygon(2.5% 0, 97.5% 0, 100% 3.2%, 100% 96.8%, 97.5% 100%, 2.5% 100%, 0 96.8%, 0 3.2%);
    pointer-events: none;
    box-shadow:
      inset 0 0 24px rgba(95,34,200,.2),
      0 0 18px rgba(95,34,200,.18);
  }

  .profile-modal-card::after {
    content: "";
    position: absolute;
    inset: 0;
    pointer-events: none;
    border-radius: inherit;
    background:
      linear-gradient(90deg, transparent 0 14%, rgba(95,34,200,.08) 50%, transparent 86%),
      radial-gradient(circle at 16% 18%, rgba(95,34,200,.15), transparent 18%),
      radial-gradient(circle at 84% 18%, rgba(95,34,200,.11), transparent 20%);
    opacity: .9;
  }

  .profile-section-title {
    text-shadow: 0 0 12px rgba(139,61,241,.55);
  }

  .profile-input::placeholder {
    color: rgba(218,199,255,.55);
  }

  .difficulty-card--easy.difficulty-card--selected {
    border-color: rgba(150,255,105,.55) !important;
    box-shadow: 0 0 18px rgba(142,255,84,.16), inset 0 0 18px rgba(91,255,75,.07) !important;
  }

  .difficulty-card--hard.difficulty-card--selected {
    border-color: rgba(242,169,46,.55) !important;
    box-shadow: 0 0 18px rgba(242,169,46,.14), inset 0 0 18px rgba(242,169,46,.07) !important;
  }

  .difficulty-card--impossible.difficulty-card--selected {
    border-color: rgba(255,77,98,.55) !important;
    box-shadow: 0 0 18px rgba(255,77,98,.14), inset 0 0 18px rgba(255,77,98,.07) !important;
  }

  .difficulty-card--easy .difficulty-name {
    color: #9cff67 !important;
  }

  .difficulty-card--hard .difficulty-name {
    color: #ffc245 !important;
  }

  .difficulty-card--impossible .difficulty-name {
    color: #ff5d70 !important;
  }

  .menu-content::before {
    content: "";
    position: absolute;
    width: min(520px, 76vw);
    aspect-ratio: 1;
    top: -82px;
    left: 50%;
    transform: translateX(-50%);
    border-radius: 999px;
    background:
      radial-gradient(circle, rgba(139,61,241,.3), rgba(43,11,99,.13) 42%, transparent 72%);
    filter: blur(8px);
    opacity: .88;
    z-index: -1;
    animation: menuLogoAura 4200ms ease-in-out infinite;
  }

  .menu-card-rain {
    position: absolute;
    width: 48px;
    height: 70px;
    border-radius: 8px;
    border: 1px solid rgba(255,255,255,.42);
    background-image: url("${publicAsset("cards/back.png")}");
    background-size: cover;
    background-position: center;
    box-shadow: 0 16px 30px rgba(0,0,0,.34), 0 0 18px rgba(139,61,241,.24);
    pointer-events: none;
    z-index: 1;
    opacity: 0;
    animation: menuCardFall 8800ms linear infinite;
  }

  .menu-card-rain--one {
    left: 14%;
    top: -92px;
    animation-delay: -1200ms;
    animation-duration: 9400ms;
  }

  .menu-card-rain--two {
    left: 82%;
    top: -110px;
    width: 42px;
    height: 62px;
    animation-delay: -4200ms;
    animation-duration: 10400ms;
  }

  .menu-card-rain--three {
    left: 26%;
    top: -120px;
    width: 38px;
    height: 56px;
    animation-delay: -6800ms;
    animation-duration: 11600ms;
    opacity: 0;
  }

  .menu-card-rain--four {
    left: 68%;
    top: -96px;
    width: 52px;
    height: 76px;
    animation-delay: -8200ms;
    animation-duration: 12800ms;
  }

  .menu-dice-orb {
    position: absolute;
    width: 54px;
    height: 54px;
    display: grid;
    place-items: center;
    border-radius: 16px;
    border: 1px solid rgba(168,85,247,.28);
    background:
      linear-gradient(180deg, rgba(43,11,99,.42), rgba(18,0,47,.58));
    color: rgba(218,199,255,.84);
    font-size: 13px;
    font-weight: 950;
    box-shadow:
      0 14px 34px rgba(0,0,0,.34),
      0 0 22px rgba(95,34,200,.2),
      inset 0 1px 0 rgba(255,255,255,.1);
    pointer-events: none;
    z-index: 1;
    animation: menuDiceFloat 5200ms ease-in-out infinite;
  }

  .menu-dice-orb--one {
    left: 22%;
    top: 21%;
    transform: rotate(-14deg);
  }

  .menu-dice-orb--two {
    right: 26%;
    top: 18%;
    width: 46px;
    height: 46px;
    animation-delay: -1800ms;
    transform: rotate(12deg);
  }

  .menu-dice-orb--three {
    right: 16%;
    bottom: 22%;
    width: 50px;
    height: 50px;
    animation-delay: -3200ms;
    transform: rotate(-8deg);
  }

  .menu-light-trail {
    position: absolute;
    width: 260px;
    height: 1px;
    pointer-events: none;
    z-index: 1;
    background: linear-gradient(90deg, transparent, rgba(139,61,241,.58), transparent);
    box-shadow: 0 0 14px rgba(139,61,241,.42);
    opacity: .42;
    animation: menuTrailSweep 6200ms ease-in-out infinite;
  }

  .menu-light-trail--one {
    left: 10%;
    top: 32%;
    transform: rotate(-18deg);
  }

  .menu-light-trail--two {
    right: 8%;
    bottom: 31%;
    animation-delay: -3000ms;
    transform: rotate(16deg);
  }

  @keyframes menuLogoAura {
    0%, 100% {
      opacity: .58;
      transform: translateX(-50%) scale(.96);
    }
    50% {
      opacity: .98;
      transform: translateX(-50%) scale(1.06);
    }
  }

  @keyframes menuCardFall {
    0% {
      opacity: 0;
      transform: translateY(-10vh) rotate(-18deg) scale(.9);
    }
    12% {
      opacity: .5;
    }
    72% {
      opacity: .34;
    }
    100% {
      opacity: 0;
      transform: translateY(118vh) rotate(22deg) scale(1.04);
    }
  }

  @keyframes menuDiceFloat {
    0%, 100% {
      translate: 0 0;
      opacity: .42;
      filter: brightness(.9);
    }
    50% {
      translate: 0 -18px;
      opacity: .76;
      filter: brightness(1.16);
    }
  }

  @keyframes menuTrailSweep {
    0%, 100% {
      opacity: .16;
      scale: .8 1;
    }
    45%, 58% {
      opacity: .58;
      scale: 1.15 1;
    }
  }

  .profile-divider::before,
  .profile-divider::after {
    content: "";
    height: 1px;
    flex: 1;
    background: linear-gradient(90deg, transparent, rgba(95,34,200,.45));
    box-shadow: 0 0 8px rgba(95,34,200,.35);
  }

  .profile-divider::after {
    background: linear-gradient(90deg, rgba(95,34,200,.45), transparent);
  }

  .profile-start-button::before {
    content: "";
    position: absolute;
    inset: 5px;
    border: 1px solid rgba(255,255,255,.16);
    border-radius: 13px;
    pointer-events: none;
    box-shadow: inset 0 0 18px rgba(255,255,255,.08);
  }

  .profile-back-button::before {
    content: "";
    position: absolute;
    inset: 5px;
    border: 1px solid rgba(255,255,255,.1);
    border-radius: 13px;
    pointer-events: none;
  }

  .profile-start-button::after {
    content: "";
    position: absolute;
    inset: 0;
    pointer-events: none;
    background:
      linear-gradient(90deg, transparent, rgba(255,255,255,.2), transparent),
      radial-gradient(circle at 50% 0%, rgba(255,255,255,.3), transparent 35%);
    transform: translateX(-80%);
    opacity: .55;
    transition: transform .45s ease;
  }

  .profile-start-button:hover::after {
    transform: translateX(80%);
  }

  .profile-start-button:hover,
  .profile-back-button:hover,
  .avatar-option:hover,
  .difficulty-card:hover {
    transform: translateY(-2px);
  }

  .profile-start-button:hover {
    box-shadow:
      0 0 22px rgba(139,61,241,.62),
      0 10px 24px rgba(0,0,0,.46),
      inset 0 1px 0 rgba(255,255,255,.3),
      inset 0 -14px 28px rgba(26,6,66,.28) !important;
  }

  .profile-back-button:hover {
    border-color: rgba(168,85,247,.5) !important;
    box-shadow:
      0 0 14px rgba(95,34,200,.22),
      0 8px 18px rgba(0,0,0,.34),
      inset 0 1px 0 rgba(255,255,255,.12) !important;
  }

  .profile-crystal {
    position: absolute;
    width: 74px;
    height: 140px;
    z-index: 0;
    opacity: .7;
    background:
      linear-gradient(135deg, rgba(168,85,247,.84), rgba(43,11,99,.22) 42%, rgba(26,6,66,.7)),
      linear-gradient(45deg, transparent 0 42%, rgba(255,255,255,.3) 43% 46%, transparent 48%);
    clip-path: polygon(42% 0, 90% 24%, 72% 100%, 20% 82%, 0 30%);
    filter: drop-shadow(0 0 18px rgba(95,34,200,.62));
    pointer-events: none;
  }

  .profile-crystal--left {
    left: 5vw;
    top: 30vh;
    transform: rotate(-23deg) scale(1.05);
  }

  .profile-crystal--right {
    right: 5vw;
    top: 22vh;
    transform: rotate(22deg) scale(1.12);
  }

  .profile-crystal--lower-left {
    left: 10vw;
    bottom: 9vh;
    transform: rotate(28deg) scale(.72);
  }

  .profile-crystal--lower-right {
    right: 8vw;
    bottom: 18vh;
    transform: rotate(-31deg) scale(.86);
  }

  .profile-spark {
    position: absolute;
    z-index: 0;
    width: 4px;
    height: 4px;
    border-radius: 999px;
    background: #8b3df1;
    box-shadow: 0 0 18px 5px rgba(139,61,241,.62);
    pointer-events: none;
  }

  .profile-spark--one {
    left: 31%;
    top: 7%;
  }

  .profile-spark--two {
    right: 34%;
    top: 6%;
  }

  .profile-spark--three {
    right: 8%;
    top: 11%;
  }

  @media (max-width: 720px) {
    .menu-content {
      width: 100% !important;
      gap: 10px !important;
      margin-top: 10px !important;
    }

    .menu-logo {
      width: min(330px, 86vw) !important;
      max-height: 38vh !important;
    }

    .menu-card-rain {
      width: 34px !important;
      height: 50px !important;
      opacity: .42;
    }

    .menu-card-rain--three,
    .menu-card-rain--four,
    .menu-dice-orb--three,
    .menu-light-trail {
      display: none !important;
    }

    .menu-dice-orb {
      width: 40px !important;
      height: 40px !important;
      border-radius: 12px !important;
      font-size: 10px !important;
      opacity: .5;
    }

    .menu-dice-orb--one {
      left: 9% !important;
      top: 28% !important;
    }

    .menu-dice-orb--two {
      right: 8% !important;
      top: 24% !important;
    }

    .menu-responsive-button {
      grid-template-columns: 1fr !important;
      height: 48px !important;
      border-radius: 16px !important;
      padding: 0 14px !important;
    }

    .menu-responsive-button span {
      width: auto !important;
      height: auto !important;
      font-size: 18px !important;
      line-height: 1 !important;
      white-space: nowrap !important;
    }

    .app-modal-overlay {
      padding: 14px !important;
      place-items: center !important;
    }

    .app-modal-card {
      width: 100% !important;
      max-height: calc(100dvh - 28px) !important;
      overflow-y: auto !important;
      padding: 14px !important;
      border-radius: 15px !important;
      box-sizing: border-box !important;
    }

    .profile-modal-card {
      width: 100% !important;
      max-height: calc(100dvh - 28px) !important;
      min-height: 0 !important;
      padding: 24px 14px 18px !important;
    }

    .profile-modal-card::before {
      inset: 7px !important;
    }

    .profile-name-section {
      grid-template-columns: 1fr !important;
      gap: 14px !important;
      justify-items: center !important;
    }

    .profile-name-column {
      width: 100% !important;
    }

    .profile-emblem {
      width: 92px !important;
      height: 92px !important;
    }

    .profile-section {
      gap: 14px !important;
    }

    .avatar-grid {
      grid-template-columns: repeat(2, minmax(0, 132px)) !important;
      gap: 12px !important;
    }

    .avatar-option {
      width: 132px !important;
      height: 150px !important;
      padding: 6px !important;
    }

    .online-mode-grid,
    .online-avatar-grid {
      grid-template-columns: 1fr !important;
    }

    .online-avatar-grid {
      grid-template-columns: repeat(4, minmax(0, 1fr)) !important;
    }

    .online-player-list {
      max-height: 32vh !important;
      overflow-y: auto !important;
    }

    .player-count-row,
    .difficulty-row {
      grid-template-columns: 1fr !important;
      gap: 10px !important;
    }

    .player-count-row button {
      min-height: 74px !important;
    }

    .difficulty-row button {
      min-height: 118px !important;
      padding: 14px 10px !important;
    }

    .profile-start-button {
      width: 100% !important;
      height: 56px !important;
      font-size: 20px !important;
      margin-top: 6px !important;
    }

    .profile-actions {
      display: grid !important;
      grid-template-columns: 1fr !important;
      gap: 10px !important;
      margin-top: 8px !important;
    }

    .profile-back-button {
      width: 100% !important;
      height: 48px !important;
    }

    .modal-actions {
      display: grid !important;
      grid-template-columns: 1fr 1fr !important;
      gap: 8px !important;
    }

    .modal-actions button {
      width: 100% !important;
      padding: 0 10px !important;
    }
  }

  @media (max-width: 760px) {
    .result-panel {
      width: 100% !important;
      max-height: calc(100dvh - 28px) !important;
      overflow-y: auto !important;
      border-radius: 18px !important;
    }

    .final-result-grid {
      grid-template-columns: 1fr !important;
    }
  }

  .result-panel {
    animation: resultPanelIn 560ms cubic-bezier(.2,.9,.2,1) both;
  }

  .result-panel--win {
    animation: resultPanelIn 560ms cubic-bezier(.2,.9,.2,1) both, victoryGlow 2600ms ease-in-out infinite;
  }

  .result-panel--loss {
    animation: resultPanelIn 560ms cubic-bezier(.2,.9,.2,1) both, defeatPanelPulse 2600ms ease-in-out infinite;
  }

  .victory-confetti {
    position: absolute;
    inset: 0;
    pointer-events: none;
    z-index: 1;
    opacity: .82;
    background-repeat: repeat;
    animation: confettiFall 3200ms linear infinite;
  }

  .victory-confetti--one {
    background-image:
      radial-gradient(circle, rgba(255,218,112,.95) 0 2px, transparent 3px),
      radial-gradient(circle, rgba(139,61,241,.88) 0 2px, transparent 3px);
    background-size: 96px 116px, 132px 92px;
    background-position: 18px -12px, 72px -40px;
  }

  .victory-confetti--two {
    opacity: .58;
    animation-duration: 4200ms;
    background-image:
      linear-gradient(45deg, rgba(255,220,125,.92) 0 7px, transparent 7px),
      linear-gradient(-45deg, rgba(168,85,247,.82) 0 7px, transparent 7px);
    background-size: 140px 120px, 112px 148px;
    background-position: 40px -80px, 120px -34px;
  }

  .victory-confetti--three {
    opacity: .38;
    animation-duration: 5400ms;
    background-image:
      radial-gradient(circle, rgba(255,255,255,.75) 0 1px, transparent 2px),
      radial-gradient(circle, rgba(255,209,82,.7) 0 1px, transparent 2px);
    background-size: 74px 88px, 118px 104px;
    background-position: 12px -20px, 88px -60px;
  }

  .victory-card-float {
    position: absolute;
    width: 48px;
    height: 70px;
    border-radius: 8px;
    border: 1px solid rgba(255,255,255,.68);
    background-image: url("${publicAsset("cards/back.png")}");
    background-size: cover;
    background-position: center;
    box-shadow: 0 10px 24px rgba(0,0,0,.28), 0 0 18px rgba(139,61,241,.32);
    pointer-events: none;
    z-index: 1;
    opacity: 0;
    animation: victoryCardRise 3600ms ease-in-out infinite;
  }

  .victory-card-float--one {
    left: 18%;
    bottom: -90px;
    animation-delay: 120ms;
  }

  .victory-card-float--two {
    left: 76%;
    bottom: -110px;
    transform: rotate(10deg);
    animation-delay: 680ms;
  }

  .victory-card-float--three {
    left: 48%;
    bottom: -120px;
    transform: rotate(-9deg);
    animation-delay: 1180ms;
  }

  .defeat-pulse {
    position: absolute;
    inset: -12%;
    pointer-events: none;
    z-index: 1;
    background:
      radial-gradient(circle at 50% 48%, transparent 0 34%, rgba(112,13,44,.12) 58%, rgba(35,0,16,.42) 100%);
    animation: defeatPulse 2400ms ease-in-out infinite;
  }

  @keyframes resultPanelIn {
    0% {
      opacity: 0;
      transform: translateY(14px) scale(.96);
    }
    100% {
      opacity: 1;
      transform: translateY(0) scale(1);
    }
  }

  @keyframes victoryGlow {
    0%, 100% {
      box-shadow: 0 20px 58px rgba(0,0,0,.52), 0 0 42px rgba(95,34,200,.2), inset 0 1px 0 rgba(255,255,255,.12);
    }
    50% {
      box-shadow: 0 22px 64px rgba(0,0,0,.5), 0 0 58px rgba(255,210,96,.26), 0 0 86px rgba(95,34,200,.2), inset 0 1px 0 rgba(255,255,255,.14);
    }
  }

  @keyframes defeatPanelPulse {
    0%, 100% {
      box-shadow: 0 20px 58px rgba(0,0,0,.52), 0 0 34px rgba(95,34,200,.14), inset 0 1px 0 rgba(255,255,255,.09);
    }
    50% {
      box-shadow: 0 20px 58px rgba(0,0,0,.58), 0 0 42px rgba(164,36,75,.24), inset 0 0 24px rgba(119,27,61,.12);
    }
  }

  @keyframes confettiFall {
    0% {
      transform: translateY(-12%);
    }
    100% {
      transform: translateY(18%);
    }
  }

  @keyframes victoryCardRise {
    0% {
      opacity: 0;
      transform: translateY(0) rotate(-8deg) scale(.86);
    }
    18% {
      opacity: .78;
    }
    72% {
      opacity: .48;
    }
    100% {
      opacity: 0;
      transform: translateY(-118vh) rotate(18deg) scale(1.05);
    }
  }

  @keyframes defeatPulse {
    0%, 100% {
      opacity: .52;
      transform: scale(1);
    }
    50% {
      opacity: .86;
      transform: scale(1.03);
    }
  }
`;

interface SettingsPanelProps {
  inMatch?: boolean;
  canManageMatch: boolean;
  isFullscreenMode: boolean;
  language: LanguageCode;
  soundVolume: number;
  onChangeLanguage: (language: LanguageCode) => void;
  onChangeSoundVolume: (volume: number) => void;
  onToggleFullscreen?: () => void;
  onRequestRestart?: () => void;
  onRequestExit?: () => void;
  onRequestLeaveOnline?: () => void;
  t: (key: string, params?: Record<string, string | number | undefined>) => string;
}

export function SettingsPanel({
  inMatch = false,
  canManageMatch,
  isFullscreenMode,
  language,
  soundVolume,
  onChangeLanguage,
  onChangeSoundVolume,
  onToggleFullscreen,
  onRequestRestart,
  onRequestExit,
  onRequestLeaveOnline,
  t,
}: SettingsPanelProps) {
  return (
    <div className={inMatch ? "hud-settings-content" : undefined} style={styles.settingsPanel}>
      <p style={styles.modalText}>{t("ui.settingsHint")}</p>

      <div style={styles.settingBlock}>
        <div style={styles.settingHeader}>
          <span style={styles.label}>{t("ui.sound")}</span>
          <strong style={styles.settingValue}>{Math.round(soundVolume * 100)}%</strong>
        </div>
        <input
          aria-label={t("ui.sound")}
          className="volume-slider"
          type="range"
          min={0}
          max={100}
          value={Math.round(soundVolume * 100)}
          onChange={(event) => onChangeSoundVolume(Number(event.target.value) / 100)}
          style={styles.slider}
        />
      </div>

      {inMatch && <GraphicsSettings language={language}/>}

      <div style={styles.settingBlock}>
        <span style={styles.label}>{t("ui.language")}</span>
        <div className="language-switch" style={styles.languageRow}>
          <button
            type="button"
            className={`language-option ${
              language === "pt-BR" ? "language-option--active" : ""
            }`}
            style={{
              ...styles.languageButton,
            }}
            onClick={() => onChangeLanguage("pt-BR")}
          >
            {t("ui.portuguese")}
          </button>
          <button
            type="button"
            className={`language-option ${
              language === "en" ? "language-option--active" : ""
            }`}
            style={{
              ...styles.languageButton,
            }}
            onClick={() => onChangeLanguage("en")}
          >
            {t("ui.english")}
          </button>
          <button
            type="button"
            className={`language-option ${
              language === "es" ? "language-option--active" : ""
            }`}
            style={{
              ...styles.languageButton,
            }}
            onClick={() => onChangeLanguage("es")}
          >
            {t("ui.spanish")}
          </button>
        </div>
      </div>

      <div style={styles.matchActions}>
        <button
          type="button"
          style={{ ...styles.matchActionButton, ...styles.fullscreenActionButton }}
          onClick={onToggleFullscreen}
        >
          {isFullscreenMode ? t("ui.exitFullscreen") : t("ui.enterFullscreen")}
        </button>
      </div>

      {canManageMatch && (
        <div style={styles.matchActions}>
          <button
            type="button"
            style={{ ...styles.matchActionButton, ...styles.restartActionButton }}
            onClick={onRequestRestart}
          >
            {t("ui.restartGame")}
          </button>
          <button
            type="button"
            style={{ ...styles.matchActionButton, ...styles.exitActionButton }}
            onClick={onRequestExit}
          >
            {t("ui.exitGame")}
          </button>
        </div>
      )}

      {onRequestLeaveOnline && (
        <div style={styles.matchActions}>
          <button
            type="button"
            style={{ ...styles.matchActionButton, ...styles.exitActionButton }}
            onClick={onRequestLeaveOnline}
          >
            {t("online.leaveMatch")}
          </button>
        </div>
      )}
    </div>
  );
}

const styles: Record<string, CSSProperties> = {
  finalScreen: {
    minHeight: "100vh",
    background:
      "radial-gradient(circle at 50% 22%, rgba(95,34,200,.42) 0%, rgba(43,11,99,.24) 26%, rgba(18,0,47,.94) 66%, #12002f 100%), linear-gradient(180deg, #12002f 0%, #12002f 100%)",
    color: "white",
    display: "grid",
    placeItems: "center",
    padding: "18px",
    position: "relative",
    overflow: "hidden",
    fontFamily: GAME_FONT_FAMILY,
  },

  finalScreenWin: {
    background:
      "radial-gradient(circle at 50% 22%, rgba(139,61,241,.46) 0%, rgba(43,11,99,.26) 28%, rgba(18,0,47,.94) 66%, #12002f 100%), linear-gradient(180deg, #12002f 0%, #12002f 100%)",
  },

  finalScreenLoss: {
    background:
      "radial-gradient(circle at 50% 22%, rgba(122,32,71,.34) 0%, rgba(63,15,52,.2) 30%, rgba(18,0,47,.96) 66%, #12002f 100%), linear-gradient(180deg, #12002f 0%, #12002f 100%)",
  },

  finalHalo: {
    position: "absolute",
    width: "620px",
    height: "620px",
    borderRadius: "999px",
    background:
      "radial-gradient(circle, rgba(139,61,241,.2), rgba(95,34,200,.1) 36%, transparent 68%)",
    filter: "blur(12px)",
    pointerEvents: "none",
  },

  finalCard: {
    position: "relative",
    zIndex: 2,
    width: "min(860px, 100%)",
    maxHeight: "calc(100vh - 36px)",
    borderRadius: "24px",
    border: "1px solid rgba(168,85,247,.22)",
    background:
      "linear-gradient(180deg, rgba(26,6,66,.84), rgba(18,0,47,.92))",
    boxShadow:
      "0 20px 58px rgba(0,0,0,.52), 0 0 42px rgba(95,34,200,.2), inset 0 1px 0 rgba(255,255,255,.12)",
    padding: "clamp(14px, 2.8vw, 24px)",
    backdropFilter: "blur(16px)",
  },

  finalCardWin: {
    border: "1px solid rgba(255,218,112,.3)",
  },

  finalCardLoss: {
    border: "1px solid rgba(255,110,140,.22)",
    background:
      "linear-gradient(180deg, rgba(26,6,66,.88), rgba(18,0,47,.95))",
  },

  finalHeader: {
    textAlign: "center",
    marginBottom: "14px",
  },

  finalEyebrow: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    minHeight: "26px",
    padding: "0 12px",
    borderRadius: "999px",
    border: "1px solid rgba(168,85,247,.28)",
    background: "rgba(95,34,200,.18)",
    color: "#dac7ff",
    fontSize: "11px",
    fontWeight: 900,
    textTransform: "uppercase",
    letterSpacing: ".08em",
  },

  finalTitle: {
    margin: "10px 0 6px",
    fontSize: "clamp(32px, 6vw, 58px)",
    lineHeight: 0.95,
    letterSpacing: 0,
    textTransform: "uppercase",
    color: "white",
    textShadow:
      "0 4px 0 rgba(0,0,0,.22), 0 0 22px rgba(168,85,247,.62)",
  },

  finalSubtitle: {
    margin: "0 auto",
    maxWidth: "620px",
    color: "rgba(255,255,255,.78)",
    lineHeight: 1.35,
    fontSize: "14px",
  },

  finalStatsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
    gap: "12px",
  },

  resultPlayerCard: {
    borderRadius: "18px",
    border: "1px solid rgba(168,85,247,.18)",
    background:
      "linear-gradient(180deg, rgba(18,0,47,.74), rgba(18,0,47,.88))",
    padding: "12px",
    boxShadow: "inset 0 1px 0 rgba(255,255,255,.08)",
  },

  resultPlayerCardWinner: {
    border: "1px solid rgba(255,216,107,.48)",
    boxShadow:
      "0 0 28px rgba(255,196,86,.14), inset 0 1px 0 rgba(255,255,255,.12)",
  },

  resultPlayerHeader: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    marginBottom: "10px",
  },

  resultAvatarWrap: {
    width: "58px",
    height: "58px",
    borderRadius: "16px",
    border: "1px solid rgba(168,85,247,.28)",
    background: "rgba(18,0,47,.72)",
    display: "grid",
    placeItems: "center",
    overflow: "hidden",
    boxShadow: "0 12px 26px rgba(0,0,0,.32)",
    flex: "0 0 auto",
  },

  resultAvatar: {
    width: "100%",
    height: "100%",
    objectFit: "cover",
    display: "block",
  },

  resultAvatarFallback: {
    color: "#dac7ff",
    fontWeight: 950,
    fontSize: "18px",
  },

  resultPlayerLabel: {
    display: "block",
    color: "#a855f7",
    fontSize: "10px",
    fontWeight: 900,
    textTransform: "uppercase",
    letterSpacing: ".08em",
    marginBottom: "2px",
  },

  resultPlayerName: {
    margin: 0,
    color: "white",
    fontSize: "20px",
    lineHeight: 1.1,
  },

  resultStatsList: {
    display: "grid",
    gap: "6px",
  },

  resultStatRow: {
    minHeight: "32px",
    borderRadius: "10px",
    background: "rgba(255,255,255,.055)",
    border: "1px solid rgba(255,255,255,.07)",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "12px",
    padding: "0 10px",
    color: "rgba(255,255,255,.76)",
    fontSize: "12px",
    fontWeight: 700,
  },

  finalActions: {
    display: "flex",
    justifyContent: "center",
    gap: "10px",
    flexWrap: "wrap",
    marginTop: "14px",
  },

  finalPrimaryButton: {
    minWidth: "170px",
    height: "44px",
    borderRadius: "13px",
    border: "1px solid rgba(255,255,255,.2)",
    background: "linear-gradient(180deg, #8b3df1, #5f22c8)",
    color: "white",
    fontSize: "13px",
    fontWeight: 950,
    cursor: "pointer",
    boxShadow:
      "0 14px 26px rgba(0,0,0,.34), 0 0 24px rgba(95,34,200,.34), inset 0 1px 0 rgba(255,255,255,.22)",
    textTransform: "uppercase",
  },

  finalSecondaryButton: {
    minWidth: "170px",
    height: "44px",
    borderRadius: "13px",
    border: "1px solid rgba(168,85,247,.3)",
    background: "rgba(26,6,66,.82)",
    color: "white",
    fontSize: "13px",
    fontWeight: 900,
    cursor: "pointer",
    textTransform: "uppercase",
  },

  menu: {
    minHeight: "100vh",
    background:
      "radial-gradient(circle at 50% 32%, rgba(95,34,200,.42) 0%, rgba(43,11,99,.26) 24%, rgba(18,0,47,.92) 62%, #12002f 100%), linear-gradient(180deg, #12002f 0%, #12002f 100%)",
    color: "white",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "24px 20px",
    position: "relative",
    overflow: "hidden",
    fontFamily: GAME_FONT_FAMILY,
  },

  menuBackdrop: {
    position: "absolute",
    inset: 0,
    background:
      "radial-gradient(circle at 50% 36%, rgba(95,34,200,.18), transparent 25%), radial-gradient(circle at 18% 22%, rgba(95,34,200,.13), transparent 16%), radial-gradient(circle at 82% 23%, rgba(95,34,200,.12), transparent 18%), linear-gradient(90deg, rgba(0,0,0,.64), transparent 22%, transparent 78%, rgba(0,0,0,.64))",
    pointerEvents: "none",
  },

  starOne: {
    position: "absolute",
    width: "7px",
    height: "7px",
    left: "31%",
    top: "31%",
    borderRadius: "999px",
    background: "#8b3df1",
    boxShadow: "0 0 18px 5px rgba(95,34,200,.72)",
    pointerEvents: "none",
  },

  starTwo: {
    position: "absolute",
    width: "6px",
    height: "6px",
    right: "22%",
    top: "22%",
    borderRadius: "999px",
    background: "#a855f7",
    boxShadow: "0 0 18px 5px rgba(139,61,241,.62)",
    pointerEvents: "none",
  },

  starThree: {
    position: "absolute",
    width: "5px",
    height: "5px",
    right: "16%",
    top: "47%",
    borderRadius: "999px",
    background: "#5f22c8",
    boxShadow: "0 0 16px 4px rgba(95,34,200,.62)",
    pointerEvents: "none",
  },

  floorGlow: {
    position: "absolute",
    width: "980px",
    height: "420px",
    left: "50%",
    top: "58%",
    transform: "translate(-50%, -50%)",
    borderRadius: "999px",
    background:
      "radial-gradient(circle at center, rgba(95,34,200,.16), rgba(43,11,99,.08) 38%, transparent 72%)",
    filter: "blur(26px)",
    opacity: 0.9,
    pointerEvents: "none",
  },

  settingsButton: {
    position: "absolute",
    top: "24px",
    left: "26px",
    zIndex: 3,
    width: "64px",
    height: "64px",
    borderRadius: "16px",
    border: "2px solid rgba(95,34,200,.75)",
    background:
      "linear-gradient(180deg, rgba(26,6,66,.86), rgba(18,0,47,.86))",
    color: "#8b3df1",
    display: "grid",
    placeItems: "center",
    cursor: "pointer",
    boxShadow:
      "0 0 18px rgba(95,34,200,.6), inset 0 1px 0 rgba(255,255,255,.12)",
    textShadow: "0 0 16px rgba(139,61,241,.86)",
  },

  menuContent: {
    position: "relative",
    zIndex: 2,
    width: "min(620px, 100%)",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "20px",
    marginTop: "-6px",
  },

  logo: {
    width: "min(620px, 84vw)",
    maxHeight: "54vh",
    objectFit: "contain",
    display: "block",
    filter:
      "drop-shadow(0 0 18px rgba(139,61,241,.85)) drop-shadow(0 0 44px rgba(95,34,200,.72))",
  },

  profilePanel: {
    position: "relative",
    zIndex: 2,
    display: "flex",
    flexDirection: "column",
    gap: "9px",
  },

  profileNameSection: {
    display: "grid",
    gridTemplateColumns: "68px minmax(0, 1fr)",
    alignItems: "center",
    gap: "13px",
    padding: "2px 10px 0",
  },

  profileEmblem: {
    width: "62px",
    height: "62px",
    borderRadius: "999px",
    position: "relative",
    display: "grid",
    placeItems: "center",
    background:
      "radial-gradient(circle at 50% 44%, rgba(95,34,200,.28), rgba(18,0,47,.96) 64%)",
    border: "2px solid rgba(95,34,200,.74)",
    boxShadow:
      "0 0 0 6px rgba(18,0,47,.78), 0 0 22px rgba(95,34,200,.34), inset 0 0 24px rgba(139,61,241,.16)",
    overflow: "hidden",
  },

  profileEmblemGlow: {
    position: "absolute",
    inset: "24px",
    borderRadius: "999px",
    background:
      "radial-gradient(circle, rgba(218,199,255,.7), rgba(95,34,200,.35) 40%, transparent 68%)",
    filter: "blur(9px)",
  },

  profileEmblemImage: {
    position: "relative",
    width: "88%",
    height: "88%",
    objectFit: "cover",
    borderRadius: "999px",
    filter: "drop-shadow(0 0 14px rgba(139,61,241,.6))",
  },

  profileNameColumn: {
    display: "flex",
    flexDirection: "column",
    gap: "9px",
    minWidth: 0,
  },

  profileSectionTitle: {
    display: "flex",
    alignItems: "center",
    color: "#a855f7",
    fontSize: "14px",
    fontWeight: 950,
    letterSpacing: ".01em",
    textTransform: "uppercase",
  },

  profileInputWrap: {
    height: "44px",
    display: "flex",
    alignItems: "center",
    borderRadius: "15px",
    border: "1px solid rgba(168,85,247,.28)",
    background:
      "linear-gradient(180deg, rgba(26,6,66,.82), rgba(18,0,47,.92))",
    boxShadow:
      "0 10px 24px rgba(0,0,0,.22), 0 0 18px rgba(95,34,200,.1), inset 0 1px 0 rgba(255,255,255,.07)",
  },

  profileDivider: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    padding: "0 8px",
  },

  profileDividerGem: {
    width: "10px",
    height: "10px",
    border: "2px solid rgba(95,34,200,.95)",
    transform: "rotate(45deg)",
    boxShadow: "0 0 15px rgba(95,34,200,.48)",
  },

  profileSection: {
    display: "flex",
    flexDirection: "column",
    gap: "8px",
    padding: "0 10px",
  },

  profileActions: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "16px",
    marginTop: "10px",
    padding: "0 10px",
  },

  profileBackButton: {
    position: "relative",
    width: "150px",
    minHeight: "52px",
    borderRadius: "16px",
    border: "1px solid rgba(168,85,247,.22)",
    background:
      "linear-gradient(180deg, rgba(95,34,200,1), rgba(43,11,99,.98))",
    color: "white",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "14px 16px",
    fontSize: "16px",
    fontWeight: 900,
    letterSpacing: ".01em",
    textTransform: "uppercase",
    cursor: "pointer",
    boxShadow:
      "0 12px 28px rgba(0,0,0,.30), inset 0 1px 0 rgba(255,255,255,.08)",
    textShadow: "0 2px 0 rgba(0,0,0,.2), 0 0 10px rgba(255,255,255,.2)",
    transition: "transform .16s ease, box-shadow .16s ease, border-color .16s ease",
  },

  profileStartButton: {
    position: "relative",
    width: "min(480px, 62%)",
    minHeight: "54px",
    alignSelf: "auto",
    borderRadius: "16px",
    border: "1px solid rgba(168,85,247,.22)",
    background:
      "linear-gradient(180deg, rgba(95,34,200,1), rgba(43,11,99,.98))",
    color: "white",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "14px 18px",
    fontFamily: GAME_FONT_FAMILY,
    fontSize: "22px",
    fontWeight: 950,
    letterSpacing: ".01em",
    textTransform: "uppercase",
    cursor: "pointer",
    boxShadow:
      "0 14px 32px rgba(0,0,0,.32), inset 0 1px 0 rgba(255,255,255,.12)",
    textShadow: "0 2px 0 rgba(0,0,0,.22), 0 0 13px rgba(255,255,255,.34)",
    transition: "transform .16s ease, box-shadow .16s ease",
    overflow: "hidden",
  },

  fieldGroup: {
    display: "flex",
    flexDirection: "column",
    gap: "10px",
  },

  profileFieldGroup: {
    gap: "8px",
  },

  onlineModalCard: {
    width: "min(620px, calc(100vw - 28px))",
    borderRadius: "20px",
    border: "1px solid rgba(139,61,241,.36)",
    background:
      "linear-gradient(180deg, rgba(26,6,66,.98), rgba(18,0,47,.98))",
    boxShadow:
      "0 26px 64px rgba(0,0,0,.56), 0 0 34px rgba(95,34,200,.22), inset 0 1px 0 rgba(255,255,255,.08)",
  },

  onlinePanel: {
    display: "flex",
    flexDirection: "column",
    gap: "16px",
  },

  onlineHeader: {
    display: "flex",
    flexDirection: "column",
    gap: "7px",
  },

  onlineEyebrow: {
    color: "#a855f7",
    fontSize: "12px",
    fontWeight: 900,
    letterSpacing: ".08em",
    textTransform: "uppercase",
  },

  onlineModeGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    gap: "12px",
  },

  onlineModeButton: {
    minHeight: "132px",
    borderRadius: "18px",
    border: "1px solid rgba(168,85,247,.3)",
    background:
      "linear-gradient(180deg, rgba(43,11,99,.72), rgba(18,0,47,.94))",
    color: "white",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: "8px",
    padding: "18px",
    textAlign: "center",
    cursor: "pointer",
    boxShadow:
      "0 14px 30px rgba(0,0,0,.28), inset 0 1px 0 rgba(255,255,255,.08)",
  },

  onlineSection: {
    display: "flex",
    flexDirection: "column",
    gap: "9px",
  },

  onlineAvatarGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
    gap: "10px",
  },

  onlineAvatarOption: {
    position: "relative",
    aspectRatio: "1",
    borderRadius: "16px",
    border: "1px solid rgba(168,85,247,.2)",
    background:
      "linear-gradient(180deg, rgba(26,6,66,.76), rgba(18,0,47,.92))",
    padding: "6px",
    cursor: "pointer",
    overflow: "visible",
    boxShadow:
      "0 10px 22px rgba(0,0,0,.32), inset 0 1px 0 rgba(255,255,255,.06)",
  },

  onlineCodeInput: {
    textAlign: "center",
    textTransform: "uppercase",
    letterSpacing: ".2em",
    fontWeight: 900,
  },

  onlineActions: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "14px",
    marginTop: "2px",
  },

  onlineError: {
    margin: 0,
    padding: "10px 12px",
    borderRadius: "12px",
    background: "rgba(180,40,96,.16)",
    border: "1px solid rgba(255,120,170,.3)",
    color: "#ffd7e6",
    fontSize: "13px",
    fontWeight: 700,
    textAlign: "center",
  },

  onlineCodeCard: {
    display: "grid",
    placeItems: "center",
    gap: "6px",
    padding: "16px",
    borderRadius: "18px",
    border: "1px solid rgba(168,85,247,.28)",
    background:
      "radial-gradient(circle at 50% 0%, rgba(95,34,200,.24), transparent 58%), rgba(18,0,47,.72)",
    color: "white",
  },

  onlineCopyButton: {
    minHeight: "34px",
    borderRadius: "12px",
    border: "1px solid rgba(139,61,241,.45)",
    background: "rgba(43,11,99,.45)",
    color: "#fff",
    fontWeight: 800,
    cursor: "pointer",
    padding: "0 16px",
  },

  onlineRoomCode: {
    fontSize: "42px",
    lineHeight: 1,
    letterSpacing: ".18em",
    textIndent: ".18em",
    textShadow: "0 0 18px rgba(139,61,241,.52)",
  },

  onlineLobbyMeta: {
    color: "rgba(255,255,255,.72)",
    fontSize: "13px",
    fontWeight: 800,
    textAlign: "center",
  },

  onlinePlayerList: {
    display: "grid",
    gap: "9px",
  },

  onlinePlayerRow: {
    display: "grid",
    gridTemplateColumns: "44px 1fr",
    alignItems: "center",
    gap: "10px",
    padding: "9px 11px",
    borderRadius: "14px",
    border: "1px solid rgba(168,85,247,.18)",
    background: "rgba(255,255,255,.045)",
  },

  onlinePlayerRowDisconnected: {
    opacity: 0.48,
    filter: "grayscale(.45)",
  },

  onlinePlayerAvatar: {
    width: "44px",
    height: "44px",
    borderRadius: "999px",
    objectFit: "cover",
    border: "1px solid rgba(168,85,247,.5)",
  },

  onlinePlayerInfo: {
    display: "flex",
    flexDirection: "column",
    gap: "3px",
    minWidth: 0,
    color: "white",
  },

  onlineFullButton: {
    width: "100%",
  },

  onlineLobbyActions: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: "10px",
    width: "100%",
  },

  onlineLobbyActionButton: {
    width: "100%",
    minWidth: 0,
  },

  onlineButtonDisabled: {
    opacity: 0.54,
    cursor: "not-allowed",
  },

  onlineWaitingText: {
    margin: 0,
    color: "rgba(255,255,255,.76)",
    textAlign: "center",
    fontWeight: 700,
  },

  onlineStartedCard: {
    display: "flex",
    flexDirection: "column",
    gap: "8px",
    alignItems: "center",
    padding: "28px 18px",
    borderRadius: "18px",
    border: "1px solid rgba(168,85,247,.28)",
    background: "rgba(255,255,255,.045)",
    color: "white",
    textAlign: "center",
  },

  onlineTextButton: {
    alignSelf: "center",
    border: 0,
    background: "transparent",
    color: "rgba(218,199,255,.8)",
    fontWeight: 800,
    cursor: "pointer",
    padding: "4px 8px",
  },

  label: {
    fontSize: "13px",
    fontWeight: 800,
    color: "#dac7ff",
    letterSpacing: ".02em",
  },

  input: {
    width: "100%",
    height: "100%",
    border: 0,
    background: "transparent",
    color: "white",
    padding: "0 16px",
    fontSize: "16px",
    outline: "none",
  },

  avatarGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(4, minmax(0, 124px))",
    justifyContent: "center",
    gap: "12px",
  },

  avatarOption: {
    position: "relative",
    width: "124px",
    height: "134px",
    borderRadius: "16px",
    border: "1px solid rgba(168,85,247,.2)",
    background:
      "linear-gradient(180deg, rgba(26,6,66,.76), rgba(18,0,47,.92))",
    padding: "6px",
    cursor: "pointer",
    overflow: "visible",
    boxShadow:
      "0 10px 22px rgba(0,0,0,.32), inset 0 1px 0 rgba(255,255,255,.06)",
    transition:
      "transform .15s ease, box-shadow .15s ease, border-color .15s ease",
  },

  avatarOptionSelected: {
    border: "1px solid rgba(168,85,247,.74)",
    boxShadow:
      "0 0 0 2px rgba(139,61,241,.16), 0 0 20px rgba(95,34,200,.38), 0 14px 24px rgba(0,0,0,.42), inset 0 1px 0 rgba(255,255,255,.1)",
    transform: "translateY(-1px)",
  },

  avatarImage: {
    width: "100%",
    height: "100%",
    objectFit: "cover",
    borderRadius: "12px",
    display: "block",
  },

  avatarCheck: {
    position: "absolute",
    left: "50%",
    bottom: "-8px",
    width: "25px",
    height: "25px",
    transform: "translateX(-50%)",
    borderRadius: "10px",
    display: "grid",
    placeItems: "center",
    background: "linear-gradient(135deg, #b348ff, #7c2de6)",
    color: "#1a0642",
    fontSize: "14px",
    fontWeight: 950,
    boxShadow:
      "0 0 20px rgba(139,61,241,.88), 0 8px 16px rgba(0,0,0,.35)",
  },

  difficultyRow: {
    display: "grid",
    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
    gap: "12px",
  },

  playerCountRow: {
    display: "grid",
    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
    gap: "10px",
  },

  playerCountButton: {
    minHeight: "78px",
    borderRadius: "15px",
    border: "1px solid rgba(168,85,247,.18)",
    background:
      "linear-gradient(180deg, rgba(18,0,47,.72), rgba(18,0,47,.92))",
    color: "white",
    cursor: "pointer",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: "3px",
    padding: "8px 10px",
    textAlign: "center",
    boxShadow:
      "0 10px 22px rgba(0,0,0,.28), inset 0 1px 0 rgba(255,255,255,.055)",
    transition: "transform .16s ease, box-shadow .16s ease, border-color .16s ease",
  },

  playerCountButtonActive: {
    border: "1px solid rgba(168,85,247,.74)",
    background:
      "linear-gradient(180deg, rgba(95,34,200,.82), rgba(43,11,99,.9))",
    boxShadow:
      "0 0 0 2px rgba(139,61,241,.16), 0 0 18px rgba(95,34,200,.3), 0 12px 22px rgba(0,0,0,.3), inset 0 1px 0 rgba(255,255,255,.1)",
  },

  playerCountNumber: {
    fontSize: "24px",
    lineHeight: 1,
    fontWeight: 950,
  },

  playerCountLabel: {
    fontSize: "11px",
    fontWeight: 900,
    textTransform: "uppercase",
    color: "rgba(255,255,255,.86)",
  },

  playerCountHint: {
    fontSize: "10px",
    lineHeight: 1.2,
    fontWeight: 700,
    color: "rgba(255,255,255,.66)",
  },

  difficultyButton: {
    position: "relative",
    minHeight: "96px",
    borderRadius: "15px",
    border: "1px solid rgba(168,85,247,.18)",
    background:
      "linear-gradient(180deg, rgba(18,0,47,.72), rgba(18,0,47,.92))",
    color: "white",
    cursor: "pointer",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: "5px",
    padding: "8px 12px",
    textAlign: "center",
    whiteSpace: "pre-line",
    boxShadow:
      "0 10px 22px rgba(0,0,0,.28), inset 0 1px 0 rgba(255,255,255,.055)",
    overflow: "hidden",
    transition: "transform .16s ease, box-shadow .16s ease, border-color .16s ease",
  },

  difficultyButtonActive: {
    border: "1px solid rgba(255,216,107,.8)",
    background: "linear-gradient(180deg, rgba(95,34,200,.9), rgba(43,11,99,.9))",
    boxShadow:
      "0 0 0 2px rgba(255,216,107,.12), 0 12px 22px rgba(0,0,0,.26), inset 0 1px 0 rgba(255,255,255,.12)",
  },

  difficultyName: {
    fontFamily: GAME_FONT_FAMILY,
    fontSize: "17px",
    fontWeight: 950,
    textTransform: "uppercase",
    lineHeight: 1,
  },

  difficultyHint: {
    color: "rgba(255,255,255,.84)",
    fontSize: "12px",
    fontWeight: 700,
    lineHeight: 1.32,
  },

  menuActions: {
    display: "flex",
    flexDirection: "column",
    width: "min(430px, 100%)",
    gap: "16px",
  },

  menuButton: {
    width: "100%",
    height: "58px",
    borderRadius: "19px",
    border: "2px solid rgba(95,34,200,.88)",
    background:
      "linear-gradient(180deg, rgba(43,11,99,.92), rgba(26,6,66,.95) 66%, rgba(26,6,66,.98))",
    color: "white",
    display: "grid",
    gridTemplateColumns: "1fr",
    alignItems: "center",
    padding: "0 18px",
    textTransform: "uppercase",
    cursor: "pointer",
    boxShadow:
      "0 0 17px rgba(95,34,200,.68), 0 14px 30px rgba(0,0,0,.38), inset 0 1px 0 rgba(255,255,255,.2), inset 0 -14px 28px rgba(0,0,0,.2)",
  },

  buttonText: {
    justifySelf: "center",
    textAlign: "center",
    fontSize: "23px",
    fontWeight: 950,
    letterSpacing: ".01em",
    textShadow: "0 3px 0 rgba(0,0,0,.22), 0 0 12px rgba(255,255,255,.28)",
  },

  modalOverlay: {
    position: "fixed",
    inset: 0,
    zIndex: 30,
    background: "rgba(18,0,47,.62)",
    display: "grid",
    placeItems: "center",
    padding: "20px",
  },

  profileModalOverlay: {
    padding: "12px",
    overflowY: "auto",
  },

  modalCard: {
    width: "min(520px, 100%)",
    borderRadius: "16px",
    border: "1px solid rgba(168,85,247,.24)",
    background: "linear-gradient(180deg, rgba(26,6,66,.98), rgba(18,0,47,.96))",
    boxShadow: "0 20px 50px rgba(0,0,0,.45)",
    padding: "18px",
    fontFamily: GAME_FONT_FAMILY,
  },

  profileModalCard: {
    position: "relative",
    width: "min(790px, calc(100vw - 24px))",
    maxHeight: "calc(100dvh - 24px)",
    borderRadius: "20px",
    border: "1px solid rgba(95,34,200,.42)",
    background:
      "linear-gradient(180deg, rgba(18,0,47,.96), rgba(18,0,47,.98) 62%, rgba(18,0,47,.99))",
    padding: "20px 24px 16px",
    boxShadow:
      "0 0 0 1px rgba(43,11,99,.42), 0 0 54px rgba(95,34,200,.38), 0 30px 80px rgba(0,0,0,.68), inset 0 1px 0 rgba(255,255,255,.08)",
    overflowY: "auto",
    overflowX: "hidden",
  },

  modalTitle: {
    margin: 0,
    fontSize: "24px",
    color: "white",
  },

  modalText: {
    margin: "12px 0 0",
    color: "rgba(255,255,255,.82)",
    lineHeight: 1.5,
  },

  settingsPanel: {
    display: "flex",
    flexDirection: "column",
    gap: "18px",
  },

  settingBlock: {
    display: "flex",
    flexDirection: "column",
    gap: "12px",
    padding: "12px",
    borderRadius: "14px",
    background: "rgba(18,0,47,.34)",
    border: "1px solid rgba(168,85,247,.12)",
  },

  settingHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "12px",
  },

  settingValue: {
    color: "#dac7ff",
    fontSize: "13px",
    padding: "3px 8px",
    borderRadius: "999px",
    background: "rgba(168,85,247,.12)",
  },

  slider: {
    width: "100%",
    cursor: "pointer",
  },

  languageRow: {
    display: "flex",
    gap: "8px",
    padding: "5px",
    borderRadius: "15px",
    background: "rgba(18,0,47,.58)",
    border: "1px solid rgba(168,85,247,.18)",
    boxShadow: "inset 0 1px 8px rgba(0,0,0,.35)",
  },

  languageButton: {
    flex: 1,
    height: "42px",
    borderRadius: "11px",
    border: "1px solid transparent",
    background: "transparent",
    color: "rgba(255,255,255,.78)",
    fontWeight: 800,
    cursor: "pointer",
  },

  languageButtonActive: {
    border: "1px solid rgba(139,61,241,.9)",
    background: "linear-gradient(180deg, #5f22c8, #2b0b63)",
    color: "white",
    boxShadow: "0 10px 20px rgba(0,0,0,.24)",
  },

  matchActions: {
    display: "grid",
    gridTemplateColumns: "1fr",
    gap: "10px",
    marginTop: "6px",
  },

  matchActionButton: {
    position: "relative",
    height: "46px",
    padding: "0 16px",
    borderRadius: "14px",
    color: "white",
    fontSize: "14px",
    fontWeight: 900,
    letterSpacing: ".01em",
    cursor: "pointer",
    overflow: "hidden",
    transition: "transform .16s ease, border-color .16s ease, box-shadow .16s ease",
  },

  fullscreenActionButton: {
    border: "1px solid rgba(139,61,241,.52)",
    background:
      "linear-gradient(180deg, rgba(95,34,200,.42), rgba(26,6,66,.86))",
    boxShadow:
      "0 12px 24px rgba(0,0,0,.22), inset 0 1px 0 rgba(255,255,255,.12), 0 0 18px rgba(95,34,200,.14)",
  },

  restartActionButton: {
    border: "1px solid rgba(168,85,247,.32)",
    background:
      "linear-gradient(180deg, rgba(43,11,99,.88), rgba(26,6,66,.94))",
    boxShadow:
      "0 10px 22px rgba(0,0,0,.2), inset 0 1px 0 rgba(255,255,255,.08)",
  },

  exitActionButton: {
    border: "1px solid rgba(255,88,112,.5)",
    background:
      "linear-gradient(180deg, rgba(126,24,55,.92), rgba(78,15,39,.94))",
    boxShadow:
      "0 12px 24px rgba(70,0,20,.24), inset 0 1px 0 rgba(255,255,255,.1), 0 0 18px rgba(255,70,100,.12)",
  },

  dangerButton: {
    height: "42px",
    padding: "0 16px",
    borderRadius: "10px",
    border: "1px solid rgba(255,107,107,.38)",
    background: "rgba(93,22,45,.72)",
    color: "white",
    fontWeight: 800,
    cursor: "pointer",
  },

  confirmCard: {
    width: "min(440px, 100%)",
  },

  modalClose: {
    height: "42px",
    padding: "0 16px",
    borderRadius: "10px",
    border: "1px solid rgba(168,85,247,.3)",
    background: "rgba(26,6,66,.85)",
    color: "white",
    fontWeight: 700,
    cursor: "pointer",
  },

  modalStandaloneClose: {
    marginTop: "18px",
  },

  modalPrimary: {
    height: "42px",
    padding: "0 18px",
    borderRadius: "10px",
    border: "1px solid rgba(255,255,255,.2)",
    background: "linear-gradient(180deg, #5f22c8, #2b0b63)",
    color: "white",
    fontWeight: 800,
    cursor: "pointer",
    boxShadow: "0 10px 20px rgba(0,0,0,.28)",
  },

  modalActions: {
    marginTop: "18px",
    display: "flex",
    justifyContent: "flex-end",
    alignItems: "center",
    gap: "10px",
  },
};

export default App;
