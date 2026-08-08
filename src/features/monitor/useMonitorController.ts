import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, PermissionsAndroid, Platform } from "react-native";
import type { Firestore } from "firebase/firestore";

import {
  monitorNotificationPermissionGranted,
  presentMonitorSoundNotification,
  requestMonitorNotificationPermissions,
} from "../../lib/notifications";
import {
  fetchLatestMonitorClip,
  publishMonitorSound,
  setMonitorStationStatus,
  subscribeToMonitorStatus,
} from "./firestore";
import {
  getTinyDaysMonitorNative,
  monitorNativeSupported,
  type MonitorSettings,
  type MonitorStateEvent,
  type SoundClipEvent,
} from "./nativeMonitor";
import type { MonitorStatus } from "./types";

const DEVICE_ID_KEY = "tiny-days:monitor-device-id";
const HEARTBEAT_INTERVAL_MS = 45_000;

type UseMonitorControllerInput = {
  db: Firestore;
  householdId: string;
  babyId: string;
  stationUid: string;
};

const describeError = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

const createDeviceId = () =>
  `android-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;

const createStationSessionId = () =>
  `session-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;

const stopNativeCapture = async (
  native: ReturnType<typeof getTinyDaysMonitorNative>,
  sessionId: string,
) => {
  try {
    await native.stopMonitoring(sessionId);
  } catch (targetedStopError) {
    try {
      await native.stopAllMonitoring();
    } catch {
      throw targetedStopError;
    }
  }
};

