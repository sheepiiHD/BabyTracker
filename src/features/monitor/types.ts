import type { Bytes, Timestamp } from "firebase/firestore";

export const MONITOR_CLIP_CONTENT_TYPE = "audio/mp4" as const;
export const MONITOR_CLIP_MAX_BYTE_LENGTH = 256 * 1024;
export const MONITOR_CLIP_MAX_DURATION_MS = 30_000;

export type MonitorClipSlot = "a" | "b";
export type MonitorStationState = "monitoring" | "offline" | "error";
export type MonitorSoundState = "quiet" | "capturing";

export type MonitorStatus = {
  babyId: string;
  stationUid: string;
  stationDeviceId: string;
  stationSessionId: string;
  stationState: MonitorStationState;
  soundState: MonitorSoundState;
  lastSoundAtMs: number | null;
  latestSoundEventId: string | null;
  latestClipSlot: MonitorClipSlot | null;
  latestClipDocumentId: string | null;
  latestClipDurationMs: number | null;
  latestClipByteLength: number | null;
  revision: number;
  changedAtMs: number;
  updatedAt: Timestamp;
};

export type MonitorClip = {
  babyId: string;
  stationUid: string;
  stationDeviceId: string;
  stationSessionId: string;
  soundEventId: string;
  slot: MonitorClipSlot;
  audioBytes: Bytes;
  contentType: typeof MONITOR_CLIP_CONTENT_TYPE;
  durationMs: number;
  byteLength: number;
  createdAtMs: number;
  createdAt: Timestamp;
};

export type DownloadedMonitorClip = Omit<MonitorClip, "audioBytes"> & {
  audioBytes: Uint8Array;
  documentId: string;
};

export type MonitorStationStatusInput = {
  babyId: string;
  stationUid: string;
  stationDeviceId: string;
  stationSessionId: string;
  stationState: MonitorStationState;
  soundState: MonitorSoundState;
  changedAtMs?: number;
  allowSessionTakeover?: boolean;
};

export type PublishMonitorSoundInput = {
  babyId: string;
  stationUid: string;
  stationDeviceId: string;
  stationSessionId: string;
  audioBytes: Uint8Array;
  durationMs: number;
  soundEventId?: string;
  detectedAtMs?: number;
};

export type PublishedMonitorSound = {
  outcome: "published" | "duplicate" | "superseded";
  soundEventId: string;
  clipDocumentId: string;
  slot: MonitorClipSlot;
  byteLength: number;
  durationMs: number;
  detectedAtMs: number;
  revision: number;
};

export type MonitorStatusWriteResult = {
  applied: boolean;
  revision: number;
  changedAtMs: number;
};
