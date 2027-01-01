import { createContext, useContext, useState, type ReactNode } from 'react';

export type UiMode = 'beginner' | 'expert';

const STORAGE_KEY = 'enertech-ui-mode';

interface UiModeContextValue {
  mode: UiMode;
  isExpert: boolean;
  setMode: (mode: UiMode) => void;
  toggleMode: () => void;
}

const UiModeContext = createContext<UiModeContextValue | null>(null);

function readInitialMode(): UiMode {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'expert' ? 'expert' : 'beginner';
  } catch {
    return 'beginner';
  }
}

export function UiModeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<UiMode>(readInitialMode);

  const setMode = (next: UiMode) => {
    setModeState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore storage errors in private/restricted contexts
    }
  };

  const toggleMode = () => setMode(mode === 'expert' ? 'beginner' : 'expert');

  return (
    <UiModeContext.Provider value={{ mode, isExpert: mode === 'expert', setMode, toggleMode }}>
      {children}
    </UiModeContext.Provider>
  );
}

export function useUiMode(): UiModeContextValue {
  const ctx = useContext(UiModeContext);
  if (!ctx) throw new Error('useUiMode must be used inside UiModeProvider');
  return ctx;
}
