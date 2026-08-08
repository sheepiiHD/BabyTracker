import { requireNativeModule } from "expo";
import { Platform } from "react-native";

import type {
  MonitorErrorEvent,
  MonitorOptions,
  MonitorSettings,
  MonitorStateEvent,
  PlaybackErrorEvent,
  SoundClipEvent,
} from "../../../modules/tiny-days-monitor";

type NativeSubscription = { remove: () => void };

type TinyDaysMonitorNativeModule = {
  startMonitoring: (options: MonitorOptions) => Promise<void>;
  stopMonitoring: (sessionId: string) => Promise<void>;
  stopAllMonitoring: () => Promise<void>;
  purgeTemporaryFiles: () => Promise<void>;
  isMonitoring: () => boolean;
  readClipBytes: (fileUri: string) => Promise<Uint8Array>;
  deleteClip: (fileUri: string) => Promise<void>;
  playClip: (bytes: Uint8Array) => Promise<void>;
  stopPlayback: () => Promise<void>;
  addListener: {
    (eventName: "onMonitorState", listener: (event: MonitorStateEvent) => void): NativeSubscription;
    (eventName: "onSoundClip", listener: (event: SoundClipEvent) => void): NativeSubscription;
    (eventName: "onMonitorError", listener: (event: MonitorErrorEvent) => void): NativeSubscription;
    (eventName: "onPlaybackError", listener: (event: PlaybackErrorEvent) => void): NativeSubscription;
    (eventName: "onPlaybackFinished", listener: () => void): NativeSubscription;
  };
};

let cachedModule: TinyDaysMonitorNativeModule | null = null;

export const monitorNativeSupported = Platform.OS === "android";

export const getTinyDaysMonitorNative = (): TinyDaysMonitorNativeModule => {
  if (!monitorNativeSupported) {
    throw new Error("The Baby Station is currently available on Android only.");
  }
  if (!cachedModule) {
    cachedModule = requireNativeModule<TinyDaysMonitorNativeModule>("TinyDaysMonitor");
  }
  return cachedModule;
};

export type { MonitorOptions, MonitorSettings, MonitorStateEvent, SoundClipEvent };
