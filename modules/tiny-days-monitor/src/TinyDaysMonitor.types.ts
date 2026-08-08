export type MonitorNativeState = "stopped" | "monitoring" | "capturing" | "encoding";

export type MonitorOptions = {
  sessionId: string;
  thresholdDb: number;
  adaptiveMarginDb?: number;
  minimumSoundMs: number;
  preRollMs: number;
  postRollMs: number;
  cooldownMs: number;
};

export type MonitorSettings = Omit<MonitorOptions, "sessionId">;

export type MonitorStateEvent = {
  sessionId: string;
  state: MonitorNativeState;
  levelDb: number | null;
};

export type SoundClipEvent = {
  sessionId: string;
  eventId: string;
  fileUri: string;
  durationMs: number;
  byteLength: number;
  detectedAtMs: number;
  peakDb: number;
};

export type MonitorErrorEvent = {
  sessionId: string;
  message: string;
};

export type PlaybackErrorEvent = {
  message: string;
};

export type TinyDaysMonitorModuleEvents = {
  onMonitorState: (event: MonitorStateEvent) => void;
  onSoundClip: (event: SoundClipEvent) => void;
  onMonitorError: (event: MonitorErrorEvent) => void;
  onPlaybackError: (event: PlaybackErrorEvent) => void;
  onPlaybackFinished: () => void;
};
