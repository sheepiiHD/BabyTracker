import { Platform } from "react-native";

export type ThemeMode = "atlas" | "moonlit";

export type ThemePalette = {
  mode: ThemeMode;
  isDark: boolean;
  background: string;
  surface: string;
  surfaceRaised: string;
  surfaceMuted: string;
  paper: string;
  paperWarm: string;
  ink: string;
  muted: string;
  softText: string;
  line: string;
  lineStrong: string;
  feed: string;
  feedSoft: string;
  diaper: string;
  diaperSoft: string;
  sleep: string;
  sleepSoft: string;
  growth: string;
  health: string;
  note: string;
  noteSoft: string;
  hospital: string;
  hospitalSoft: string;
  button: string;
  buttonText: string;
  warning: string;
  gold: string;
  signal: string;
  signalSoft: string;
  capturing: string;
  overlay: string;
  shadow: string;
};

export const atlasPalette: ThemePalette = {
  mode: "atlas",
  isDark: false,
  background: "#F7F4ED",
  surface: "#FFFDF8",
  surfaceRaised: "#FFFFFF",
  surfaceMuted: "#F0F0E8",
  paper: "#FFFDF8",
  paperWarm: "#F2F0E7",
  ink: "#234837",
  muted: "#5A685F",
  softText: "#626F67",
  line: "#D9DDD3",
  lineStrong: "#C5CDC2",
  feed: "#D98672",
  feedSoft: "#F8E4DC",
  diaper: "#76917B",
  diaperSoft: "#E4EDE3",
  sleep: "#6E8FA5",
  sleepSoft: "#E2EBF1",
  growth: "#47775A",
  health: "#B9635E",
  note: "#B58E3E",
  noteSoft: "#F5EBCF",
  hospital: "#986882",
  hospitalSoft: "#F1E3EA",
  button: "#315E49",
  buttonText: "#FFFDF8",
  warning: "#865414",
  gold: "#D1AA4F",
  signal: "#47775A",
  signalSoft: "#DDE9DF",
  capturing: "#805A18",
  overlay: "rgba(21, 35, 29, 0.58)",
  shadow: "#233B30",
};

export const moonlitPalette: ThemePalette = {
  mode: "moonlit",
  isDark: true,
  background: "#071427",
  surface: "#10213A",
  surfaceRaised: "#152943",
  surfaceMuted: "#0C1B31",
  paper: "#10213A",
  paperWarm: "#152943",
  ink: "#F4F7F2",
  muted: "#A8B6C8",
  softText: "#8799AF",
  line: "#29405C",
  lineStrong: "#385374",
  feed: "#F2A58F",
  feedSoft: "#3A2930",
  diaper: "#9CE5B4",
  diaperSoft: "#18372F",
  sleep: "#A9BDF7",
  sleepSoft: "#222F52",
  growth: "#9CE5B4",
  health: "#FF9D96",
  note: "#F0CD62",
  noteSoft: "#3A3420",
  hospital: "#E6A8CD",
  hospitalSoft: "#38273A",
  button: "#9CE5B4",
  buttonText: "#071427",
  warning: "#F0CD62",
  gold: "#F0CD62",
  signal: "#9CE5B4",
  signalSoft: "#17392F",
  capturing: "#F0CD62",
  overlay: "rgba(1, 7, 17, 0.72)",
  shadow: "#00040B",
};

// Kept as the daylight palette for legacy presentation code. New shared
// components use ThemeProvider so the Monitor can become Moonlit without
// duplicating its behavior or component structure.
export const colors = atlasPalette;

export const typography = {
  display: Platform.select({ android: "serif", ios: "Georgia", default: "serif" }),
  body: Platform.select({ android: "sans-serif", ios: "System", default: "sans-serif" }),
  bodyMedium: Platform.select({ android: "sans-serif-medium", ios: "System", default: "sans-serif" }),
  mono: Platform.select({ android: "monospace", ios: "Menlo", default: "monospace" }),
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
};

export const radii = {
  sm: 10,
  md: 16,
  lg: 22,
  xl: 28,
  full: 999,
};

export const shadowFor = (palette: ThemePalette, strong = false) => ({
  shadowColor: palette.shadow,
  shadowOffset: { width: 0, height: strong ? 12 : 6 },
  shadowOpacity: palette.isDark ? (strong ? 0.28 : 0.2) : strong ? 0.1 : 0.06,
  shadowRadius: strong ? 22 : 14,
  elevation: strong ? 4 : 2,
});

export const shadow = shadowFor(atlasPalette, true);
