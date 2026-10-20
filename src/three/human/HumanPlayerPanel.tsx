import {useContext} from 'react';
import {HumanContext} from './humanState';
import {defaultHumanSettings,resetHandAdjustments,type ArmSettings,type HumanSettings,type Triple} from './humanSettings';

/** DEV-only controls, hosted by the existing Rig Debug. */
export function HumanPlayerPanel(){
  const context=useContext(HumanContext);if(!context)return null;
  const {settings:c,setSettings}=context;
  const patch=(values:Partial<HumanSettings>)=>setSettings(old=>({...old,...values}));
  const armPatch=(side:'left'|'right',values:Partial<ArmSettings>)=>setSettings(old=>({...old,[side]:{...old[side],...values}}));
  const range=(name:string,value:number,min:number,max:number,change:(v:number)=>void,step=1)=><label key={name}>{name}<input type="range" aria-label={name} min={min} max={max} step={step} value={value} onChange={e=>change(Number(e.target.value))}/><output>{value.toFixed(step<1?2:0)}</output></label>;
  const vector=(name:string,value:Triple,limit:number,change:(v:Triple)=>void)=>(['X','Y','Z'] as const).map((axis,i)=>range(`${name} ${axis}`,value[i],-limit,limit,n=>{const next=[...value] as Triple;next[i]=n;change(next);}));
  const check=(name:string,value:boolean,change:(v:boolean)=>void)=><label className="rig-debug-check"><input type="checkbox" checked={value} onChange={e=>change(e.target.checked)}/>{name}</label>;
  return <details data-human-player-debug><summary>Jogador humano 3D</summary>
    <p>Igor completo, sem recorte. No jogo, o grupo é enquadrado abaixo da câmera. Posições em pixels; rotações em graus.</p>
    {check('Ativar Igor do jogador humano',c.enabled,enabled=>patch({enabled}))}
    {check('Mostrar corpo inteiro (calibração)',c.calibration,calibration=>patch({calibration}))}
    <p>A inspeção centraliza a mesma instância inteira e preserva os ajustes. Volte ao modo normal para avaliar o encaixe real.</p>
    <button type="button" onClick={()=>patch({calibration:false})}>Voltar ao enquadramento normal</button>
    {check('Mostrar eixos do Igor humano',c.helpers,helpers=>patch({helpers}))}
    <fieldset><legend>Transformação global</legend>
      {vector('Posição humana',c.position,350,position=>patch({position}))}
      {vector('Rotação humana',c.rotation,180,rotation=>patch({rotation}))}
      {range('Escala humana',c.scale,.7,1.6,scale=>patch({scale}),.01)}
    </fieldset>
    <details open data-human-hand-adjustments><summary>Ajuste das mãos do jogador</summary>
    <p>Distâncias entre as duas mãos, em pixels de referência. A largura visível do leque é a referência principal; os limites acompanham o tamanho da tela. Valores manuais extremos podem ultrapassar o alcance do modelo.</p>
    <fieldset><legend>Abertura automática</legend>
      {check('Adaptar automaticamente ao leque',c.automatic,automatic=>patch({automatic}))}
      {range('Distância base entre as mãos',c.baseDistance,0,500,baseDistance=>patch({baseDistance}))}
      {range('Fator por quantidade de cartas',c.countFactor,0,20,countFactor=>patch({countFactor}),.5)}
      {range('Fator pela largura do leque',c.widthFactor,0,1.2,widthFactor=>patch({widthFactor}),.01)}
      {range('Limite mínimo de abertura',c.minDistance,0,500,minDistance=>patch({minDistance}))}
      {range('Limite máximo de abertura',c.maxDistance,0,700,maxDistance=>patch({maxDistance}))}
      {range('Velocidade de interpolação (0 = imediata)',c.smoothing,0,30,smoothing=>patch({smoothing}),.5)}
    </fieldset>
    {(['left','right'] as const).map(side=>{
      const name=side==='left'?'esquerda':'direita',arm=c[side];
      return <fieldset key={side}><legend>Mão {name}</legend>
        {vector(`Offset da mão ${name}`,arm.support,120,support=>armPatch(side,{support}))}
        {vector(`Rotação da mão ${name}`,arm.wrist,180,wrist=>armPatch(side,{wrist}))}
      </fieldset>;
    })}
    <fieldset><legend>Braços / compensação geral</legend>
      {range('Abertura dos braços',c.opening,.4,1.5,opening=>patch({opening}),.01)}
      {range('Abertura geral adicional',c.extraSpread,-80,100,extraSpread=>patch({extraSpread}))}
      {range('Intensidade da adaptação',c.adaptation,0,1.5,adaptation=>patch({adaptation}),.01)}
      {range('Altura dos braços',c.height,-100,100,height=>patch({height}))}
      {range('Avanço dos braços',c.advance,-100,100,advance=>patch({advance}))}
      {range('Compensação global da pose (cotovelos)',c.elbowHeight,-100,100,elbowHeight=>patch({elbowHeight}))}
      {range('Inclinação das mãos',c.handTilt,-90,90,handTilt=>patch({handTilt}))}
    </fieldset>
    <button type="button" onClick={()=>setSettings(old=>resetHandAdjustments(old,'hands'))}>Resetar ajustes das mãos</button>
    <button type="button" onClick={()=>setSettings(old=>resetHandAdjustments(old,'offsets'))}>Resetar apenas offsets</button>
    <button type="button" onClick={()=>setSettings(old=>resetHandAdjustments(old,'rotations'))}>Resetar apenas rotações</button>
    <button type="button" onClick={()=>setSettings(defaultHumanSettings())}>Restaurar preset padrão</button>
    </details>
    {(['left','right'] as const).map(side=>{
      const name=side==='left'?'esquerdo':'direito',arm=c[side];
      return <details key={side}><summary>Braço {name}</summary>
        {range(`Afastamento ${name}`,arm.spread,-120,120,spread=>armPatch(side,{spread}))}
        {vector(`Ombro ${name}`,arm.shoulder,90,shoulder=>armPatch(side,{shoulder}))}
        {vector(`Cotovelo ${name}`,arm.elbow,90,elbow=>armPatch(side,{elbow}))}
      </details>;
    })}
    <button type="button" onClick={()=>{const d=defaultHumanSettings();patch({left:d.left,right:d.right,opening:1,height:0,advance:0,elbowHeight:0,handTilt:0});}}>Restaurar pose-base humana</button>
    <button type="button" onClick={()=>setSettings(defaultHumanSettings())}>Reset completo do jogador humano</button>
  </details>;
}
