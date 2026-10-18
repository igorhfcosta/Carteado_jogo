import type { LanguageCode } from '../../game/state/types';
import { sceneText } from '../../three/text';
import { setGraphicsQuality,useGraphicsQuality } from './graphicsPreference';
import './hud.css';

export function GraphicsSettings({language}:{language:LanguageCode}) {
  const low=useGraphicsQuality();const text=sceneText(language);
  return <fieldset className="hud-graphics"><legend>{language==='pt-BR'?'Gráficos':language==='es'?'Gráficos':'Graphics'}</legend>
    <span>{text.quality}</span><div>{([true,false] as const).map(value=><label key={String(value)}><input type="radio" name="graphics-quality" checked={low===value} onChange={()=>setGraphicsQuality(value)}/><span>{value?text.low:text.standard}</span></label>)}</div>
  </fieldset>;
}
