import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { ActionButton } from "../components/ActionButton";
import { Card } from "../components/Card";
import { Field } from "../components/Field";
import { Message } from "../components/Message";
import { colors } from "../styles/theme";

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
  return (
    <>
      <Card>
        <Text style={styles.kicker}>Private household</Text>
        <Text style={styles.title}>Build the circle of care.</Text>
        <Text style={styles.body}>Create a private care space or join one with an invite code.</Text>
        <Field label="Household name" value={name} onChangeText={setName} />
        <ActionButton label="Create household" loading={isBusy} onPress={() => onCreateHousehold(name)} />
      </Card>

      <Card>
        <Text style={styles.sectionTitle}>Join with code</Text>
        <Field label="Invite code" value={inviteCode} onChangeText={onInviteCodeChange} placeholder="ABC123" />
        <ActionButton
          disabled={normalizedInviteCode.length !== 6}
          label="Join household"
          loading={isBusy}
          onPress={onJoinInvite}
          tone="light"
        />
      </Card>

      <Message text={message} />
      <View>
        <ActionButton label="Sign out" onPress={onSignOut} tone="light" />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  title: {
    color: colors.ink,
    fontSize: 34,
    fontWeight: "900",
    lineHeight: 39,
  },
  kicker: {
    color: colors.feed,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  sectionTitle: {
    color: colors.ink,
    fontSize: 20,
    fontWeight: "900",
  },
  body: {
    color: colors.muted,
    fontSize: 15,
    lineHeight: 22,
  },
});
