import {
  Bytes,
  collection,
  doc,
  getDoc,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  type DocumentSnapshot,
  type Firestore,
  type Timestamp,
  type Unsubscribe,
} from "firebase/firestore";

import {
  MONITOR_CLIP_CONTENT_TYPE,
  MONITOR_CLIP_MAX_BYTE_LENGTH,
  MONITOR_CLIP_MAX_DURATION_MS,
  type DownloadedMonitorClip,
  type MonitorClip,
  type MonitorClipSlot,
  type MonitorSoundState,
  type MonitorStationState,
  type MonitorStationStatusInput,
  type MonitorStatus,
  type MonitorStatusWriteResult,
  type PublishedMonitorSound,
  type PublishMonitorSoundInput,
} from "./types";

const MONITOR_STATUS_COLLECTION = "monitorStatus";
const MONITOR_CLIPS_COLLECTION = "monitorClips";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const isTimestamp = (value: unknown): value is Timestamp =>
  isRecord(value) && typeof value.toMillis === "function";

const isInteger = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value);

const isNullableString = (value: unknown): value is string | null =>
  value === null || typeof value === "string";

const isNullableInteger = (value: unknown): value is number | null =>
  value === null || isInteger(value);

const isClipSlot = (value: unknown): value is MonitorClipSlot => value === "a" || value === "b";

const isStationState = (value: unknown): value is MonitorStationState =>
  value === "monitoring" || value === "offline" || value === "error";

const isSoundState = (value: unknown): value is MonitorSoundState =>
  value === "quiet" || value === "capturing";

const requireNonEmptyId = (value: string, label: string): string => {
  const normalized = value.trim();
  if (!normalized) throw new Error(`${label} is required.`);
  if (normalized.length > 128) throw new Error(`${label} must be at most 128 characters.`);
  return normalized;
};

const requirePositiveInteger = (value: number, label: string, maximum?: number): number => {
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new Error(`${label} must be a positive integer.`);
  }
  if (maximum !== undefined && value > maximum) {
    throw new Error(`${label} must not exceed ${maximum}.`);
  }
  return value;
};

const monitorStatusRef = (db: Firestore, householdId: string, babyId: string) =>
  doc(db, "households", householdId, MONITOR_STATUS_COLLECTION, babyId);

const monitorClipDocumentId = (babyId: string, slot: MonitorClipSlot): string => `${babyId}_${slot}`;

const monitorClipRef = (
  db: Firestore,
  householdId: string,
  babyId: string,
  slot: MonitorClipSlot,
) => doc(db, "households", householdId, MONITOR_CLIPS_COLLECTION, monitorClipDocumentId(babyId, slot));

const nextClipSlot = (currentSlot: MonitorClipSlot | null): MonitorClipSlot =>
  currentSlot === "a" ? "b" : "a";

const parseMonitorStatus = (snapshot: DocumentSnapshot): MonitorStatus | null => {
  if (!snapshot.exists()) return null;
  const raw = snapshot.data({ serverTimestamps: "estimate" });

  const valid =
    isRecord(raw) &&
    typeof raw.babyId === "string" &&
    typeof raw.stationUid === "string" &&
    typeof raw.stationDeviceId === "string" &&
    typeof raw.stationSessionId === "string" &&
    isStationState(raw.stationState) &&
    isSoundState(raw.soundState) &&
    isNullableInteger(raw.lastSoundAtMs) &&
    isNullableString(raw.latestSoundEventId) &&
    (raw.latestClipSlot === null || isClipSlot(raw.latestClipSlot)) &&
    isNullableString(raw.latestClipDocumentId) &&
    isNullableInteger(raw.latestClipDurationMs) &&
    isNullableInteger(raw.latestClipByteLength) &&
    isInteger(raw.revision) &&
    raw.revision >= 1 &&
    isInteger(raw.changedAtMs) &&
    isTimestamp(raw.updatedAt);

  if (!valid) throw new Error(`Monitor status ${snapshot.ref.path} has invalid data.`);
  const status = raw as MonitorStatus;

  const hasNoClip =
    status.lastSoundAtMs === null &&
    status.latestSoundEventId === null &&
    status.latestClipSlot === null &&
    status.latestClipDocumentId === null &&
    status.latestClipDurationMs === null &&
    status.latestClipByteLength === null;
  const hasCompleteClip =
    typeof status.latestSoundEventId === "string" &&
    isClipSlot(status.latestClipSlot) &&
    status.latestClipDocumentId === monitorClipDocumentId(status.babyId, status.latestClipSlot) &&
    isInteger(status.latestClipDurationMs) &&
    status.latestClipDurationMs > 0 &&
    status.latestClipDurationMs <= MONITOR_CLIP_MAX_DURATION_MS &&
    isInteger(status.latestClipByteLength) &&
    status.latestClipByteLength > 0 &&
    status.latestClipByteLength <= MONITOR_CLIP_MAX_BYTE_LENGTH;

  if (!hasNoClip && !hasCompleteClip) {
    throw new Error(`Monitor status ${snapshot.ref.path} has an incomplete clip reference.`);
  }

  return status;
};

