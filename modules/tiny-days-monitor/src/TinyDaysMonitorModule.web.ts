import { NativeModule, registerWebModule } from "expo";

import type { MonitorOptions, TinyDaysMonitorModuleEvents } from "./TinyDaysMonitor.types";

class TinyDaysMonitorWebModule extends NativeModule<TinyDaysMonitorModuleEvents> {
  async startMonitoring(_options: MonitorOptions): Promise<void> {
    throw new Error("Baby Station monitoring is available on Android only.");
  }

  async stopMonitoring(_sessionId: string): Promise<void> {}
  async stopAllMonitoring(): Promise<void> {}
  async purgeTemporaryFiles(): Promise<void> {}
  isMonitoring() { return false; }
  async readClipBytes(_fileUri: string): Promise<Uint8Array> { return new Uint8Array(); }
  async deleteClip(_fileUri: string): Promise<void> {}
  async playClip(_bytes: Uint8Array): Promise<void> {
    throw new Error("Monitor clip playback is unavailable on web.");
  }
  async stopPlayback(): Promise<void> {}
}

export default registerWebModule(TinyDaysMonitorWebModule, "TinyDaysMonitor");
