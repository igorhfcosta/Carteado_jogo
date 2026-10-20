import { Html } from "@react-three/drei";
import { RigAvatar } from '../rig/RigAvatar';
import type { LanguageCode, PlayerState } from "../../game/state/types";
import { translate } from "../../i18n";
import type { ScenePosition } from "../utils/playerPositions";
import { PlayerAvatar, PlayerChair, type AvatarAnimationState } from "./PlayerAvatar";
import type { CharacterSnapshot } from "./characterAnimations";
import { getCharacterIdentity } from "./characterIdentity";
import { getAvatarScale, insetOpponentSeat, sceneProportions } from '../sceneProportions';
import { getTableCharacterId, resolveCharacter } from './characterRegistry';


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
  // Move model and chair together; nameplates retain their horizontal HUD anchors.
  const side = Math.abs(position[0]) > 3 ? Math.sign(position[0]) : 0;
  const adjusted = insetOpponentSeat(position);
  const { seats, seatScale, chair } = sceneProportions;
  const resolvedId = characterId ?? getTableCharacterId(position);
  const tweak = sceneProportions.seatAdjustments[resolvedId];
  const radial = tweak?.radial ?? 0;
  const lateral = tweak?.lateral ?? 0;
  const dx = side * (seats.sideOutset - radial) + (side ? 0 : lateral) + adjusted[0] - position[0];
  const dz = (side ? seats.sideDepth + lateral : radial) + adjusted[2] - position[2];
  const inset: ScenePosition = [(Math.cos(rotation) * dx - Math.sin(rotation) * dz) / seatScale, seats.height + (tweak?.height ?? 0),
    (Math.sin(rotation) * dx + Math.cos(rotation) * dz) / seatScale];
  const character = resolveCharacter(player, resolvedId);
  const avatarScale = getAvatarScale(character.id);
  const avatarOffset = character.placement.seatedHip.map(value => value * (1 - avatarScale)) as ScenePosition;
  const originalAvatar=<PlayerAvatar player={player} visualIndex={visualIndex} animationState={animationState} snapshot={snapshot} lowQuality={lowQuality} showCards />;
  return (
    <group position={position} rotation={[0, rotation, 0]} scale={seatScale} name={`seat-${player.id}`}>
      <group name="seated-character-offset" position={inset} rotation={[0, side * seats.sideYaw, 0]}>
      <group position={chair.position} scale={chair.scale}><PlayerChair /></group>
      <group name="avatar-presentation-scale" position={avatarOffset} scale={avatarScale}>
        <RigAvatar snapshot={snapshot} player={player} characterId={resolvedId} debug={import.meta.env.DEV && rigExperiment}>{originalAvatar}</RigAvatar>
      </group>
      <mesh position={[0, -0.51, 0.45]}>
        <boxGeometry args={[1.1, 0.025, 0.018]} />
        <meshStandardMaterial color={getCharacterIdentity(visualIndex).accent} emissive={getCharacterIdentity(visualIndex).accent} emissiveIntensity={isActive ? 0.7 : 0} transparent opacity={isActive ? 0.85 : 0.12} />
      </mesh>
      </group>
      <Html center position={[0, seats.labelHeight, 0]} zIndexRange={[7, 0]} style={{ pointerEvents: "none" }}>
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