const parseMonitorClip = (snapshot: DocumentSnapshot): MonitorClip => {
  if (!snapshot.exists()) throw new Error("The monitor clip is no longer available.");
  const raw = snapshot.data({ serverTimestamps: "estimate" });
  const audioBytes = isRecord(raw) ? raw.audioBytes : null;

  const valid =
    isRecord(raw) &&
    typeof raw.babyId === "string" &&
    typeof raw.stationUid === "string" &&
    typeof raw.stationDeviceId === "string" &&
    typeof raw.stationSessionId === "string" &&
    typeof raw.soundEventId === "string" &&
    isClipSlot(raw.slot) &&
    audioBytes instanceof Bytes &&
    raw.contentType === MONITOR_CLIP_CONTENT_TYPE &&
    isInteger(raw.durationMs) &&
    raw.durationMs > 0 &&
    raw.durationMs <= MONITOR_CLIP_MAX_DURATION_MS &&
    isInteger(raw.byteLength) &&
    raw.byteLength > 0 &&
    raw.byteLength <= MONITOR_CLIP_MAX_BYTE_LENGTH &&
    isInteger(raw.createdAtMs) &&
    isTimestamp(raw.createdAt);

  if (!valid) throw new Error(`Monitor clip ${snapshot.ref.path} has invalid data.`);
  const clip = raw as MonitorClip;
  if (snapshot.id !== monitorClipDocumentId(clip.babyId, clip.slot)) {
    throw new Error(`Monitor clip ${snapshot.ref.path} has an invalid document ID.`);
  }

  return clip;
};

const parseOptionalMonitorClip = (snapshot: DocumentSnapshot): MonitorClip | null =>
  snapshot.exists() ? parseMonitorClip(snapshot) : null;

export const createMonitorSoundEventId = (db: Firestore, householdId: string): string =>
  doc(collection(db, "households", householdId, MONITOR_CLIPS_COLLECTION)).id;

export const getMonitorStatus = async (
  db: Firestore,
  householdId: string,
  babyId: string,
): Promise<MonitorStatus | null> =>
  parseMonitorStatus(await getDoc(monitorStatusRef(db, householdId, requireNonEmptyId(babyId, "Baby ID"))));

export const subscribeToMonitorStatus = (
  db: Firestore,
  householdId: string,
  babyId: string,
  onChange: (status: MonitorStatus | null) => void,
  onError?: (error: Error) => void,
): Unsubscribe => {
  const ref = monitorStatusRef(db, householdId, requireNonEmptyId(babyId, "Baby ID"));
  return onSnapshot(
    ref,
    (snapshot) => {
      try {
        onChange(parseMonitorStatus(snapshot));
      } catch (error) {
        if (onError) onError(error instanceof Error ? error : new Error(String(error)));
        else throw error;
      }
    },
    (error) => onError?.(error),
  );
};

