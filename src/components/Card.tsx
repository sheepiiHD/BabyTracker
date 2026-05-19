import type { PropsWithChildren } from "react";
import { StyleSheet, View } from "react-native";

import { colors, radii, shadow } from "../styles/theme";

type CardProps = PropsWithChildren<{
  tone?: "plain" | "warm" | "elevated";
}>;

export function Card({ children, tone = "plain" }: CardProps) {
  return <View style={[styles.card, tone === "warm" && styles.warm, tone === "elevated" && styles.elevated]}>{children}</View>;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.paper,
    borderColor: colors.line,
    borderRadius: radii.md,
    borderWidth: 1,
    gap: 12,
    padding: 16,
  },
  warm: {
    backgroundColor: colors.paperWarm,
  },
  elevated: {
    ...shadow,
  },
});
