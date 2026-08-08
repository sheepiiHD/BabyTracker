import { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";

import { ActionButton } from "../components/ActionButton";
import { Card } from "../components/Card";
import { Message } from "../components/Message";
import { radii, shadowFor, typography, type ThemePalette } from "../styles/theme";
import { useAppTheme } from "../styles/ThemeProvider";

type SignInScreenProps = {
  isBusy: boolean;
  message: string | null;
  onGoogleSignIn: () => void;
  setupReady: boolean;
};

export function SignInScreen({ isBusy, message, onGoogleSignIn, setupReady }: SignInScreenProps) {
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);

  return (
    <>
      <View style={styles.hero}>
        <View accessibilityElementsHidden pointerEvents="none" style={styles.nestOrnament}>
          <View style={styles.nestRingLarge} />
          <View style={styles.nestRingMedium} />
          <View style={styles.nestRingSmall} />
          <MaterialCommunityIcons color={palette.signal} name="sprout-outline" size={31} style={styles.nestSprout} />
        </View>

        <View style={styles.brandRow}>
          <View style={styles.mark}>
            <MaterialCommunityIcons name="sprout-outline" size={23} color={palette.buttonText} />
          </View>
          <View>
            <Text style={styles.brand}>Tiny Days</Text>
            <Text style={styles.brandNote}>A private family journal</Text>
          </View>
        </View>

        <View style={styles.heroCopy}>
          <Text style={styles.kicker}>CARE, GENTLY HELD</Text>
          <Text style={styles.title}>Care, remembered beautifully.</Text>
          <Text style={styles.subtitle}>
            A calm, private home for feeds, diapers, sleep, notes, and the small patterns that shape a new life.
          </Text>
        </View>

        <View style={styles.privacyNote}>
          <MaterialCommunityIcons color={palette.signal} name="lock-outline" size={17} />
          <Text style={styles.privacyText}>Shared only with your household.</Text>
        </View>
      </View>

      <View style={styles.promisePanel}>
        <Text style={styles.promiseKicker}>EVERYTHING AT A GLANCE</Text>
        <View style={styles.promiseGrid}>
          <Promise detail="Bottles & nursing" icon="baby-bottle-outline" label="Feeding" palette={palette} styles={styles} />
          <Promise detail="Rhythms & windows" icon="moon-waning-crescent" label="Sleep" palette={palette} styles={styles} />
          <Promise detail="Diapers & care" icon="water-outline" label="Diapers" palette={palette} styles={styles} />
          <Promise detail="Moments & handoffs" icon="notebook-outline" label="Notes" palette={palette} styles={styles} />
        </View>
      </View>

      {!setupReady ? (
        <Card tone="warm">
          <Text style={styles.warning}>Firebase and Google sign-in are not configured yet.</Text>
          <Text style={styles.body}>Fill in `src/config/firebaseConfig.ts`, then rebuild the Android app.</Text>
        </Card>
      ) : null}

      <View style={styles.cta}>
        <ActionButton disabled={!setupReady} label="Continue with Google" loading={isBusy} onPress={onGoogleSignIn} />
        <Text style={styles.ctaNote}>One account keeps your household safely in sync.</Text>
      </View>
      <Message text={message} />
    </>
  );
}

type ScreenStyles = ReturnType<typeof createStyles>;

function Promise({
  detail,
  icon,
  label,
  palette,
  styles,
}: {
  detail: string;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  label: string;
  palette: ThemePalette;
  styles: ScreenStyles;
}) {
  return (
    <View style={styles.promise}>
      <View style={styles.promiseIcon}>
        <MaterialCommunityIcons name={icon} size={20} color={palette.signal} />
      </View>
      <View style={styles.promiseCopy}>
        <Text style={styles.promiseLabel}>{label}</Text>
        <Text style={styles.promiseDetail}>{detail}</Text>
      </View>
    </View>
  );
}

