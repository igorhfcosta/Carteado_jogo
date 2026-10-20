import { useContext, useMemo, useState, type Dispatch, type SetStateAction } from 'react';
import { useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import type { PlayerState } from '../../game/state/types';
import type { RigControls, RigMeta } from './rigTypes';
import type { Degrees, RigPose } from './rigProfile';
import './rig-debug.css';
import type { CharacterDefinition } from '../players/characterRegistry';
import { AnimationLab } from './AnimationLab';
import { rigAnimationText } from '../../i18n/rigAnimation';
import type { LanguageCode } from '../../game/state/types';
import { CardAnchorPanel } from './CardAnchorPanel';
import {HumanContext} from '../human/humanState';
import {HumanPlayerPanel} from '../human/HumanPlayerPanel';

const poses: [RigPose,string][]=[['rest','Pose original do GLB'],['seated','Sentado · repouso natural'],['table','Sentado · mãos próximas à mesa'],['raise','Levantar braço direito'],['reach','Alcançar cartão de teste'],['grip','Segurar leque · teste de pose']];
/** DEV controls only: visibility never changes the mounted model. */
export default function RigExperiment({player,character,controls,setControls,meta,language}:{player:PlayerState;character:CharacterDefinition;controls:RigControls;setControls:Dispatch<SetStateAction<RigControls>>;meta:RigMeta|null;language?:LanguageCode}) {
  const scene=useThree(s=>s.scene);
  const human=useContext(HumanContext);
  const [open,setOpen]=useState(()=>new URLSearchParams(location.search).get('rigDebug')==='1');
  const [collapsed,setCollapsed]=useState(false);
  const portal=useMemo(()=>({current:document.body}),[]);
  const select=(selected:number)=>setControls(old=>({...old,selected}));
  const patch=(value:Partial<RigControls>)=>setControls(old=>({...old,...value}));
  const selected=meta?.info[controls.selected];
  const angles=controls.offsets[controls.selected]??[0,0,0];
  const items=useMemo(()=>meta?.info??[],[meta]);
  const toggle=()=>{setOpen(value=>!value);setCollapsed(false);if(open)setControls(old=>({...old,bonesVisible:false,anchorsVisible:false,wiggle:false,animationPaused:false,offsets:{},pose:character.poses.initial}));};
  return <>
    <Html portal={portal} fullscreen calculatePosition={(_object,_camera,size)=>[size.width/2,size.height/2]} zIndexRange={[55,55]} style={{pointerEvents:'none'}}>
      <div className="rig-debug-ui">
        <button className="rig-debug-toggle" type="button" aria-pressed={open} aria-expanded={open&&!collapsed} aria-controls="rig-debug-panel" onClick={toggle}>Rig Debug</button>
        {open&&collapsed&&<button className="rig-debug-reopen" type="button" onClick={()=>setCollapsed(false)}>Painel</button>}
        {open&&<section hidden={collapsed} id="rig-debug-panel" className="rig-debug-panel" aria-label="Rig Debug" data-rig-ready={!!meta}>
          <header><strong>Rig Debug</strong><span>Somente desenvolvimento · {player.name}</span><span>{character.name} · {character.rigProfile.id}</span><button type="button" onClick={()=>setCollapsed(true)}>Recolher painel</button></header>
          {!meta&&<p role="status">Aguardando o modelo. Se o carregamento falhar, o avatar original permanece como fallback.</p>}
          {/* Drei Html creates a DOM root; explicitly bridge the private context. */}
          <HumanContext.Provider value={human}><HumanPlayerPanel/></HumanContext.Provider>
          {meta&&<>
            <p className="rig-debug-summary">{items.length} ossos · {meta.vertices.toLocaleString('pt-BR')} vértices · {meta.clips} clipes</p>
            <AnimationLab scene={scene} language={language} onPrepare={id=>{if(id===player.id)patch({pose:character.poses.initial,offsets:{},wiggle:false,animationPaused:false});}}/>
            <details><summary>{rigAnimationText(language).calibration}</summary>
            <CardAnchorPanel character={character} controls={controls} setControls={setControls}/>
            <label className="rig-debug-check"><input type="checkbox" checked={!!controls.animationPaused} onChange={e=>patch({animationPaused:e.target.checked})}/> Pausar animações da partida · pose aprovada</label>
            {!meta.validProfile&&<p role="alert">A estrutura difere do rig analisado. Presets anatômicos bloqueados; inspeção manual disponível.</p>}
            <label className="rig-debug-check"><input type="checkbox" checked={controls.bonesVisible} onChange={e=>patch({bonesVisible:e.target.checked})}/> Mostrar ossos e articulações</label>
            <label>Osso selecionado<select aria-label="Osso selecionado" value={controls.selected} onChange={e=>select(Number(e.target.value))}>{items.map((b,i)=><option key={b.name} value={i}>{b.name} · {b.anatomy}</option>)}</select></label>
            {selected&&<div className="rig-debug-bone-info" aria-live="polite">
              <strong>{selected.name} · {selected.anatomy}</strong>
              <span>Pai: {selected.parent}</span><span>Filhos: {selected.children.join(', ')||'nenhum'}</span>
              <span>Posição original: {selected.position.map(n=>n.toFixed(3)).join(' / ')}</span>
              <span>{selected.influencedVertices} vértices com peso &gt; 0,2</span>
            </div>}
            <fieldset><legend>Rotação local adicional · graus</legend>
              <small>Inspeção manual: rotações extremas podem atravessar a mesa.</small>
              {(['X','Y','Z'] as const).map((axis,i)=><label key={axis} className="rig-debug-axis"><span>{axis}</span><input type="range" aria-label={`Rotação ${axis}`} min={-180} max={180} step={1} value={angles[i]} onChange={e=>{
                const value=Number(e.target.value);setControls(old=>{const next:Degrees=[...(old.offsets[old.selected]??[0,0,0])];next[i]=value;return {...old,offsets:{...old.offsets,[old.selected]:next}};});
              }}/><output>{angles[i]}°</output></label>)}
              <button type="button" onClick={()=>patch({offsets:{...controls.offsets,[controls.selected]:[0,0,0]}})}>Zerar este osso</button>
            </fieldset>
            <label className="rig-debug-check"><input type="checkbox" checked={controls.wiggle} onChange={e=>patch({wiggle:e.target.checked})}/> Oscilar osso selecionado · X ±8°</label>
            <label>Movimento experimental<select aria-label="Movimento experimental" value={controls.pose} onChange={e=>patch({pose:e.target.value as RigPose,offsets:{},wiggle:false})}>{poses.filter(([id])=>character.poses.available.includes(id)).map(([id,label])=><option key={id} value={id} disabled={!meta.validProfile&&id!=='rest'}>{label}</option>)}</select></label>
            <div className="rig-debug-actions"><button type="button" onClick={()=>patch({pose:'rest',offsets:{},wiggle:false})}>Restaurar pose original</button><button type="button" disabled={!meta.validProfile} onClick={()=>patch({pose:character.poses.initial,offsets:{},wiggle:false})}>Sentar novamente</button></div>
            {controls.pose==='reach'&&<p>O cartão de alcance usa apenas o verso e não pertence à partida.</p>}
            {controls.pose==='grip'&&<p>O leque mantém somente os versos. Preensão aproximada: há duas cadeias digitais por mão.</p>}
            <details><summary>Ajuste de integração</summary>
              <label>Escala uniforme <input aria-label="Escala uniforme" type="range" min={2} max={5} step={.05} value={controls.scale} onChange={e=>patch({scale:Number(e.target.value)})}/><output>{controls.scale.toFixed(2)}×</output></label>
              <label>Orientação Y <input aria-label="Orientação Y" type="range" min={-180} max={180} value={controls.yaw} onChange={e=>patch({yaw:Number(e.target.value)})}/><output>{controls.yaw}°</output></label>
              <label>Altura adicional <input aria-label="Altura adicional" type="range" min={-.5} max={.5} step={.01} value={controls.height} onChange={e=>patch({height:Number(e.target.value)})}/><output>{controls.height.toFixed(2)}</output></label>
            </details>
            <p>Clique nas esferas do esqueleto para selecionar. Vermelho = X; verde = Y; azul = Z. Rotações são relativas ao preset; a pose original restaura os quaternions importados.</p>
            </details>
          </>}
        </section>}
      </div>
    </Html>
  </>;
}
