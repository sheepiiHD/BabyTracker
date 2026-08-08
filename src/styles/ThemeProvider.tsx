import { createContext, useContext, useEffect, useMemo, useState, type PropsWithChildren } from "react";
import * as SystemUI from "expo-system-ui";

import {
  atlasPalette,
  moonlitPalette,
  type ThemeMode,
  type ThemePalette,
} from "./theme";

type AppThemeContextValue = {
  mode: ThemeMode;
  palette: ThemePalette;
  setMode: (mode: ThemeMode) => void;
  toggleMode: () => void;
};

const AppThemeContext = createContext<AppThemeContextValue | null>(null);

export function AppThemeProvider({ children }: PropsWithChildren) {
  const [mode, setMode] = useState<ThemeMode>("atlas");
  const palette = mode === "moonlit" ? moonlitPalette : atlasPalette;

  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(palette.background);
  }, [palette.background]);

  const value = useMemo<AppThemeContextValue>(
    () => ({
      mode,
      palette,
      setMode,
      toggleMode: () => setMode((current) => (current === "atlas" ? "moonlit" : "atlas")),
    }),
    [mode, palette],
  );

  return <AppThemeContext.Provider value={value}>{children}</AppThemeContext.Provider>;
}

export const useAppTheme = (): AppThemeContextValue => {
  const value = useContext(AppThemeContext);
  if (!value) throw new Error("useAppTheme must be used inside AppThemeProvider.");
  return value;
};
