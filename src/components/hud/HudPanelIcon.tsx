export function HudPanelIcon({ kind }: { kind: 'dice' | 'log' | 'chevron' | 'close' }) {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {kind==='dice' && <><rect x="3" y="3" width="18" height="18" rx="4" />{[[8,8],[16,8],[12,12],[8,16],[16,16]].map(([x,y])=><circle key={`${x}:${y}`} cx={x} cy={y} r=".8" fill="currentColor" />)}</>}
    {kind==='log' && <><path d="M6 3h12a2 2 0 0 1 2 2v16H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" /><path d="M8 3v18M11 8h5M11 12h5M11 16h3" /></>}
    {kind==='chevron' && <path d="m9 5 7 7-7 7" />}
    {kind==='close' && <path d="m6 6 12 12M18 6 6 18" />}
  </svg>;
}
