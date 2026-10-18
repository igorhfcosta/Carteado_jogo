import type { LanguageCode } from '../../game/state/types';
import { useId } from 'react';
import { translate } from '../../i18n';
import { setGraphicsQuality,useGraphicsQuality } from './graphicsPreference';

export function GraphicsSettings({language,id}:{language:LanguageCode;id?:string}) {
  const low=useGraphicsQuality();
  const selectId=useId();
  return <div className="settings-graphics"><label htmlFor={selectId} id={id}>{translate(language,'settings.graphicsQuality')}</label>
    <select id={selectId} value={low?'low':'standard'} onChange={event=>setGraphicsQuality(event.target.value==='low')}>
      <option value="low">{translate(language,'settings.low')}</option>
      <option value="standard">{translate(language,'settings.high')}</option>
    </select>
  </div>;
}
