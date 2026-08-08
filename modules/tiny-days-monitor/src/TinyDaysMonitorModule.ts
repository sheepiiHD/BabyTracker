import { NativeModule, requireNativeModule } from "expo";

import type { MonitorOptions, TinyDaysMonitorModuleEvents } from "./TinyDaysMonitor.types";

declare class TinyDaysMonitorModule extends NativeModule<TinyDaysMonitorModuleEvents> {
  startMonitoring(options: MonitorOptions): Promise<void>;
  stopMonitoring(sessionId: string): Promise<void>;
  stopAllMonitoring(): Promise<void>;
  purgeTemporaryFiles(): Promise<void>;
  isMonitoring(): boolean;
  readClipBytes(fileUri: string): Promise<Uint8Array>;
  deleteClip(fileUri: string): Promise<void>;
  playClip(bytes: Uint8Array): Promise<void>;
  stopPlayback(): Promise<void>;
}

export default requireNativeModule<TinyDaysMonitorModule>("TinyDaysMonitor");
