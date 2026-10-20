import { useEffect, useState } from 'react';
import type { Object3D } from 'three';
import type { LanguageCode } from '../../game/state/types';
import { rigAnimationText } from '../../i18n/rigAnimation';
import { listRigMotions } from './rigMotion';
import type { AnimationClipId } from './rigAnimationController';

/** Mounted only inside the existing DEV panel; one short-lived diagnostics timer. */
export function AnimationLab({scene,language,onPrepare}:{scene:Object3D;language?:LanguageCode;onPrepare:(playerId:string)=>void}) {
  const t=rigAnimationText(language);
  const [selected,setSelected]=useState('ana');
  const [speed,setSpeed]=useState(1),[intensity,setIntensity]=useState(1),[repeat,setRepeat]=useState(1);
  const [,refresh]=useState(0);
  useEffect(()=>{
    const timer=window.setInterval(()=>refresh(n=>n+1),250);
    return ()=>{window.clearInterval(timer);listRigMotions(scene).forEach(m=>{if(m.animation.manual)m.automatic();});};
  },[scene]);
  const motions=listRigMotions(scene),motion=motions.find(m=>m.characterId===selected),d=motion?.diagnostics;
  const test=(clip:AnimationClipId)=>{if(motion){onPrepare(motion.playerId);motion.preview(clip,{speed,intensity,repeat});}};
  const buttons=(ids:AnimationClipId[])=><div className="rig-animation-buttons">{ids.map(id=><button type="button" key={id} data-animation={id} disabled={!motion} onClick={()=>test(id)}>{id==='victory'?t.celebrate:t[id]}</button>)}</div>;
  return <section className="rig-animation-lab" aria-label={t.title}>
    <h3>{t.title}</h3>
    <label>{t.character}<select aria-label={t.character} value={selected} onChange={e=>{if(motion?.animation.manual)motion.automatic();setSelected(e.target.value);}}>
      {(['ana','igor','rogerio'] as const).map(id=><option key={id} value={id} disabled={!motions.some(m=>m.characterId===id)}>{t[id]}</option>)}
    </select></label>
    {!motion&&<p role="status">{t.absent}</p>}
    <details open><summary>{t.wait}</summary>{buttons(['breathe','tableLook','posture','sideLook'])}</details>
    <details open><summary>{t.reactions}</summary>{buttons(['thinking','watchDice','draw','discard','satisfied','frustrated','surprise'])}</details>
    <details open><summary>{t.victory}</summary>{buttons(['victory'])}</details>
    <details><summary>{t.parameters}</summary>
      <label>{t.speed}<input aria-label={t.speed} type="range" min="0.5" max="1.5" step="0.1" value={speed} onChange={e=>setSpeed(+e.target.value)}/><output>{speed.toFixed(1)}×</output></label>
      <label>{t.intensity}<input aria-label={t.intensity} type="range" min="0.25" max="1.25" step="0.05" value={intensity} onChange={e=>setIntensity(+e.target.value)}/><output>{intensity.toFixed(2)}×</output></label>
      <label>{t.repeat}<select aria-label={t.repeat} value={repeat} onChange={e=>setRepeat(+e.target.value)}>{[1,2,3].map(n=><option key={n}>{n}</option>)}</select></label>
    </details>
    <div className="rig-animation-buttons">
      <button type="button" disabled={!motion} onClick={()=>motion?.automatic()}>{t.stop}</button>
      <button type="button" disabled={!motion} onClick={()=>{if(motion){onPrepare(motion.playerId);motion.restoreBase();}}}>{t.base}</button>
      <button type="button" disabled={!motion} onClick={()=>motion?.automatic()}>{t.automatic}</button>
    </div>
    {d&&<p className="rig-animation-diagnostic" data-animation-diagnostics>
      {t[selected as 'ana'|'igor'|'rogerio']} · {t.mode}: {d.mode} · {t.state}: {d.state}<br/>
      {t.clip}: {d.clip} · {t.progress}: {Math.round(d.phase*100)}% · P{d.priority}<br/>
      {t.missing}: {d.missing.join(', ')||t.none} · {t.conflict}: {d.conflict||t.none}
    </p>}
  </section>;
}
