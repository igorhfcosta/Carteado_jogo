import { useState, useSyncExternalStore } from 'react';

export type HudLogMode = 'closed' | 'preview' | 'full';
const query = '(max-width: 600px), (max-height: 500px)';
const snapshot = () => window.matchMedia(query).matches;
function subscribe(notify: () => void) {
  const media = window.matchMedia(query);
  media.addEventListener('change', notify);
  return () => media.removeEventListener('change', notify);
}

/** choiceEntry identifies a local chooseDice entry; null means no eligible phase. */
export function useHudPanels(choiceEntry: string | null = null) {
  const compact = useSyncExternalStore(subscribe, snapshot, () => false);
  const [panels, setPanels] = useState<{dice:boolean|null;log:HudLogMode|null;choiceEntry:string|null}>(() => ({
    dice:choiceEntry===null ? null : true,
    log:choiceEntry!==null && compact ? 'closed' : null,
    choiceEntry,
  }));
  // React retries this component before committing children. Consume each entry
  // once, so manual collapse survives timer ticks and updates within the phase.
  if (panels.choiceEntry !== choiceEntry) {
    setPanels({...panels,choiceEntry,...(choiceEntry===null ? {} : {dice:true,log:compact ? 'closed' : panels.log})});
  }
  const logMode = panels.log ?? (compact ? 'closed' : 'preview');
  const diceOpen = (panels.dice ?? !compact) && (!compact || logMode==='closed');
  const toggleDice = () => setPanels(previous => {
    const previousLog = previous.log ?? (compact ? 'closed' : 'preview');
    const wasOpen = (previous.dice ?? !compact) && (!compact || previousLog==='closed');
    return { ...previous, dice: !wasOpen, log: compact ? 'closed' : previous.log };
  });
  const toggleLog = () => setPanels(previous => {
    const mode = previous.log ?? (compact ? 'closed' : 'preview');
    return { ...previous, dice: compact ? false : previous.dice,
      log: mode==='closed' ? 'preview' : mode==='preview' ? 'full' : compact ? 'closed' : 'preview' };
  });
  const closeLog = () => setPanels(previous => ({...previous,log:'closed'}));
  return {diceOpen,logMode,toggleDice,toggleLog,closeLog};
}
