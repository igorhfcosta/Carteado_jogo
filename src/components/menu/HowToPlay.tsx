import type { LanguageCode } from "../../game/state/types";
import { translate } from "../../i18n";

export function HowToPlay({language}:{language:LanguageCode}) {
  const t=(key:string)=>translate(language,key);
  return <div className="entry-rules">{['objective','start','turn','dice','discard','effects','end'].map((key,index)=><details key={key} open={index===0}>
    <summary><span>{String(index+1).padStart(2,'0')}</span>{t(`rules.${key}.title`)}</summary>
    <p>{t(`rules.${key}.text`)}</p>
    {key==='effects' && ['drawEffect','drawNumber','reroll','blockOpponent','loseTurn'].map(effect=><article key={effect}><h3>{t(`rules.effects.${effect}.title`)}</h3><p>{t(`rules.effects.${effect}.text`)}</p></article>)}
  </details>)}</div>;
}
