import { ActivityIndicator, Pressable, StyleSheet, Text } from "react-native";

import { colors, radii } from "../styles/theme";

type ActionButtonProps = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  tone?: "dark" | "light" | "feed" | "diaper" | "sleep" | "hospital";
};

const toneBackground = {
  dark: colors.button,
  light: colors.paper,
  feed: colors.feed,
  diaper: colors.diaper,
  sleep: colors.sleep,
  hospital: colors.hospital,
};

export function ActionButton({ label, onPress, disabled, loading, tone = "dark" }: ActionButtonProps) {
  const isLight = tone === "light";
  return (
    <Pressable
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: toneBackground[tone],
          borderColor: isLight ? colors.line : toneBackground[tone],
          opacity: disabled ? 0.45 : pressed ? 0.82 : 1,
        },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={isLight ? colors.ink : colors.buttonText} />
      ) : (
        <Text style={[styles.label, { color: isLight ? colors.ink : colors.buttonText }]}>{label}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: "center",
    borderRadius: radii.md,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: 48,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  label: {
    fontSize: 16,
    fontWeight: "800",
  },
});
