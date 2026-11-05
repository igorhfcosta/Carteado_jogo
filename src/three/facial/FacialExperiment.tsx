import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { Mesh, SkinnedMesh, type Object3D } from 'three';
import type { FacialController } from './FacialController';
import type { ReactionController } from './ReactionController';
import { emotionalExpressions, facialLabels } from './facialRegistry';
import { bubbleMessages, reactionEventLabels, type ReactionEvent } from './reactionMap';
import type { SocialTable, SocialMember } from './socialTable';
import { dialogueEvents, type DialogueEvent } from './dialogues';
import './facial-debug.css';

function PreviewModel({ source, controller, focus }: { source: Object3D; controller: FacialController; focus: number }) {
  const model = useMemo(() => clone(source), [source]);
  const camera = useThree(s => s.camera);
  useEffect(() => {
    camera.lookAt(0, focus, .02); camera.updateProjectionMatrix();
    model.traverse(node => { if (node instanceof Mesh) node.material = controller.material; });
    return () => { model.traverse(node => { if (node instanceof SkinnedMesh) node.skeleton.dispose(); }); };
  }, [model, controller, camera, focus]);
  return <primitive object={model} dispose={null} />;
}

function DialoguePanel({ table, playerId, visible, duration, priority, respectSpam }: { table: SocialTable; playerId: string; visible: boolean; duration: number; priority: number; respectSpam: boolean }) {
  const [event, setEvent] = useState<DialogueEvent>('goodPlay');
  return <details><summary>Diálogos do personagem</summary>
    <label>Evento do diálogo<select aria-label="Evento do diálogo" value={event} onChange={e => setEvent(e.target.value as DialogueEvent)}>
      {(Object.keys(dialogueEvents) as DialogueEvent[]).map(key => <option key={key} value={key}>{dialogueEvents[key]}</option>)}
    </select></label>
    <div className="facial-debug-actions facial-debug-expressions">{table.dialogueOptions(playerId, event).map((phrase, index) =>
      <button type="button" key={phrase} disabled={!visible} onClick={() => { table.testDialogue(playerId, event, performance.now() / 1000, index, respectSpam, duration / 1000, priority); }}>{phrase}</button>)}</div>
    <button type="button" disabled={!visible} onClick={() => { table.testDialogue(playerId, event, performance.now() / 1000, undefined, respectSpam, duration / 1000, priority); }}>Variar frase</button>
    <p aria-live="polite">Última frase: <strong>{table.lastDialogue(playerId) || 'Nenhuma'}</strong></p>
    <small>Escolha direta permite repetir para inspeção. Variar evita repetição. Usa duração, prioridade e intervalo dos testes de balão.</small>
  </details>;
}

