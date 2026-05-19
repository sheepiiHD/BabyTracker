import {
  arrayUnion,
  collection,
  doc,
  getDoc,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Firestore,
  type Unsubscribe,
} from "firebase/firestore";
import type { User } from "firebase/auth";

import type { Household, NotificationPrefs, UserProfile } from "../types/baby";

const INVITE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export const defaultNotificationPrefs = (): NotificationPrefs => ({
  feedReminders: true,
  diaperReminders: true,
  sleepPredictions: true,
  medicationReminders: true,
  householdActivity: true,
});

export const userDisplayName = (user: User): string =>
  user.displayName || user.email?.split("@")[0] || "Caregiver";

export const normalizeInviteCode = (value: string): string =>
  value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);

export const createInviteCode = (): string => {
  let code = "";
  for (let index = 0; index < 6; index += 1) {
    code += INVITE_ALPHABET[Math.floor(Math.random() * INVITE_ALPHABET.length)];
  }
  return code;
};

const normalizeProfile = (id: string, raw: Record<string, unknown>): UserProfile => ({
  id,
  displayName: (raw.displayName as string) ?? "Caregiver",
  email: (raw.email as string) ?? "",
  photoURL: (raw.photoURL as string | undefined) ?? undefined,
  householdIds: (raw.householdIds as string[] | undefined) ?? [],
  activeHouseholdId: (raw.activeHouseholdId as string | undefined) ?? undefined,
  activeBabyId: (raw.activeBabyId as string | undefined) ?? undefined,
  notificationPrefs: (raw.notificationPrefs as NotificationPrefs | undefined) ?? defaultNotificationPrefs(),
  createdAt: raw.createdAt,
  updatedAt: raw.updatedAt,
});

const normalizeHousehold = (id: string, raw: Record<string, unknown>): Household => ({
  id,
  name: (raw.name as string) ?? "Our household",
  inviteCode: (raw.inviteCode as string) ?? "",
  memberIds: (raw.memberIds as string[] | undefined) ?? [],
  memberNames: (raw.memberNames as Record<string, string> | undefined) ?? {},
  memberRoles: (raw.memberRoles as Household["memberRoles"] | undefined) ?? {},
  babyIds: (raw.babyIds as string[] | undefined) ?? [],
  activeBabyId: (raw.activeBabyId as string | undefined) ?? undefined,
  createdBy: (raw.createdBy as string) ?? "",
  settings: raw.settings as Household["settings"],
});

