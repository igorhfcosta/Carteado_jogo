import type { BotDifficulty, PlayerCount } from "../../game/state/types";
import { publicAsset } from "../../utils/assets";

export type OfflineProfile={name:string;avatarPath:string;botDifficulty:BotDifficulty;playerCount:PlayerCount};
export function PlayerCountField({value,onChange}:{value:PlayerCount;onChange:(value:PlayerCount)=>void}) {
  return <fieldset><legend>Quantidade de jogadores</legend><div className="entry-choices">
    {([2,3,4] as const).map(count=><label key={count}><input type="radio" name="player-count" checked={value===count} onChange={()=>onChange(count)}/><span>{count}</span></label>)}
  </div></fieldset>;
}
export function OfflineSetup({profile,onChange,onSubmit}:{profile:OfflineProfile;onChange:(profile:OfflineProfile)=>void;onSubmit:()=>void}) {
  return <form onSubmit={event=>{event.preventDefault();onSubmit();}} noValidate>
    <label>Nome<input name="player-name" autoComplete="nickname" maxLength={24} value={profile.name} onChange={e=>onChange({...profile,name:e.target.value})}/></label>
    <fieldset><legend>Avatar</legend><div className="entry-avatars">{[1,2,3,4].map(i=>{
      const src=publicAsset(`avatar/avatar${i}.png`);
      return <button type="button" key={i} aria-label={`Avatar ${i}`} aria-pressed={profile.avatarPath===src} onClick={()=>onChange({...profile,avatarPath:src})}><img src={src} alt=""/></button>;
    })}</div></fieldset>
    <fieldset><legend>Dificuldade</legend><div className="entry-choices">{([['easy','Fácil'],['hard','Difícil'],['impossible','Impossível']] as const).map(([id,label])=><label key={id}><input type="radio" name="difficulty" checked={profile.botDifficulty===id} onChange={()=>onChange({...profile,botDifficulty:id})}/><span>{label}</span></label>)}</div></fieldset>
    <PlayerCountField value={profile.playerCount} onChange={playerCount=>onChange({...profile,playerCount})}/>
    <button className="entry-primary" type="submit">Começar partida</button>
  </form>;
}