function Panel({ controller, source, playerId, name, characterId, table, members, select }: { controller: ReactionController; source: Object3D; playerId: string; name: string; characterId: string; table: SocialTable; members: readonly SocialMember[]; select: (id: string) => void }) {
  const facial = controller.facial;
  const status = useSyncExternalStore(facial.subscribe, facial.getSnapshot);
  const reaction = useSyncExternalStore(controller.subscribe, controller.getSnapshot);
  const bubble = useSyncExternalStore(controller.bubble.subscribe, controller.bubble.getSnapshot);
  const [open, setOpen] = useState(true), [preview, setPreview] = useState(false);
  const [text, setText] = useState('Boa!'), [duration, setDuration] = useState(1800), [priority, setPriority] = useState(2);
  const [clock, setClock] = useState(0), [respectSpam, setRespectSpam] = useState(false);
  const focus = characterId === 'ana' ? .87 : .85;
  const now = () => performance.now() / 1000;
  useEffect(() => { facial.setCacheLimit(Infinity); void facial.loadTextures(); return () => facial.setCacheLimit(3); }, [facial]);
  useEffect(() => { const timer = setInterval(() => setClock(performance.now() / 1000), 200); return () => clearInterval(timer); }, []);
  const configure = (patch: Parameters<SocialTable['configure']>[0]) => { table.configure(patch); setClock(now()); };
  const manualBubble = (message: string) => {
    if (respectSpam) { controller.manualSelect(status.selected); controller.bubble.show(message, now(), duration / 1000, priority, true); }
    else controller.showBubble(message, now(), duration / 1000, priority);
  };
  const panelId = `facial-debug-${playerId}`;
  const close = () => { controller.setAutomatic(true); setOpen(false); };
  return <div className="facial-debug-ui">
    <button type="button" className="facial-debug-toggle" aria-expanded={open} aria-controls={panelId}
      onClick={() => { if (open) close(); else setOpen(true); }}>Facial Debug</button>
    {open && <section className="facial-debug-panel" id={panelId} aria-label="Facial Debug">
      <header><strong>Facial Debug · {name}</strong><button type="button" aria-label="Fechar Facial Debug" onClick={close}>Fechar</button></header>
      <small>Somente desenvolvimento · testes locais</small>
      <label>Personagem / instância<select aria-label="Personagem e instância" value={playerId} onChange={e => select(e.target.value)}>
        {members.map(m => <option key={m.id} value={m.id}>{m.name} · {m.id}</option>)}
      </select></label>
      <label><input type="checkbox" checked={reaction.automatic} aria-label="Reações automáticas do jogo"
        onChange={event => controller.setAutomatic(event.target.checked)} /> Reações automáticas do jogo</label>
      <p aria-live="polite">Expressão: <strong>{facialLabels[status.selected]}</strong>{status.blinking ? ' · piscando' : ''}</p>
      <div className="facial-debug-actions facial-debug-expressions">{emotionalExpressions.map(expression =>
        <button type="button" key={expression} aria-pressed={status.selected === expression}
          disabled={!status.available.includes(expression)}
          onClick={() => controller.manualSelect(expression)}>{facialLabels[expression]}</button>)}</div>
      <button type="button" disabled={!status.available.includes('closed')} aria-pressed={status.selected === 'closed'}
        onClick={() => controller.manualSelect('closed')}>Olhos fechados</button>
      <div className="facial-debug-actions"><button type="button" onClick={() => controller.restore()}>Restaurar original</button>
        <button type="button" aria-pressed={preview} onClick={() => setPreview(!preview)}>{preview ? 'Ocultar rosto' : 'Ampliar rosto'}</button></div>
      {preview && <div className="facial-debug-preview" aria-label="Visualização isolada do rosto">
        <Canvas dpr={1} camera={{ position: [.025, focus, .58], fov: 27, near: .01, far: 5 }}>
          <color attach="background" args={['#21192b']} /><ambientLight intensity={1.6} />
          <directionalLight position={[1, 2, 3]} intensity={2} /><PreviewModel source={source} controller={facial} focus={focus} />
        </Canvas></div>}
      <details open><summary>Piscadas</summary>
        <button type="button" disabled={!status.blinkSupported} onClick={() => facial.blink(now())}>Piscar uma vez</button>
        <label><input type="checkbox" checked={status.automatic} disabled={!status.blinkSupported} aria-label="Piscadas automáticas"
          onChange={event => facial.configure(event.target.checked, status.interval, now())} /> Piscadas automáticas</label>
        <label>Intervalo: {status.interval} s<input type="range" min="1" max="15" step=".5" aria-label="Intervalo entre piscadas"
          value={status.interval} onChange={event => facial.configure(status.automatic, Number(event.target.value), now())} /></label>
        <label>Duração total: <output>{status.blinkDurationMs} ms</output>
          <input type="range" min="60" max="600" step="10" aria-label="Duração total da piscada em ms"
            value={status.blinkDurationMs} onChange={event => facial.setBlinkDuration(Number(event.target.value), now())} /></label>
      </details>
      <details><summary>Balões de reação</summary>
        <label><input type="checkbox" checked={respectSpam} onChange={e => setRespectSpam(e.target.checked)} /> Respeitar intervalo global nos testes</label>
        <label><input type="checkbox" checked={bubble.visible} aria-label="Mostrar balões"
          onChange={event => controller.bubble.setVisible(event.target.checked)} /> Mostrar balões</label>
        <div className="facial-debug-actions facial-debug-expressions">{bubbleMessages.map(message =>
          <button key={message} type="button" disabled={!bubble.visible}
            onClick={() => { setText(message); manualBubble(message); }}>{message}</button>)}</div>
        <label>Texto<input type="text" aria-label="Texto do balão" maxLength={32} value={text} onChange={event => setText(event.target.value)} /></label>
        <label>Duração: {duration} ms<input type="range" min="500" max="5000" step="100" aria-label="Duração do balão em ms"
          value={duration} onChange={event => setDuration(Number(event.target.value))} /></label>
        <label>Prioridade<select aria-label="Prioridade do balão" value={priority} onChange={event => setPriority(Number(event.target.value))}>
          {[1, 2, 3].map(value => <option key={value} value={value}>{value}</option>)}</select></label>
        <label>Teste de posição<select aria-label="Teste de posição" defaultValue="head" onChange={e => controller.bubble.setPositionTest(e.target.value)}>
          <option value="head">Cabeça real</option><option value="top-left">Borda superior esquerda</option><option value="top-center">Borda superior central</option><option value="top-right">Borda superior direita</option>
        </select></label>
        <div className="facial-debug-actions"><button type="button" disabled={!bubble.visible} onClick={() => manualBubble(text)}>Exibir balão</button>
          <button type="button" onClick={() => controller.bubble.clear()}>Limpar balão</button></div>
      </details>
      <DialoguePanel table={table} playerId={playerId} visible={bubble.visible} duration={duration} priority={priority} respectSpam={respectSpam} />
      <details><summary>Simular evento</summary><div className="facial-debug-actions facial-debug-expressions">
        {(Object.keys(reactionEventLabels) as ReactionEvent[]).map(event => <button key={event} type="button"
          onClick={() => table.simulate(playerId, event, now())}>{reactionEventLabels[event]}</button>)}
        <button type="button" onClick={() => table.simulate(playerId, 'opponentDiscard', now())}>Adversário descarta várias</button>
        <button type="button" onClick={() => table.simulate(playerId, 'opponentNear', now())}>Adversário com uma carta</button>
        <button type="button" onClick={() => table.simulate(playerId, 'effect', now())}>Carta de efeito</button>
      </div></details>
      <details><summary>Controle social global</summary>
        <label><input type="checkbox" checked={table.settings.automatic} onChange={e => configure({ automatic: e.target.checked })} /> Reações sociais automáticas</label>
        <label><input type="checkbox" checked={table.settings.bubbles} onChange={e => configure({ bubbles: e.target.checked })} /> Balões automáticos</label>
        <label>Intervalo global: {table.settings.gap} s<input aria-label="Intervalo global de balões" type="range" min="10" max="60" step="1" value={table.settings.gap} onChange={e => configure({ gap: Number(e.target.value) })}/></label>
        <label>Chance de balão: {Math.round(table.settings.bubbleChance * 100)}%<input aria-label="Chance de balão" type="range" min="0" max="100" value={table.settings.bubbleChance * 100} onChange={e => configure({ bubbleChance: Number(e.target.value) / 100 })}/></label>
        <label>Duração da expressão: {table.settings.duration} s<input aria-label="Duração das expressões" type="range" min="1" max="6" step=".1" value={table.settings.duration} onChange={e => configure({ duration: Number(e.target.value) })}/></label>
        <label>Chance de observador: {Math.round(table.settings.observerChance * 100)}%<input aria-label="Chance de reação de adversário" type="range" min="0" max="100" value={table.settings.observerChance * 100} onChange={e => configure({ observerChance: Number(e.target.value) / 100 })}/></label>
      </details>
      <details><summary>Informações técnicas</summary>
        <dl><dt>Origem</dt><dd>{reaction.automatic ? 'Automático' : 'Manual'} · {reaction.source}</dd>
          <dt>Último evento</dt><dd>{reaction.lastEvent ? reactionEventLabels[reaction.lastEvent] : 'Nenhum'} · {reaction.origin}</dd>
          <dt>Reação</dt><dd>{reaction.event ? reactionEventLabels[reaction.event] : 'Estado padrão'}{reaction.pending ? ' · aguardando textura' : ''}</dd>
          <dt>Textura</dt><dd>{status.texture}</dd><dt>Dimensões</dt><dd>{status.dimensions}</dd>
          <dt>Carregamento</dt><dd>{status.loading ? 'Carregando…' : status.errors.length ? 'Falha parcial' : 'Pronto'}</dd>
          <dt>Atlas carregados</dt><dd>{status.loaded} (inclui original)</dd>
          <dt>Camada de piscada</dt><dd>{status.blinkSupported ? 'Pronta' : 'Carregando máscara'}</dd>
          <dt>Prioridade ativa</dt><dd>{Math.max(reaction.priority, bubble.priority)}</dd>
          <dt>Último evento global</dt><dd>{table.diagnostic.last || 'Nenhum'} · {table.diagnostic.source}</dd>
          <dt>Balão ativo</dt><dd>{members.find(m => m.controller.bubble.getSnapshot().text)?.name ?? 'Nenhum'}</dd>
          <dt>Bloqueio global</dt><dd>{Math.max(0, table.diagnostic.blockUntil - clock).toFixed(1)} s</dd>
          <dt>Supressão</dt><dd>{controller.bubble.positionReason || table.diagnostic.suppressed || 'Nenhuma'}</dd></dl>
      </details>
      {status.errors.length > 0 && <div role="alert">{status.errors.map(error => <p key={error}>{error}</p>)}
        <button type="button" disabled={status.loading} onClick={() => { void facial.loadTextures(); }}>Tentar novamente</button></div>}
    </section>}
  </div>;
}

/** DEV panel only. The runtime and the body animation have separate owners. */
export default function FacialExperiment({ table }: { table: SocialTable }) {
  const portal = useMemo(() => ({ current: document.body }), []);
  const members = useSyncExternalStore(table.subscribe, table.getSnapshot);
  const [selected, setSelected] = useState('');
  const member = members.find(m => m.id === selected) ?? members.find(m => m.characterId === 'igor') ?? members[0];
  if (!member) return null;
  const select = (id: string) => { member.controller.setAutomatic(true); setSelected(id); };
  return <Html portal={portal} fullscreen calculatePosition={(_object, _camera, size) => [size.width / 2, size.height / 2]}
    zIndexRange={[56, 56]} style={{ pointerEvents: 'none' }}><Panel key={member.id} controller={member.controller} source={member.source} playerId={member.id}
      name={member.name} characterId={member.characterId} table={table} members={members} select={select} /></Html>;
}
