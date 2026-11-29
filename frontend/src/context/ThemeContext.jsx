import { createContext, useContext, useMemo } from 'react';

const ThemeContext = createContext();

export function ThemeProvider({ children }) {
  const mode = 'light';
  document.documentElement.setAttribute('data-theme', mode);

  const toggleMode = () => {};

  const value = useMemo(() => ({ mode, toggleMode }), [mode]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);