export const setMonitorStationStatus = async (
  db: Firestore,
  householdId: string,
  input: MonitorStationStatusInput,
): Promise<MonitorStatusWriteResult> => {
  const babyId = requireNonEmptyId(input.babyId, "Baby ID");
  const stationUid = requireNonEmptyId(input.stationUid, "Station user ID");
  const stationDeviceId = requireNonEmptyId(input.stationDeviceId, "Station device ID");
  const stationSessionId = requireNonEmptyId(input.stationSessionId, "Station session ID");
  if (input.stationState !== "monitoring" && input.soundState !== "quiet") {
    throw new Error("An offline or errored station cannot be capturing sound.");
  }
  const statusRef = monitorStatusRef(db, householdId, babyId);

  return runTransaction(db, async (transaction) => {
    const changedAtMs = requirePositiveInteger(input.changedAtMs ?? Date.now(), "Change time");
    const current = parseMonitorStatus(await transaction.get(statusRef));
    if (current && current.stationSessionId !== stationSessionId) {
      const currentIsFresh =
        current.stationState === "monitoring" && Date.now() - current.updatedAt.toMillis() < 120_000;
      if (input.stationState !== "monitoring" || !input.allowSessionTakeover) {
        return { applied: false, revision: current.revision, changedAtMs: current.changedAtMs };
      }
      if (
        currentIsFresh &&
        (current.stationUid !== stationUid || current.stationDeviceId !== stationDeviceId)
      ) {
        throw new Error("Another Baby Station session is still active.");
      }
    }
    const revision = (current?.revision ?? 0) + 1;

    transaction.set(statusRef, {
      babyId,
      stationUid,
      stationDeviceId,
      stationSessionId,
      stationState: input.stationState,
      soundState: input.soundState,
      lastSoundAtMs: current?.lastSoundAtMs ?? null,
      latestSoundEventId: current?.latestSoundEventId ?? null,
      latestClipSlot: current?.latestClipSlot ?? null,
      latestClipDocumentId: current?.latestClipDocumentId ?? null,
      latestClipDurationMs: current?.latestClipDurationMs ?? null,
      latestClipByteLength: current?.latestClipByteLength ?? null,
      revision,
      changedAtMs,
      updatedAt: serverTimestamp(),
    });

    return { applied: true, revision, changedAtMs };
  });
};

export const publishMonitorSound = async (
  db: Firestore,
  householdId: string,
  input: PublishMonitorSoundInput,
): Promise<PublishedMonitorSound> => {
  const babyId = requireNonEmptyId(input.babyId, "Baby ID");
  const stationUid = requireNonEmptyId(input.stationUid, "Station user ID");
  const stationDeviceId = requireNonEmptyId(input.stationDeviceId, "Station device ID");
  const stationSessionId = requireNonEmptyId(input.stationSessionId, "Station session ID");
  const soundEventId = requireNonEmptyId(
    input.soundEventId ?? createMonitorSoundEventId(db, householdId),
    "Sound event ID",
  );
  const detectedAtMs = requirePositiveInteger(input.detectedAtMs ?? Date.now(), "Detection time");
  const durationMs = requirePositiveInteger(
    input.durationMs,
    "Clip duration",
    MONITOR_CLIP_MAX_DURATION_MS,
  );
  const audioBytes = Uint8Array.from(input.audioBytes);
  const byteLength = requirePositiveInteger(
    audioBytes.byteLength,
    "Clip byte length",
    MONITOR_CLIP_MAX_BYTE_LENGTH,
  );
  const statusRef = monitorStatusRef(db, householdId, babyId);

  return runTransaction(db, async (transaction) => {
    const current = parseMonitorStatus(await transaction.get(statusRef));

    if (current && current.stationSessionId !== stationSessionId) {
      throw new Error("This Baby Station session is no longer active.");
    }

    if (current?.latestSoundEventId === soundEventId) {
      if (
        current.latestClipSlot === null ||
        current.latestClipDocumentId === null ||
        current.latestClipDurationMs === null ||
        current.latestClipByteLength === null ||
        current.lastSoundAtMs === null
      ) {
        throw new Error("The existing sound event has an incomplete clip reference.");
      }
      return {
        outcome: "duplicate",
        soundEventId,
        clipDocumentId: current.latestClipDocumentId,
        slot: current.latestClipSlot,
        byteLength: current.latestClipByteLength,
        durationMs: current.latestClipDurationMs,
        detectedAtMs: current.lastSoundAtMs,
        revision: current.revision,
      };
    }

    const slotA = parseOptionalMonitorClip(
      await transaction.get(monitorClipRef(db, householdId, babyId, "a")),
    );
    const slotB = parseOptionalMonitorClip(
      await transaction.get(monitorClipRef(db, householdId, babyId, "b")),
    );
    const duplicate = [slotA, slotB].find((clip) => clip?.soundEventId === soundEventId);
    if (duplicate) {
      return {
        outcome: "duplicate",
        soundEventId,
        clipDocumentId: monitorClipDocumentId(babyId, duplicate.slot),
        slot: duplicate.slot,
        byteLength: duplicate.byteLength,
        durationMs: duplicate.durationMs,
        detectedAtMs,
        revision: current?.revision ?? 0,
      };
    }

    if (
      current?.lastSoundAtMs !== null &&
      current?.lastSoundAtMs !== undefined &&
      detectedAtMs <= current.lastSoundAtMs
    ) {
      if (
        current.latestSoundEventId === null ||
        current.latestClipSlot === null ||
        current.latestClipDocumentId === null ||
        current.latestClipDurationMs === null ||
        current.latestClipByteLength === null
      ) {
        throw new Error("The newer monitor event has an incomplete clip reference.");
      }
      return {
        outcome: "superseded",
        soundEventId: current.latestSoundEventId,
        clipDocumentId: current.latestClipDocumentId,
        slot: current.latestClipSlot,
        byteLength: current.latestClipByteLength,
        durationMs: current.latestClipDurationMs,
        detectedAtMs: current.lastSoundAtMs,
        revision: current.revision,
      };
    }

    const slot = nextClipSlot(current?.latestClipSlot ?? null);
    const clipDocumentId = monitorClipDocumentId(babyId, slot);
    const clipRef = monitorClipRef(db, householdId, babyId, slot);
    const revision = (current?.revision ?? 0) + 1;
    const createdAtMs = Date.now();

    // Both documents commit together, so a listener cannot observe a status
    // reference until the complete byte document is readable.
    transaction.set(clipRef, {
      babyId,
      stationUid,
      stationDeviceId,
      stationSessionId,
      soundEventId,
      slot,
      audioBytes: Bytes.fromUint8Array(audioBytes),
      contentType: MONITOR_CLIP_CONTENT_TYPE,
      durationMs,
      byteLength,
      createdAtMs,
      createdAt: serverTimestamp(),
    });
    transaction.set(statusRef, {
      babyId,
      stationUid,
      stationDeviceId,
      stationSessionId,
      stationState: "monitoring",
      soundState: "quiet",
      lastSoundAtMs: detectedAtMs,
      latestSoundEventId: soundEventId,
      latestClipSlot: slot,
      latestClipDocumentId: clipDocumentId,
      latestClipDurationMs: durationMs,
      latestClipByteLength: byteLength,
      revision,
      changedAtMs: detectedAtMs,
      updatedAt: serverTimestamp(),
    });

    return {
      outcome: "published",
      soundEventId,
      clipDocumentId,
      slot,
      byteLength,
      durationMs,
      detectedAtMs,
      revision,
    };
  });
};

