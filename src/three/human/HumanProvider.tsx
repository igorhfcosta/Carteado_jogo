import {useMemo,useState,type ReactNode} from 'react';
import {HumanContext} from './humanState';
import {defaultHumanSettings} from './humanSettings';
export function HumanProvider({children}:{children:ReactNode}) {
  const [settings,setSettings]=useState(defaultHumanSettings);
  const value=useMemo(()=>({settings,setSettings}),[settings]);
  return <HumanContext.Provider value={value}>{children}</HumanContext.Provider>;
}
