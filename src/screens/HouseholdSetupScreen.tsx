import { useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";

import { ActionButton } from "../components/ActionButton";
import { Field } from "../components/Field";
import { Message } from "../components/Message";
import { radii, shadowFor, typography, type ThemePalette } from "../styles/theme";
import { useAppTheme } from "../styles/ThemeProvider";

type HouseholdSetupScreenProps = {
  inviteCode: string;
  isBusy: boolean;
  message: string | null;
  normalizedInviteCode: string;
  onCreateHousehold: (name: string) => void;
  onInviteCodeChange: (value: string) => void;
  onJoinInvite: () => void;
  onSignOut: () => void;
};

export function HouseholdSetupScreen({
  inviteCode,
  isBusy,
  message,
  normalizedInviteCode,
  onCreateHousehold,
  onInviteCodeChange,
  onJoinInvite,
  onSignOut,
}: HouseholdSetupScreenProps) {
  const [name, setName] = useState("Our household");
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);

  return (
    <>
      <View style={styles.hero}>
        <View accessibilityElementsHidden pointerEvents="none" style={styles.nestOrnament}>
          <View style={styles.nestRingLarge} />
          <View style={styles.nestRingMedium} />
          <View style={styles.nestRingSmall} />
          <MaterialCommunityIcons color={palette.signal} name="sprout-outline" size={25} style={styles.nestSprout} />
        </View>

        <View style={styles.brandLine}>
          <View style={styles.brandMark}>
            <MaterialCommunityIcons color={palette.buttonText} name="home-heart" size={20} />
          </View>
          <Text style={styles.brandName}>Tiny Days</Text>
        </View>
        <View style={styles.heroCopy}>
          <Text style={styles.kicker}>PRIVATE HOUSEHOLD</Text>
          <Text style={styles.title}>Build the circle of care.</Text>
          <Text style={styles.body}>Create a calm shared space for your family, or join the people already caring together.</Text>
        </View>
      </View>

      <View style={styles.formShell}>
        <View style={styles.sectionHeader}>
          <View style={styles.sectionIcon}>
            <MaterialCommunityIcons color={palette.signal} name="home-plus-outline" size={21} />
          </View>
          <View style={styles.sectionCopy}>
            <Text style={styles.sectionTitle}>Start a household</Text>
            <Text style={styles.sectionBody}>You can invite the rest of your care circle next.</Text>
          </View>
        </View>
        <Field label="Household name" value={name} onChangeText={setName} />
        <ActionButton label="Create household" loading={isBusy} onPress={() => onCreateHousehold(name)} />

        <View style={styles.dividerRow}>
          <View style={styles.divider} />
          <Text style={styles.dividerText}>OR JOIN</Text>
          <View style={styles.divider} />
        </View>

        <View style={styles.sectionHeader}>
          <View style={styles.sectionIcon}>
            <MaterialCommunityIcons color={palette.signal} name="account-multiple-plus-outline" size={21} />
          </View>
          <View style={styles.sectionCopy}>
            <Text style={styles.sectionTitle}>Enter an invite code</Text>
            <Text style={styles.sectionBody}>Use the six-character code shared by your household.</Text>
          </View>
        </View>
        <Field label="Invite code" value={inviteCode} onChangeText={onInviteCodeChange} placeholder="ABC123" />
        <ActionButton
          disabled={normalizedInviteCode.length !== 6}
          label="Join household"
          loading={isBusy}
          onPress={onJoinInvite}
          tone="light"
        />
      </View>

      <Message text={message} />

      <View style={styles.privacyNote}>
        <MaterialCommunityIcons color={palette.signal} name="shield-lock-outline" size={18} />
        <Text style={styles.privacyText}>Household activity stays inside your private care space.</Text>
      </View>

      <View style={styles.signOutAction}>
        <ActionButton label="Sign out" onPress={onSignOut} tone="light" />
      </View>
    </>
  );
}

