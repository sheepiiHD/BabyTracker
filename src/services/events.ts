import {
  collection,
  doc,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  type Firestore,
  type Unsubscribe,
} from "firebase/firestore";

import type { BabyEvent, BabyEventType, NewBabyEvent } from "../types/baby";

const normalizeEvent = (id: string, raw: Record<string, unknown>): BabyEvent => ({
  id,
  babyId: raw.babyId as string,
  type: raw.type as BabyEventType,
  startedAt: (raw.startedAt as number) ?? Date.now(),
  endedAt: (raw.endedAt as number | null | undefined) ?? null,
  createdAt: (raw.createdAt as number) ?? Date.now(),
  updatedAt: (raw.updatedAt as number) ?? Date.now(),
  createdBy: (raw.createdBy as string) ?? "",
  updatedBy: (raw.updatedBy as string | undefined) ?? undefined,
  note: (raw.note as string | undefined) ?? "",
  details: (raw.details as Record<string, unknown> | undefined) ?? {},
  source: (raw.source as BabyEvent["source"] | undefined) ?? "manual",
  isDeleted: raw.isDeleted === true,
  deletedAt: raw.deletedAt as number | undefined,
  schemaVersion: (raw.schemaVersion as number | undefined) ?? 1,
});

export const subscribeToBabyEvents = (
  db: Firestore,
  householdId: string,
  babyId: string,
  onChange: (events: BabyEvent[]) => void,
): Unsubscribe => {
  const eventsQuery = query(
    collection(db, "households", householdId, "events"),
    where("babyId", "==", babyId),
  );
  return onSnapshot(eventsQuery, (snapshot) => {
    onChange(
      snapshot.docs
        .map((eventDoc) => normalizeEvent(eventDoc.id, eventDoc.data()))
        .filter((event) => !event.isDeleted)
        .sort((a, b) => b.startedAt - a.startedAt),
    );
  });
};

export const createBabyEvent = async (
  db: Firestore,
  householdId: string,
  event: NewBabyEvent,
) => {
  const now = Date.now();
  const ref = doc(collection(db, "households", householdId, "events"));
  await setDoc(ref, {
    ...event,
    note: event.note ?? "",
    endedAt: event.endedAt ?? null,
    createdAt: now,
    updatedAt: now,
    isDeleted: false,
    schemaVersion: 1,
  });
  return ref.id;
};

export const updateBabyEvent = async (
  db: Firestore,
  householdId: string,
  eventId: string,
  updates: Partial<BabyEvent>,
) => {
  await updateDoc(doc(db, "households", householdId, "events", eventId), {
    ...updates,
    updatedAt: Date.now(),
  });
};

export const softDeleteBabyEvent = async (
  db: Firestore,
  householdId: string,
  eventId: string,
  userId: string,
) => {
  await updateDoc(doc(db, "households", householdId, "events", eventId), {
    isDeleted: true,
    deletedAt: Date.now(),
    updatedAt: Date.now(),
    updatedBy: userId,
  });
};

export const latestEventOfTypes = (events: BabyEvent[], types: BabyEventType[]): BabyEvent | null =>
  events.find((event) => types.includes(event.type)) ?? null;

export const activeSleepEvent = (events: BabyEvent[]): BabyEvent | null =>
  events.find((event) => event.type === "sleep" && !event.endedAt) ?? null;
