import type { BotDifficulty, PlayerCount, LanguageCode } from "../../game/state/types";
import { translate } from "../../i18n";

export type OfflineProfile={name:string;avatarPath:string;botDifficulty:BotDifficulty;playerCount:PlayerCount};
export function PlayerCountField({value,onChange,language}:{value:PlayerCount;onChange:(value:PlayerCount)=>void;language:LanguageCode}) {
  return <fieldset><legend>{translate(language,'menu.count')}</legend><div className="entry-choices">
    {([2,3,4] as const).map(count=><label key={count}><input type="radio" name="player-count" checked={value===count} onChange={()=>onChange(count)}/><span>{count}</span></label>)}
  </div></fieldset>;
}
export function OfflineSetup({profile,onChange,onSubmit,language,busy}:{profile:OfflineProfile;onChange:(profile:OfflineProfile)=>void;onSubmit:()=>void;language:LanguageCode;busy:boolean}) {
  const t=(key:string)=>translate(language,'menu.'+key);
  return <form onSubmit={event=>{event.preventDefault();onSubmit();}} noValidate aria-busy={busy}>
    <fieldset disabled={busy} className="entry-form-fields">
      <label>{t('name')}<input name="player-name" autoComplete="nickname" maxLength={24} required value={profile.name} onChange={e=>onChange({...profile,name:e.target.value})} aria-describedby="entry-name-hint"/></label>
      <p id="entry-name-hint" className="entry-field-hint">{t('nameHint')}</p>
      <fieldset><legend>{t('difficulty')}</legend><div className="entry-choices">{(['easy','hard','impossible'] as const).map(id=><label key={id}><input type="radio" name="difficulty" checked={profile.botDifficulty===id} onChange={()=>onChange({...profile,botDifficulty:id})}/><span>{t(id)}</span></label>)}</div></fieldset>
      <PlayerCountField language={language} value={profile.playerCount} onChange={playerCount=>onChange({...profile,playerCount})}/>
      <button className="entry-primary" type="submit">{t(busy?'preparing':'start')}</button>
    </fieldset>
  </form>;
}