const createStyles = (palette: ThemePalette) =>
  StyleSheet.create({
    hero: {
      backgroundColor: palette.paperWarm,
      borderRadius: radii.xl,
      gap: 26,
      minHeight: 292,
      overflow: "hidden",
      padding: 22,
    },
    nestOrnament: {
      height: 176,
      opacity: palette.isDark ? 0.35 : 0.58,
      position: "absolute",
      right: -37,
      top: 38,
      width: 176,
    },
    nestRingLarge: {
      borderColor: palette.lineStrong,
      borderRadius: 88,
      borderWidth: 1,
      height: 176,
      position: "absolute",
      width: 176,
    },
    nestRingMedium: {
      borderColor: palette.lineStrong,
      borderRadius: 66,
      borderWidth: 1,
      height: 132,
      left: 22,
      position: "absolute",
      top: 22,
      width: 132,
    },
    nestRingSmall: {
      borderColor: palette.lineStrong,
      borderRadius: 44,
      borderWidth: 1,
      height: 88,
      left: 44,
      position: "absolute",
      top: 44,
      width: 88,
    },
    nestSprout: {
      left: 76,
      position: "absolute",
      top: 75,
    },
    brandLine: {
      alignItems: "center",
      flexDirection: "row",
      gap: 9,
    },
    brandMark: {
      alignItems: "center",
      backgroundColor: palette.button,
      borderRadius: radii.sm,
      height: 38,
      justifyContent: "center",
      width: 38,
    },
    brandName: {
      color: palette.ink,
      fontFamily: typography.display,
      fontSize: 19,
      fontWeight: "600",
    },
    heroCopy: {
      gap: 9,
      maxWidth: "76%",
    },
    kicker: {
      color: palette.signal,
      fontFamily: typography.bodyMedium,
      fontSize: 11,
      fontWeight: "700",
      letterSpacing: 1.3,
    },
    title: {
      color: palette.ink,
      fontFamily: typography.display,
      fontSize: 38,
      fontWeight: "500",
      letterSpacing: -0.5,
      lineHeight: 43,
    },
    body: {
      color: palette.muted,
      fontFamily: typography.body,
      fontSize: 15,
      lineHeight: 22,
    },
    formShell: {
      backgroundColor: palette.surface,
      borderRadius: radii.xl,
      gap: 16,
      padding: 18,
      ...shadowFor(palette),
    },
    sectionHeader: {
      alignItems: "center",
      flexDirection: "row",
      gap: 11,
    },
    sectionIcon: {
      alignItems: "center",
      backgroundColor: palette.signalSoft,
      borderRadius: radii.full,
      height: 42,
      justifyContent: "center",
      width: 42,
    },
    sectionCopy: {
      flex: 1,
      gap: 2,
    },
    sectionTitle: {
      color: palette.ink,
      fontFamily: typography.display,
      fontSize: 20,
      fontWeight: "600",
      lineHeight: 25,
    },
    sectionBody: {
      color: palette.softText,
      fontFamily: typography.body,
      fontSize: 12,
      lineHeight: 17,
    },
    dividerRow: {
      alignItems: "center",
      flexDirection: "row",
      gap: 10,
      paddingVertical: 2,
    },
    divider: {
      backgroundColor: palette.line,
      flex: 1,
      height: 1,
    },
    dividerText: {
      color: palette.softText,
      fontFamily: typography.bodyMedium,
      fontSize: 10,
      fontWeight: "700",
      letterSpacing: 1,
    },
    privacyNote: {
      alignItems: "flex-start",
      flexDirection: "row",
      gap: 8,
      paddingHorizontal: 5,
    },
    privacyText: {
      color: palette.muted,
      flex: 1,
      fontFamily: typography.body,
      fontSize: 12,
      lineHeight: 18,
    },
    signOutAction: {
      marginTop: 2,
    },
  });
