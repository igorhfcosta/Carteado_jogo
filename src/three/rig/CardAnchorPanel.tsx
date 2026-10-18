import type { Dispatch, SetStateAction } from 'react';
import type { CharacterDefinition } from '../players/characterRegistry';
import type { RigControls } from './rigTypes';
import type { CardAnchorName, HandCardAnchor } from './cardAnchors';

export function CardAnchorPanel({character,controls,setControls}:{character:CharacterDefinition;controls:RigControls;setControls:Dispatch<SetStateAction<RigControls>>}) {
  const name=controls.selectedAnchor,anchor=controls.anchors[name];
  const patch=(value:Partial<HandCardAnchor>)=>setControls(old=>({...old,anchors:{...old.anchors,[name]:{...old.anchors[name]!,...value}}}));
  if(!character.cards)return null;
  return <details open className="rig-anchor-panel"><summary>Calibração das cartas · palma</summary>
    <label className="rig-debug-check"><input type="checkbox" checked={controls.anchorsVisible} onChange={e=>{const checked=e.target.checked;setControls(old=>({...old,anchorsVisible:checked}));}}/> Mostrar âncoras das cartas</label>
    <label>Âncora selecionada<select aria-label="Âncora selecionada" value={name} onChange={e=>{const selectedAnchor=e.target.value as CardAnchorName;setControls(old=>({...old,selectedAnchor}));}}>
      {Object.keys(controls.anchors).map(key=><option key={key} value={key}>{key==='leftHandCardAnchor'?'Mão esquerda':'Mão direita'}</option>)}
    </select></label>
    {anchor&&<>
      <small>{anchor.bone} · {anchor.palmBones?`centro entre ${anchor.palmBones.join(' / ')}`:'posição local medida no punho'}. Ponto = contato; eixos e plano = orientação do leque.</small>
      {(['position','rotation'] as const).map(field=><fieldset key={field}><legend>{field==='position'?'Posição local · unidades do GLB':'Rotação local do leque · graus'}</legend>
        {(['X','Y','Z'] as const).map((axis,i)=><label key={axis}>{axis}<input aria-label={`Âncora ${field} ${axis}`} type={field==='position'?'number':'range'} min={field==='position'?undefined:-180} max={field==='position'?undefined:180} step={field==='position'?.001:1} value={anchor[field][i]} onChange={e=>{
          const next:[number,number,number]=[...anchor[field]];next[i]=Number(e.target.value);patch({[field]:next});
        }}/><output>{anchor[field][i].toFixed(field==='position'?3:0)}</output></label>)}
      </fieldset>)}
      <label>Escala da âncora<input aria-label="Escala da âncora" type="range" min={.5} max={1.5} step={.01} value={anchor.scale??1} onChange={e=>patch({scale:Number(e.target.value)})}/><output>{(anchor.scale??1).toFixed(2)}</output></label>
      {([['tilt','Inclinação do leque',-45,45,1],['width','Abertura do leque',.1,.6,.01],['gripX','Contato lateral do leque',-.3,.3,.01]] as const).map(([key,label,min,max,step])=><label key={key}>{label}<input aria-label={label} type="range" min={min} max={max} step={step} value={anchor.fan[key]} onChange={e=>patch({fan:{...anchor.fan,[key]:Number(e.target.value)}})}/><output>{anchor.fan[key].toFixed(2)}</output></label>)}
      <button type="button" onClick={()=>setControls(old=>({...old,activeAnchor:name}))}>Usar esta mão para o leque</button>
      <button type="button" onClick={()=>patch(structuredClone(character.cards!.anchors[name]!))}>Restaurar âncora do registro</button>
      <label>Configuração para salvar no registro<textarea aria-label="Configuração da âncora" readOnly rows={5} value={JSON.stringify(anchor,null,2)}/></label>
      <small>A calibração fica nesta sessão. Copie a configuração aprovada para characterRegistry.ts.</small>
    </>}
  </details>;
}
