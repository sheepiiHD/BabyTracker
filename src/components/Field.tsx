import { useMemo } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";

import { radii, typography, type ThemePalette } from "../styles/theme";
import { useAppTheme } from "../styles/ThemeProvider";

type FieldProps = {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  keyboardType?: "default" | "numeric";
};

export function Field({ label, value, onChangeText, placeholder, keyboardType = "default" }: FieldProps) {
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);

  return (
    <View style={styles.wrapper}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        autoCapitalize="sentences"
        keyboardType={keyboardType}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={palette.softText}
        selectionColor={palette.signal}
        style={styles.input}
        value={value}
      />
    </View>
  );
}

const createStyles = (palette: ThemePalette) =>
  StyleSheet.create({
    wrapper: {
      gap: 7,
    },
    label: {
      color: palette.muted,
      fontFamily: typography.bodyMedium,
      fontSize: 12,
      fontWeight: "700",
      letterSpacing: 0.7,
      textTransform: "uppercase",
    },
    input: {
      backgroundColor: palette.surface,
      borderColor: palette.lineStrong,
      borderRadius: radii.md,
      borderWidth: 1,
      color: palette.ink,
      fontFamily: typography.body,
      fontSize: 16,
      minHeight: 50,
      paddingHorizontal: 14,
    },
  });
