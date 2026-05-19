import { StyleSheet, Text } from "react-native";

import { colors } from "../styles/theme";

export function Message({ text }: { text?: string | null }) {
  if (!text) return null;
  return <Text style={styles.message}>{text}</Text>;
}

const styles = StyleSheet.create({
  message: {
    color: colors.warning,
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 20,
  },
});