export function useMonitorController({
  db,
  householdId,
  babyId,
  stationUid,
}: UseMonitorControllerInput) {
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [status, setStatus] = useState<MonitorStatus | null>(null);
  const [statusLoaded, setStatusLoaded] = useState(false);
  const [nativeState, setNativeState] = useState<MonitorStateEvent["state"]>("stopped");
  const [levelDb, setLevelDb] = useState<number | null>(null);
  const [isPublishing, setIsPublishing] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoadingPlayback, setIsLoadingPlayback] = useState(false);
  const [alertsEnabled, setAlertsEnabled] = useState(false);
  const [nativeAvailable, setNativeAvailable] = useState(false);
  const [nativeAvailabilityChecked, setNativeAvailabilityChecked] = useState(!monitorNativeSupported);
  const [isStarting, setIsStarting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const mountedRef = useRef(true);
  const monitoringRef = useRef(false);
  const nativeStateRef = useRef<MonitorStateEvent["state"]>("stopped");
  const [stationSessionId, setStationSessionId] = useState(() => createStationSessionId());
  const stationSessionIdRef = useRef(stationSessionId);
  const startingRef = useRef(false);
  const stoppingRef = useRef(false);
  const stationEpochRef = useRef(0);
  const playbackEpochRef = useRef(0);
  const playbackRequestRef = useRef<object | null>(null);
  const activePublishRef = useRef<Promise<void> | null>(null);
  const stationWriteQueueRef = useRef<Promise<void>>(Promise.resolve());
  const alertsEnabledRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    alertsEnabledRef.current = alertsEnabled;
  }, [alertsEnabled]);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(DEVICE_ID_KEY)
      .then(async (stored) => {
        const value = stored || createDeviceId();
        if (!stored) await AsyncStorage.setItem(DEVICE_ID_KEY, value);
        if (active) setDeviceId(value);
      })
      .catch((error) => active && setMessage(`Could not identify this device: ${describeError(error)}`));
    monitorNotificationPermissionGranted()
      .then((granted) => active && setAlertsEnabled(granted))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const writeStationStatus = useCallback(
    (
      stationState: "monitoring" | "offline" | "error",
      soundState: "quiet" | "capturing",
      allowSessionTakeover = false,
      sessionId = stationSessionIdRef.current,
    ) => {
      if (!deviceId) return Promise.reject(new Error("This device is still getting ready."));
      const operationSessionId = sessionId;
      const operation = stationWriteQueueRef.current
        .catch(() => undefined)
        .then(() =>
          setMonitorStationStatus(db, householdId, {
            babyId,
            stationUid,
            stationDeviceId: deviceId,
            stationSessionId: operationSessionId,
            stationState,
            soundState,
            allowSessionTakeover,
          }),
        );
      stationWriteQueueRef.current = operation.then(
        () => undefined,
        () => undefined,
      );
      return operation;
    },
    [babyId, db, deviceId, householdId, stationUid],
  );

  const failStation = useCallback(
    async (error: unknown) => {
      stationEpochRef.current += 1;
      const operationSessionId = stationSessionIdRef.current;
      const errorMessage = describeError(error);
      monitoringRef.current = false;
      if (mountedRef.current) {
        setMessage(errorMessage);
        setNativeState("stopped");
        setLevelDb(null);
      }
      try {
        await stopNativeCapture(getTinyDaysMonitorNative(), operationSessionId);
      } catch {
        // The original error is more useful than a secondary cleanup failure.
      }
      try {
        await writeStationStatus("error", "quiet", false, operationSessionId);
      } catch {
        // The screen still shows the local error when Firestore is unavailable.
      }
    },
    [writeStationStatus],
  );

  const stopForLeaseLoss = useCallback(async (expectedSessionId: string) => {
    if (stationSessionIdRef.current !== expectedSessionId) return;
    stationEpochRef.current += 1;
    monitoringRef.current = false;
    nativeStateRef.current = "stopped";
    if (mountedRef.current) {
      setNativeState("stopped");
      setLevelDb(null);
      setMessage("Another household device took over the Baby Station.");
    }
    try {
      await stopNativeCapture(getTinyDaysMonitorNative(), expectedSessionId);
    } catch {
      // The local UI and heartbeat are still stopped even if native cleanup reports an error.
    }
  }, []);

  const handleClip = useCallback(
    async (event: SoundClipEvent) => {
      const native = getTinyDaysMonitorNative();
      if (event.sessionId !== stationSessionIdRef.current) {
        await native.deleteClip(event.fileUri).catch(() => undefined);
        return;
      }
      if (mountedRef.current) setIsPublishing(true);
      try {
        const audioBytes = await native.readClipBytes(event.fileUri);
        if (event.sessionId !== stationSessionIdRef.current) return;
        if (audioBytes.byteLength !== event.byteLength) {
          throw new Error("The recorded clip failed its size check.");
        }
        const published = await publishMonitorSound(db, householdId, {
          babyId,
          stationUid,
          stationDeviceId: deviceId ?? "",
          stationSessionId: event.sessionId,
          soundEventId: event.eventId,
          detectedAtMs: event.detectedAtMs,
          durationMs: event.durationMs,
          audioBytes,
        });
        if (mountedRef.current && published.outcome === "published") {
          setMessage("Sound clip is ready for the household.");
        }
      } catch (error) {
        if (event.sessionId === stationSessionIdRef.current) await failStation(error);
      } finally {
        try {
          await native.deleteClip(event.fileUri);
        } catch {
          // The cache file is best-effort cleanup and never changes publish state.
        }
        if (mountedRef.current) setIsPublishing(false);
      }
    },
    [babyId, db, deviceId, failStation, householdId, stationUid],
  );

  const handleClipRef = useRef(handleClip);
  const writeStationStatusRef = useRef(writeStationStatus);
  useEffect(() => {
    handleClipRef.current = handleClip;
    writeStationStatusRef.current = writeStationStatus;
  }, [handleClip, writeStationStatus]);

  useEffect(() => {
    if (!monitorNativeSupported) return undefined;
    let native: ReturnType<typeof getTinyDaysMonitorNative>;
    try {
      native = getTinyDaysMonitorNative();
      setNativeAvailable(true);
      setNativeAvailabilityChecked(true);
      if (native.isMonitoring()) {
        monitoringRef.current = false;
        nativeStateRef.current = "stopped";
        setNativeState("stopped");
        setMessage("The Baby Station stopped after the app reloaded. Start it again when ready.");
        void native.stopAllMonitoring()
          .then(() => native.purgeTemporaryFiles())
          .catch(() => undefined);
      } else {
        void native.purgeTemporaryFiles().catch(() => undefined);
      }
    } catch (error) {
      setNativeAvailable(false);
      setNativeAvailabilityChecked(true);
      setMessage(`This build does not include the sound monitor: ${describeError(error)}`);
      return undefined;
    }

    const stateSubscription = native.addListener("onMonitorState", (event) => {
      if (event.sessionId !== stationSessionIdRef.current) return;
      const previous = nativeStateRef.current;
      nativeStateRef.current = event.state;
      monitoringRef.current = event.state !== "stopped";
      if (mountedRef.current) {
        setNativeState(event.state);
        setLevelDb(event.levelDb);
      }
      if (event.state === "capturing" && previous !== "capturing") {
        void writeStationStatusRef.current("monitoring", "capturing", false, event.sessionId)
          .then((result) => {
            if (!result.applied) void stopForLeaseLoss(event.sessionId);
          })
          .catch((error) => {
            if (mountedRef.current) setMessage(describeError(error));
          });
      }
    });
    const clipSubscription = native.addListener("onSoundClip", (event) => {
      if (event.sessionId !== stationSessionIdRef.current || !monitoringRef.current) {
        void native.deleteClip(event.fileUri).catch(() => undefined);
        return;
      }
      const previous = activePublishRef.current;
      const operation = (previous ?? Promise.resolve())
        .catch(() => undefined)
        .then(() => handleClipRef.current(event));
      activePublishRef.current = operation;
      const clearOperation = () => {
        if (activePublishRef.current === operation) activePublishRef.current = null;
      };
      void operation.then(clearOperation, clearOperation);
    });
    const errorSubscription = native.addListener("onMonitorError", (event) => {
      if (event.sessionId !== stationSessionIdRef.current) return;
      void failStation(new Error(event.message));
    });
    const playbackErrorSubscription = native.addListener("onPlaybackError", (event) => {
      if (mountedRef.current) {
        setIsPlaying(false);
        setMessage(event.message);
      }
    });
    const playbackSubscription = native.addListener("onPlaybackFinished", () => {
      if (mountedRef.current) setIsPlaying(false);
    });

    return () => {
      stateSubscription.remove();
      clipSubscription.remove();
      errorSubscription.remove();
      playbackErrorSubscription.remove();
      playbackSubscription.remove();
    };
  }, [failStation, stopForLeaseLoss]);

  useEffect(() => {
    if (!deviceId) return undefined;
    setStatus(null);
    setStatusLoaded(false);
    let receivedInitialSnapshot = false;
    let latestRevision = 0;
    let lastSeenSoundEventId: string | null = null;

    return subscribeToMonitorStatus(
      db,
      householdId,
      babyId,
      (nextStatus) => {
        if (nextStatus && nextStatus.revision < latestRevision) return;
        if (nextStatus) latestRevision = nextStatus.revision;
        if (mountedRef.current) {
          setStatus(nextStatus);
          setStatusLoaded(true);
        }

        if (
          monitoringRef.current &&
          nextStatus?.stationState === "monitoring" &&
          nextStatus.stationSessionId !== stationSessionIdRef.current &&
          Date.now() - nextStatus.updatedAt.toMillis() < 120_000
        ) {
          void stopForLeaseLoss(stationSessionIdRef.current);
        }

        if (!receivedInitialSnapshot) {
          receivedInitialSnapshot = true;
          lastSeenSoundEventId = nextStatus?.latestSoundEventId ?? null;
          return;
        }

        const nextEventId = nextStatus?.latestSoundEventId ?? null;
        const isNewEvent = Boolean(nextEventId && nextEventId !== lastSeenSoundEventId);
        if (nextEventId) lastSeenSoundEventId = nextEventId;
        if (
          isNewEvent &&
          nextStatus?.stationDeviceId !== deviceId &&
          alertsEnabledRef.current
        ) {
          void presentMonitorSoundNotification().catch((error) => {
            if (mountedRef.current) setMessage(`Alert sound failed: ${describeError(error)}`);
          });
        }
      },
      (error) => mountedRef.current && setMessage(`Monitor connection failed: ${describeError(error)}`),
    );
  }, [babyId, db, deviceId, householdId, stopForLeaseLoss]);

  useEffect(() => {
    if (!deviceId || !monitoringRef.current) return undefined;
    const interval = setInterval(() => {
      if (!monitoringRef.current) return;
      const heartbeatSessionId = stationSessionIdRef.current;
      void writeStationStatus(
        "monitoring",
        nativeStateRef.current === "capturing" ? "capturing" : "quiet",
        false,
        heartbeatSessionId,
      )
        .then((result) => {
          if (!result.applied && stationSessionIdRef.current === heartbeatSessionId) {
            void stopForLeaseLoss(heartbeatSessionId);
          }
        })
        .catch((error) => {
          if (mountedRef.current) setMessage(`Monitor heartbeat failed: ${describeError(error)}`);
        });
    }, HEARTBEAT_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [deviceId, nativeState, stopForLeaseLoss, writeStationStatus]);

  useEffect(
    () => () => {
      stationEpochRef.current += 1;
      playbackEpochRef.current += 1;
      const operationSessionId = stationSessionIdRef.current;
      if (!monitorNativeSupported) return;
      let native;
      try {
        native = getTinyDaysMonitorNative();
      } catch {
        return;
      }
      void native.stopPlayback().catch(() => undefined);
      if (!monitoringRef.current) return;
      monitoringRef.current = false;
      void stopNativeCapture(native, operationSessionId).catch(() => undefined);
      const pendingPublish = activePublishRef.current;
      void (async () => {
        await pendingPublish?.catch(() => undefined);
        await writeStationStatusRef.current("offline", "quiet", false, operationSessionId).catch(() => undefined);
      })();
    },
    [],
  );

  const startMonitoring = useCallback(
    async (options: MonitorSettings) => {
      if (startingRef.current || stoppingRef.current) return;
      startingRef.current = true;
      if (mountedRef.current) setIsStarting(true);
      try {
        const operationEpoch = ++stationEpochRef.current;
        setMessage(null);
        if (!deviceId) {
          setMessage("This device is still getting ready. Try again in a moment.");
          return;
        }
        if (!statusLoaded) {
          setMessage("The household monitor status is still loading.");
          return;
        }
        if (!monitorNativeSupported || Platform.OS !== "android") {
          setMessage("The Baby Station is currently available on Android only.");
          return;
        }
        if (
          status?.stationState === "monitoring" &&
          status.stationDeviceId !== deviceId &&
          Date.now() - status.updatedAt.toMillis() < 120_000
        ) {
          setMessage("Another household device is already running the Baby Station.");
          return;
        }
        const operationSessionId = createStationSessionId();
        stationSessionIdRef.current = operationSessionId;
        setStationSessionId(operationSessionId);
        const isCurrentOperation = () =>
          mountedRef.current &&
          operationEpoch === stationEpochRef.current &&
          stationSessionIdRef.current === operationSessionId &&
          AppState.currentState === "active";
        let native;
        try {
          native = getTinyDaysMonitorNative();
        } catch (error) {
          setMessage(`This build does not include the sound monitor: ${describeError(error)}`);
          return;
        }
        playbackEpochRef.current += 1;
        playbackRequestRef.current = null;
        await native.stopPlayback().catch(() => undefined);
        if (mountedRef.current) {
          setIsPlaying(false);
          setIsLoadingPlayback(false);
        }
        if (!isCurrentOperation()) return;
        let permission;
        try {
          permission = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO, {
            title: "Allow sound monitoring",
            message: "Tiny Days needs microphone access while this Baby Station screen is open.",
            buttonPositive: "Allow",
            buttonNegative: "Not now",
          });
        } catch (error) {
          if (isCurrentOperation()) setMessage(describeError(error));
          return;
        }
        if (!isCurrentOperation()) return;
        if (permission !== PermissionsAndroid.RESULTS.GRANTED) {
          setMessage("Microphone permission is required to start the Baby Station.");
          return;
        }

        try {
          const lease = await writeStationStatus("monitoring", "quiet", true, operationSessionId);
          if (!lease.applied) throw new Error("Another Baby Station session is still active.");
          if (!isCurrentOperation()) {
            await writeStationStatus("offline", "quiet", false, operationSessionId).catch(() => undefined);
            return;
          }
          monitoringRef.current = true;
          playbackEpochRef.current += 1;
          playbackRequestRef.current = null;
          await native.stopPlayback().catch(() => undefined);
          if (mountedRef.current) {
            setIsPlaying(false);
            setIsLoadingPlayback(false);
          }
          if (!isCurrentOperation()) {
            monitoringRef.current = false;
            await writeStationStatus("offline", "quiet", false, operationSessionId).catch(() => undefined);
            return;
          }
          await native.startMonitoring({ ...options, sessionId: operationSessionId });
          if (!isCurrentOperation()) {
            monitoringRef.current = false;
            await stopNativeCapture(native, operationSessionId).catch(() => undefined);
            await writeStationStatus("offline", "quiet", false, operationSessionId).catch(() => undefined);
            return;
          }
          nativeStateRef.current = "monitoring";
          setNativeState("monitoring");
        } catch (error) {
          if (isCurrentOperation()) await failStation(error);
          else {
            await stopNativeCapture(native, operationSessionId).catch(() => undefined);
            await writeStationStatus("offline", "quiet", false, operationSessionId).catch(() => undefined);
          }
        }
      } finally {
        startingRef.current = false;
        if (mountedRef.current) setIsStarting(false);
      }
    },
    [deviceId, failStation, status, statusLoaded, writeStationStatus],
  );

  const stopMonitoring = useCallback(async () => {
    if (stoppingRef.current) return;
    stoppingRef.current = true;
    try {
      stationEpochRef.current += 1;
      const operationSessionId = stationSessionIdRef.current;
      setMessage(null);
      monitoringRef.current = false;
      let cleanupError: unknown = null;
      try {
        await stopNativeCapture(getTinyDaysMonitorNative(), operationSessionId);
      } catch (error) {
        cleanupError = error;
      }
      nativeStateRef.current = "stopped";
      if (mountedRef.current) {
        setNativeState("stopped");
        setLevelDb(null);
      }
      await activePublishRef.current?.catch(() => undefined);
      try {
        await writeStationStatus("offline", "quiet", false, operationSessionId);
      } catch (error) {
        if (!cleanupError) cleanupError = error;
      }
      if (mountedRef.current && cleanupError) setMessage(describeError(cleanupError));
    } finally {
      stoppingRef.current = false;
    }
  }, [writeStationStatus]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState !== "active") {
        playbackEpochRef.current += 1;
        playbackRequestRef.current = null;
        try {
          void getTinyDaysMonitorNative().stopPlayback().catch(() => undefined);
        } catch {
          // This can be an Expo Go build without the local native module.
        }
        if (mountedRef.current) {
          setIsPlaying(false);
          setIsLoadingPlayback(false);
        }
        if (monitoringRef.current) void stopMonitoring();
        else stationEpochRef.current += 1;
      }
    });
    return () => subscription.remove();
  }, [stopMonitoring]);

  const enableAlerts = useCallback(async () => {
    try {
      const granted = await requestMonitorNotificationPermissions();
      if (!mountedRef.current) return;
      setAlertsEnabled(granted);
      setMessage(granted ? "Monitor alert sound is enabled on this device." : "Notification permission was not granted.");
    } catch (error) {
      if (mountedRef.current) setMessage(`Notification permission failed: ${describeError(error)}`);
    }
  }, []);

  const playLatestClip = useCallback(async () => {
    if (!status) return;
    if (playbackRequestRef.current) return;
    if (startingRef.current || stoppingRef.current) {
      setMessage("Wait for the Baby Station to finish changing state.");
      return;
    }
    if (monitoringRef.current) {
      setMessage("Stop the Baby Station before playing a room clip on this phone.");
      return;
    }
    const operationEpoch = ++playbackEpochRef.current;
    const requestToken = {};
    playbackRequestRef.current = requestToken;
    setIsLoadingPlayback(true);
    const isCurrentOperation = () =>
      mountedRef.current &&
      operationEpoch === playbackEpochRef.current &&
      AppState.currentState === "active";
    setMessage(null);
    try {
      const clip = await fetchLatestMonitorClip(db, householdId, status);
      if (!isCurrentOperation()) return;
      const native = getTinyDaysMonitorNative();
      await native.playClip(clip.audioBytes);
      if (!isCurrentOperation()) {
        await native.stopPlayback().catch(() => undefined);
        return;
      }
      setIsPlaying(true);
    } catch (error) {
      if (mountedRef.current) {
        setIsPlaying(false);
        setMessage(describeError(error));
      }
    } finally {
      if (playbackRequestRef.current === requestToken) {
        playbackRequestRef.current = null;
        if (mountedRef.current) setIsLoadingPlayback(false);
      }
    }
  }, [db, householdId, status]);

  const stopPlayback = useCallback(async () => {
    playbackEpochRef.current += 1;
    try {
      await getTinyDaysMonitorNative().stopPlayback();
    } catch (error) {
      if (mountedRef.current) setMessage(describeError(error));
    } finally {
      if (mountedRef.current) setIsPlaying(false);
    }
  }, []);

  return {
    alertsEnabled,
    deviceId,
    enableAlerts,
    isPlaying,
    isLoadingPlayback,
    isPublishing,
    isStarting,
    levelDb,
    message,
    nativeState,
    playLatestClip,
    startMonitoring,
    stationSessionId,
    status,
    statusLoaded,
    stopMonitoring,
    stopPlayback,
    supported: nativeAvailable,
    supportLoaded: nativeAvailabilityChecked,
  };
}