export const fetchMonitorClip = async (
  db: Firestore,
  householdId: string,
  babyId: string,
  clipDocumentId: string,
  expectedSoundEventId: string,
): Promise<DownloadedMonitorClip> => {
  const normalizedBabyId = requireNonEmptyId(babyId, "Baby ID");
  const normalizedEventId = requireNonEmptyId(expectedSoundEventId, "Sound event ID");
  const slot: MonitorClipSlot | null =
    clipDocumentId === monitorClipDocumentId(normalizedBabyId, "a")
      ? "a"
      : clipDocumentId === monitorClipDocumentId(normalizedBabyId, "b")
        ? "b"
        : null;
  if (!slot) throw new Error("The monitor clip reference is invalid.");

  const snapshot = await getDoc(monitorClipRef(db, householdId, normalizedBabyId, slot));
  const clip = parseMonitorClip(snapshot);
  if (clip.babyId !== normalizedBabyId || clip.soundEventId !== normalizedEventId || clip.slot !== slot) {
    throw new Error("That monitor clip has already been replaced by a newer sound event.");
  }

  const bytes = clip.audioBytes.toUint8Array();
  if (bytes.byteLength !== clip.byteLength || bytes.byteLength > MONITOR_CLIP_MAX_BYTE_LENGTH) {
    throw new Error("The downloaded monitor clip failed its size check.");
  }

  return { ...clip, audioBytes: bytes, documentId: snapshot.id };
};

export const fetchLatestMonitorClip = async (
  db: Firestore,
  householdId: string,
  status: MonitorStatus,
): Promise<DownloadedMonitorClip> => {
  if (!status.latestClipDocumentId || !status.latestSoundEventId) {
    throw new Error("No sound clip is available yet.");
  }
  return fetchMonitorClip(
    db,
    householdId,
    status.babyId,
    status.latestClipDocumentId,
    status.latestSoundEventId,
  );
};
