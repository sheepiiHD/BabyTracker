import { useState } from "react";
import { StyleSheet, Text } from "react-native";

import { ActionButton } from "../components/ActionButton";
import { Card } from "../components/Card";
import { Field } from "../components/Field";
import { Message } from "../components/Message";
import { colors } from "../styles/theme";

type BabySetupScreenProps = {
  isBusy: boolean;
  message: string | null;
  onAddBaby: (input: { name: string; dueDate?: string; birthDate?: string }) => void;
  onSignOut: () => void;
};

export function BabySetupScreen({ isBusy, message, onAddBaby, onSignOut }: BabySetupScreenProps) {
  const [name, setName] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [dueDate, setDueDate] = useState("");

  return (
    <>
      <Card>
        <Text style={styles.kicker}>First profile</Text>
        <Text style={styles.title}>Who are we caring for?</Text>
        <Text style={styles.body}>Use a birth date if baby is here, or a due date to enable pregnancy and hospital mode.</Text>
        <Field label="Baby name" value={name} onChangeText={setName} placeholder="Mina" />
        <Field label="Birth date" value={birthDate} onChangeText={setBirthDate} placeholder="YYYY-MM-DD" />
        <Field label="Due date" value={dueDate} onChangeText={setDueDate} placeholder="YYYY-MM-DD" />
        <ActionButton
          disabled={!name.trim()}
          label="Add baby"
          loading={isBusy}
          onPress={() => onAddBaby({ name, birthDate, dueDate })}
        />
      </Card>
      <Message text={message} />
      <ActionButton label="Sign out" onPress={onSignOut} tone="light" />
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
  body: {
    color: colors.muted,
    fontSize: 15,
    lineHeight: 22,
  },
});
