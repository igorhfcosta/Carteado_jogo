import {createContext,type Dispatch,type SetStateAction} from 'react';
import type {HumanSettings} from './humanSettings';
export const HumanContext=createContext<{settings:HumanSettings;setSettings:Dispatch<SetStateAction<HumanSettings>>}|null>(null);
