import { useMemo, type PropsWithChildren } from "react";
import { ScrollView, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { type ThemePalette } from "../styles/theme";
import { useAppTheme } from "../styles/ThemeProvider";

type ScreenProps = PropsWithChildren<{
  scroll?: boolean;
}>;

export function Screen({ children, scroll = true }: ScreenProps) {
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);

  if (!scroll) {
    return (
      <SafeAreaView edges={["top", "right", "bottom", "left"]} style={styles.safe}>
        {children}
      </SafeAreaView>
    );
  }
  return (
    <SafeAreaView edges={["top", "right", "bottom", "left"]} style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (palette: ThemePalette) =>
  StyleSheet.create({
    safe: {
      backgroundColor: palette.background,
      flex: 1,
    },
    content: {
      gap: 16,
      padding: 16,
      paddingBottom: 112,
    },
  });
