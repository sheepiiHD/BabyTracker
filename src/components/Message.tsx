import { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";

import { radii, typography, type ThemePalette } from "../styles/theme";
import { useAppTheme } from "../styles/ThemeProvider";

export function Message({ text }: { text?: string | null }) {
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  if (!text) return null;

  return (
    <View style={styles.shell}>
      <MaterialCommunityIcons color={palette.warning} name="information-outline" size={18} />
      <Text style={styles.message}>{text}</Text>
    </View>
  );
}

const createStyles = (palette: ThemePalette) =>
  StyleSheet.create({
    shell: {
      alignItems: "flex-start",
      backgroundColor: palette.noteSoft,
      borderColor: palette.line,
      borderRadius: radii.md,
      borderWidth: 1,
      flexDirection: "row",
      gap: 9,
      padding: 12,
    },
    message: {
      color: palette.ink,
      flex: 1,
      fontFamily: typography.body,
      fontSize: 14,
      lineHeight: 20,
    },
  });
