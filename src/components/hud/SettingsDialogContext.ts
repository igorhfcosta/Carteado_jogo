import { createContext } from 'react';
export const SettingsDialogContext = createContext<(() => void) | null>(null);
