import {
  arrayUnion,
  collection,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Firestore,
  type Unsubscribe,
} from "firebase/firestore";

import type { Baby } from "../types/baby";

const normalizeBaby = (id: string, raw: Record<string, unknown>): Baby => ({
  id,
  name: (raw.name as string) ?? "Baby",
  dueDate: (raw.dueDate as string | undefined) ?? undefined,
  birthDate: (raw.birthDate as string | undefined) ?? undefined,
  birthTime: (raw.birthTime as string | undefined) ?? undefined,
  photoURL: (raw.photoURL as string | undefined) ?? undefined,
  timeZone: (raw.timeZone as string) ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
  archived: raw.archived === true,
  createdAt: (raw.createdAtMs as number | undefined) ?? Date.now(),
  updatedAt: (raw.updatedAtMs as number | undefined) ?? Date.now(),
});

export const subscribeToBabies = (
  db: Firestore,
  householdId: string,
  onChange: (babies: Baby[]) => void,
): Unsubscribe =>
  onSnapshot(collection(db, "households", householdId, "babies"), (snapshot) => {
    onChange(
      snapshot.docs
        .map((babyDoc) => normalizeBaby(babyDoc.id, babyDoc.data()))
        .filter((baby) => !baby.archived)
        .sort((a, b) => a.name.localeCompare(b.name)),
    );
  });

export const createBaby = async (
  db: Firestore,
  householdId: string,
  input: { name: string; dueDate?: string; birthDate?: string },
) => {
  const babyRef = doc(collection(db, "households", householdId, "babies"));
  const now = Date.now();
  await Promise.all([
    setDoc(babyRef, {
      name: input.name.trim() || "Baby",
      dueDate: input.dueDate?.trim() || "",
      birthDate: input.birthDate?.trim() || "",
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      archived: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      createdAtMs: now,
      updatedAtMs: now,
    }),
    updateDoc(doc(db, "households", householdId), {
      babyIds: arrayUnion(babyRef.id),
      activeBabyId: babyRef.id,
      updatedAt: serverTimestamp(),
    }),
  ]);
  return babyRef.id;
};