const createStyles = (palette: ThemePalette) =>
  StyleSheet.create({
    hero: {
      backgroundColor: palette.paperWarm,
      borderRadius: radii.xl,
      gap: 24,
      minHeight: 430,
      overflow: "hidden",
      padding: 24,
      ...shadowFor(palette, true),
    },
    nestOrnament: {
      bottom: -42,
      height: 230,
      opacity: palette.isDark ? 0.35 : 0.58,
      position: "absolute",
      right: -58,
      width: 230,
    },
    nestRingLarge: {
      borderColor: palette.lineStrong,
      borderRadius: 115,
      borderWidth: 1,
      height: 230,
      position: "absolute",
      width: 230,
    },
    nestRingMedium: {
      borderColor: palette.lineStrong,
      borderRadius: 88,
      borderWidth: 1,
      height: 176,
      left: 27,
      position: "absolute",
      top: 27,
      width: 176,
    },
    nestRingSmall: {
      borderColor: palette.lineStrong,
      borderRadius: 60,
      borderWidth: 1,
      height: 120,
      left: 55,
      position: "absolute",
      top: 55,
      width: 120,
    },
    nestSprout: {
      left: 100,
      position: "absolute",
      top: 99,
    },
    brandRow: {
      alignItems: "center",
      flexDirection: "row",
      gap: 12,
    },
    mark: {
      alignItems: "center",
      backgroundColor: palette.button,
      borderRadius: radii.md,
      height: 48,
      justifyContent: "center",
      width: 48,
    },
    brand: {
      color: palette.ink,
      fontFamily: typography.display,
      fontSize: 22,
      fontWeight: "600",
      letterSpacing: 0.1,
    },
    brandNote: {
      color: palette.muted,
      fontFamily: typography.body,
      fontSize: 11,
      letterSpacing: 0.4,
      marginTop: 1,
    },
    heroCopy: {
      gap: 10,
      maxWidth: 325,
    },
    kicker: {
      color: palette.signal,
      fontFamily: typography.bodyMedium,
      fontSize: 11,
      fontWeight: "700",
      letterSpacing: 1.4,
    },
    title: {
      color: palette.ink,
      fontFamily: typography.display,
      fontSize: 44,
      fontWeight: "500",
      letterSpacing: -0.8,
      lineHeight: 49,
      maxWidth: 325,
    },
    subtitle: {
      color: palette.muted,
      fontFamily: typography.body,
      fontSize: 16,
      fontWeight: "400",
      lineHeight: 24,
      maxWidth: 318,
    },
    privacyNote: {
      alignItems: "center",
      alignSelf: "flex-start",
      backgroundColor: palette.signalSoft,
      borderRadius: radii.full,
      flexDirection: "row",
      gap: 7,
      marginTop: "auto",
      paddingHorizontal: 12,
      paddingVertical: 8,
    },
    privacyText: {
      color: palette.ink,
      fontFamily: typography.bodyMedium,
      fontSize: 12,
      fontWeight: "600",
    },
    promisePanel: {
      backgroundColor: palette.surface,
      borderRadius: radii.lg,
      gap: 14,
      padding: 16,
    },
    promiseKicker: {
      color: palette.softText,
      fontFamily: typography.bodyMedium,
      fontSize: 10,
      fontWeight: "700",
      letterSpacing: 1.1,
    },
    promiseGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 12,
    },
    promise: {
      alignItems: "center",
      flexBasis: "47%",
      flexDirection: "row",
      flexGrow: 1,
      gap: 9,
      minHeight: 48,
    },
    promiseIcon: {
      alignItems: "center",
      backgroundColor: palette.signalSoft,
      borderRadius: radii.full,
      height: 38,
      justifyContent: "center",
      width: 38,
    },
    promiseCopy: {
      flex: 1,
      gap: 1,
    },
    promiseLabel: {
      color: palette.ink,
      fontFamily: typography.bodyMedium,
      fontSize: 14,
      fontWeight: "700",
    },
    promiseDetail: {
      color: palette.softText,
      fontFamily: typography.body,
      fontSize: 10,
      lineHeight: 14,
    },
    warning: {
      color: palette.warning,
      fontFamily: typography.bodyMedium,
      fontSize: 15,
      fontWeight: "700",
    },
    body: {
      color: palette.muted,
      fontFamily: typography.body,
      fontSize: 14,
      lineHeight: 21,
    },
    cta: {
      gap: 9,
    },
    ctaNote: {
      color: palette.softText,
      fontFamily: typography.body,
      fontSize: 11,
      lineHeight: 16,
      textAlign: "center",
    },
  });
