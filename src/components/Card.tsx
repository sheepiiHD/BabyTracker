import { useMemo, type PropsWithChildren } from "react";
import { StyleSheet, View } from "react-native";

import { radii, shadowFor, type ThemePalette } from "../styles/theme";
import { useAppTheme } from "../styles/ThemeProvider";

type CardProps = PropsWithChildren<{
  tone?: "plain" | "warm" | "elevated";
}>;

export function Card({ children, tone = "plain" }: CardProps) {
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);

  return (
    <View style={[styles.card, tone === "warm" && styles.warm, tone === "elevated" && styles.elevated]}>
      {children}
    </View>
  );
}

const createStyles = (palette: ThemePalette) =>
  StyleSheet.create({
    card: {
      backgroundColor: palette.surface,
      borderColor: palette.line,
      borderRadius: radii.lg,
      borderWidth: 1,
      gap: 12,
      padding: 16,
    },
    warm: {
      backgroundColor: palette.surfaceMuted,
    },
    elevated: {
      backgroundColor: palette.surfaceRaised,
      ...shadowFor(palette),
    },
  });