export const ensureUserProfile = async (db: Firestore, user: User) => {
  const ref = doc(db, "users", user.uid);
  const snapshot = await getDoc(ref);
  const existing = snapshot.exists() ? snapshot.data() : {};
  await setDoc(
    ref,
    {
      displayName: userDisplayName(user),
      email: user.email || "",
      photoURL: user.photoURL || "",
      householdIds: (existing.householdIds as string[] | undefined) ?? [],
      notificationPrefs: (existing.notificationPrefs as NotificationPrefs | undefined) ?? defaultNotificationPrefs(),
      createdAt: existing.createdAt ?? serverTimestamp(),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
};

export const subscribeToUserProfile = (
  db: Firestore,
  userId: string,
  onChange: (profile: UserProfile | null) => void,
): Unsubscribe =>
  onSnapshot(doc(db, "users", userId), (snapshot) => {
    onChange(snapshot.exists() ? normalizeProfile(snapshot.id, snapshot.data()) : null);
  });

export const subscribeToHousehold = (
  db: Firestore,
  householdId: string,
  onChange: (household: Household | null) => void,
): Unsubscribe =>
  onSnapshot(doc(db, "households", householdId), (snapshot) => {
    onChange(snapshot.exists() ? normalizeHousehold(snapshot.id, snapshot.data()) : null);
  });

export const createHousehold = async (db: Firestore, user: User, name: string) => {
  const householdRef = doc(collection(db, "households"));
  const userRef = doc(db, "users", user.uid);
  const inviteCode = createInviteCode();
  const inviteRef = doc(db, "inviteCodes", inviteCode);
  const displayName = userDisplayName(user);

  await runTransaction(db, async (transaction) => {
    const inviteSnapshot = await transaction.get(inviteRef);
    if (inviteSnapshot.exists()) throw new Error("Invite code collision. Try again.");

    transaction.set(householdRef, {
      name: name.trim() || "Our household",
      inviteCode,
      memberIds: [user.uid],
      memberNames: { [user.uid]: displayName },
      memberRoles: { [user.uid]: "owner" },
      babyIds: [],
      createdBy: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      settings: {
        careStage: "postbirth",
        units: { weight: "kg", volume: "ml", temperature: "c" },
        feeding: { defaultBottleAmount: 90, defaultBottleUnit: "ml" },
        contractionRule: { frequencyMinutes: 5, durationSeconds: 60, observationMinutes: 60 },
        hospitalChecklist: {},
      },
    });
    transaction.set(inviteRef, {
      householdId: householdRef.id,
      createdBy: user.uid,
      createdAt: serverTimestamp(),
    });
    transaction.set(
      userRef,
      {
        householdIds: arrayUnion(householdRef.id),
        activeHouseholdId: householdRef.id,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  });

  return householdRef.id;
};

export const joinHouseholdWithCode = async (db: Firestore, user: User, rawCode: string) => {
  const inviteCode = normalizeInviteCode(rawCode);
  if (inviteCode.length !== 6) throw new Error("Invite codes are 6 characters.");
  const inviteRef = doc(db, "inviteCodes", inviteCode);
  const userRef = doc(db, "users", user.uid);
  const displayName = userDisplayName(user);

  await runTransaction(db, async (transaction) => {
    const inviteSnapshot = await transaction.get(inviteRef);
    if (!inviteSnapshot.exists()) throw new Error("That invite code was not found.");
    const householdId = inviteSnapshot.data().householdId as string | undefined;
    if (!householdId) throw new Error("That invite code is missing a household.");
    const householdRef = doc(db, "households", householdId);
    const householdSnapshot = await transaction.get(householdRef);
    if (!householdSnapshot.exists()) throw new Error("That household no longer exists.");

    transaction.update(householdRef, {
      memberIds: arrayUnion(user.uid),
      [`memberNames.${user.uid}`]: displayName,
      [`memberRoles.${user.uid}`]: "caregiver",
      updatedAt: serverTimestamp(),
    });
    transaction.set(
      userRef,
      {
        householdIds: arrayUnion(householdId),
        activeHouseholdId: householdId,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  });
};

export const updateActiveBaby = async (
  db: Firestore,
  userId: string,
  householdId: string,
  babyId: string,
) => {
  await Promise.all([
    updateDoc(doc(db, "users", userId), { activeBabyId: babyId, updatedAt: serverTimestamp() }),
    updateDoc(doc(db, "households", householdId), { activeBabyId: babyId, updatedAt: serverTimestamp() }),
  ]);
};

export const updateFeedingDefaults = async (
  db: Firestore,
  householdId: string,
  input: { defaultBottleAmount: number; defaultBottleUnit: "ml" | "oz" },
) => {
  await updateDoc(doc(db, "households", householdId), {
    "settings.feeding.defaultBottleAmount": Math.max(0, Math.round(input.defaultBottleAmount)),
    "settings.feeding.defaultBottleUnit": input.defaultBottleUnit,
    updatedAt: serverTimestamp(),
  });
};

export const updateCareStage = async (
  db: Firestore,
  householdId: string,
  careStage: NonNullable<Household["settings"]>["careStage"],
) => {
  await updateDoc(doc(db, "households", householdId), {
    "settings.careStage": careStage,
    updatedAt: serverTimestamp(),
  });
};

export const updateHospitalChecklistItem = async (
  db: Firestore,
  householdId: string,
  itemId: string,
  isComplete: boolean,
) => {
  await updateDoc(doc(db, "households", householdId), {
    [`settings.hospitalChecklist.${itemId}`]: isComplete,
    updatedAt: serverTimestamp(),
  });
};
