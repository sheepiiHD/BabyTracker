import { useMemo } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text } from "react-native";

import { radii, typography, type ThemePalette } from "../styles/theme";
import { useAppTheme } from "../styles/ThemeProvider";

type ActionButtonProps = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  tone?: "dark" | "light" | "feed" | "diaper" | "sleep" | "hospital";
};

const toneColors = (palette: ThemePalette) => ({
  dark: { background: palette.button, border: palette.button, foreground: palette.buttonText },
  light: { background: palette.surface, border: palette.lineStrong, foreground: palette.ink },
  feed: { background: palette.feedSoft, border: palette.feed, foreground: palette.ink },
  diaper: { background: palette.diaperSoft, border: palette.diaper, foreground: palette.ink },
  sleep: { background: palette.sleepSoft, border: palette.sleep, foreground: palette.ink },
  hospital: { background: palette.hospitalSoft, border: palette.hospital, foreground: palette.ink },
});

export function ActionButton({ label, onPress, disabled, loading, tone = "dark" }: ActionButtonProps) {
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const toneColor = toneColors(palette)[tone];

  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: toneColor.background,
          borderColor: toneColor.border,
          opacity: disabled ? 0.42 : pressed ? 0.84 : 1,
          transform: [{ scale: pressed ? 0.99 : 1 }],
        },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={toneColor.foreground} />
      ) : (
        <Text style={[styles.label, { color: toneColor.foreground }]}>{label}</Text>
      )}
    </Pressable>
  );
}

const createStyles = (palette: ThemePalette) =>
  StyleSheet.create({
    button: {
      alignItems: "center",
      borderRadius: radii.md,
      borderWidth: 1,
      justifyContent: "center",
      minHeight: 50,
      paddingHorizontal: 18,
      paddingVertical: 12,
    },
    label: {
      fontFamily: typography.bodyMedium,
      fontSize: 15,
      fontWeight: "700",
      letterSpacing: 0.1,
    },
  });
