import { Html } from "@react-three/drei";
import { RigAvatar } from '../rig/RigAvatar';
import type { LanguageCode, PlayerState } from "../../game/state/types";
import { translate } from "../../i18n";
import type { ScenePosition } from "../utils/playerPositions";
import { PlayerAvatar, PlayerChair, type AvatarAnimationState } from "./PlayerAvatar";
import type { CharacterSnapshot } from "./characterAnimations";
import { getCharacterIdentity } from "./characterIdentity";
import { insetOpponentSeat, sceneProportions } from '../sceneProportions';
import { getTableCharacterId } from './characterRegistry';


export interface PlayerSeatProps {
  rigExperiment?: boolean;
  characterId?: string;
  player: PlayerState;
  position: ScenePosition;
  rotation: number;
  visualIndex?: number;
  isActive?: boolean;
  animationState?: AvatarAnimationState;
  language?: LanguageCode;
  snapshot?: CharacterSnapshot;
  lowQuality?: boolean;
}

export function PlayerSeat({ rigExperiment = false, characterId, player, position, rotation, visualIndex = 1, isActive = false, animationState = "idle", language = "pt-BR", snapshot, lowQuality = false }: PlayerSeatProps) {
  // Recess only the seated model and chair; the existing nameplate/HUD stays put.
  const side = Math.abs(position[0]) > 3 ? Math.sign(position[0]) : 0;
  const adjusted = insetOpponentSeat(position);
  const dx = side * 0.57 + adjusted[0] - position[0];
  const dz = (side ? -0.90 : 0) + adjusted[2] - position[2];
  const inset: ScenePosition = [(Math.cos(rotation) * dx - Math.sin(rotation) * dz) / 1.18, 0,
    (Math.sin(rotation) * dx + Math.cos(rotation) * dz) / 1.18];
  const originalAvatar=<PlayerAvatar player={player} visualIndex={visualIndex} animationState={animationState} snapshot={snapshot} lowQuality={lowQuality} showCards />;
  return (
    <group position={position} rotation={[0, rotation, 0]} scale={1.18} name={`seat-${player.id}`}>
      <group name="seated-character-offset" position={inset} rotation={[0, side * 0.137, 0]}>
      <PlayerChair />
      <group name="avatar-presentation-scale" scale={sceneProportions.avatarScale}>
        <RigAvatar snapshot={snapshot} player={player} characterId={characterId ?? getTableCharacterId(position)} debug={import.meta.env.DEV && rigExperiment}>{originalAvatar}</RigAvatar>
      </group>
      <mesh position={[0, -0.51, 0.45]}>
        <boxGeometry args={[1.1, 0.025, 0.018]} />
        <meshStandardMaterial color={getCharacterIdentity(visualIndex).accent} emissive={getCharacterIdentity(visualIndex).accent} emissiveIntensity={isActive ? 0.7 : 0} transparent opacity={isActive ? 0.85 : 0.12} />
      </mesh>
      </group>
      <Html center position={[0, 2.01, 0]} zIndexRange={[7, 0]} style={{ pointerEvents: "none" }}>
        <div className={`scene-player-label${isActive ? " is-active" : ""}`}
          data-character={getCharacterIdentity(visualIndex).id}
          data-side={position[0] < -3 ? "left" : position[0] > 3 ? "right" : "top"}
          style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 122, padding: "7px 12px",
            border: `1px solid ${isActive ? "#c595ff" : "#79509688"}`, borderRadius: 13,
            background: "linear-gradient(145deg,#231032ed,#130d20ed)",
            boxShadow: isActive ? "0 0 18px #9b45e831" : "0 6px 16px #06020f36",
            color: "#f8f1ff", whiteSpace: "nowrap", textAlign: "left" }}>
          {player.avatarPath && <img src={player.avatarPath} alt="" width={29} height={29}
            style={{ borderRadius: "50%", objectFit: "cover", border: "1px solid #925bcc" }} />}
          <span>
            <strong style={{ display: "block", fontSize: 12, lineHeight: 1.35 }}>{player.name}</strong>
            <span style={{ display: "block", fontSize: 10, color: "#c3a5d9", lineHeight: 1.5 }}>
              {translate(language, "ui.cards", { count: player.hand.length })}
            </span>
          </span>
          {isActive && <span style={{ marginLeft: "auto", width: 5, height: 5, borderRadius: "50%", background: "#dcb0ff" }} />}
        </div>
      </Html>
    </group>
  );
}


