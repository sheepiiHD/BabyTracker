import { StyleSheet, Text, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";

import { ActionButton } from "../components/ActionButton";
import { Card } from "../components/Card";
import { Message } from "../components/Message";
import { colors, radii, shadow } from "../styles/theme";

type SignInScreenProps = {
  isBusy: boolean;
  message: string | null;
  onGoogleSignIn: () => void;
  setupReady: boolean;
};

export function SignInScreen({ isBusy, message, onGoogleSignIn, setupReady }: SignInScreenProps) {
  return (
    <>
      <View style={styles.hero}>
        <View style={styles.orbitLarge} />
        <View style={styles.orbitSmall} />
        <View style={styles.mark}>
          <MaterialCommunityIcons name="moon-waning-crescent" size={34} color={colors.gold} />
        </View>
        <Text style={styles.kicker}>Baby Console</Text>
        <Text style={styles.title}>Care, remembered beautifully.</Text>
        <Text style={styles.subtitle}>
          A private household command center for feeds, diapers, sleep, notes, contractions, and the quiet patterns of a new life.
        </Text>
      </View>

      <View style={styles.promiseGrid}>
        <Promise icon="baby-bottle-outline" label="Feeding" />
        <Promise icon="moon-waning-crescent" label="Sleep" />
        <Promise icon="water-outline" label="Cleaning" />
        <Promise icon="notebook-outline" label="Notes" />
      </View>

      {!setupReady ? (
        <Card tone="warm">
          <Text style={styles.warning}>Firebase and Google sign-in are not configured yet.</Text>
          <Text style={styles.body}>Fill in `src/config/firebaseConfig.ts`, then rebuild the Android app.</Text>
        </Card>
      ) : null}

      <ActionButton disabled={!setupReady} label="Continue with Google" loading={isBusy} onPress={onGoogleSignIn} />
      <Message text={message} />
    </>
  );
}

function Promise({ icon, label }: { icon: keyof typeof MaterialCommunityIcons.glyphMap; label: string }) {
  return (
    <View style={styles.promise}>
      <MaterialCommunityIcons name={icon} size={22} color={colors.ink} />
      <Text style={styles.promiseLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    backgroundColor: colors.ink,
    borderRadius: 30,
    gap: 12,
    minHeight: 360,
    overflow: "hidden",
    padding: 24,
    ...shadow,
  },
  orbitLarge: {
    backgroundColor: "rgba(201,161,94,0.16)",
    borderRadius: 140,
    height: 260,
    position: "absolute",
    right: -95,
    top: -70,
    width: 260,
  },
  orbitSmall: {
    backgroundColor: "rgba(255,253,248,0.07)",
    borderRadius: 90,
    bottom: -42,
    height: 170,
    left: -50,
    position: "absolute",
    width: 170,
  },
  mark: {
    alignItems: "center",
    backgroundColor: "rgba(255,253,248,0.1)",
    borderColor: "rgba(255,253,248,0.18)",
    borderRadius: 24,
    borderWidth: 1,
    height: 64,
    justifyContent: "center",
    marginBottom: 16,
    width: 64,
  },
  kicker: {
    color: colors.gold,
    fontSize: 13,
    fontWeight: "900",
    letterSpacing: 1.2,
    textTransform: "uppercase",
  },
  title: {
    color: colors.paper,
    fontSize: 46,
    fontWeight: "900",
    lineHeight: 50,
    maxWidth: 320,
  },
  subtitle: {
    color: "#E2D7CA",
    fontSize: 17,
    fontWeight: "600",
    lineHeight: 25,
    maxWidth: 330,
  },
  promiseGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  promise: {
    alignItems: "center",
    backgroundColor: colors.paper,
    borderColor: colors.line,
    borderRadius: radii.lg,
    borderWidth: 1,
    flexBasis: "47%",
    flexDirection: "row",
    flexGrow: 1,
    gap: 10,
    padding: 14,
  },
  promiseLabel: {
    color: colors.ink,
    fontSize: 15,
    fontWeight: "900",
  },
  warning: {
    color: colors.warning,
    fontSize: 16,
    fontWeight: "900",
  },
  body: {
    color: colors.muted,
    fontSize: 15,
    fontWeight: "600",
    lineHeight: 22,
  },
});
