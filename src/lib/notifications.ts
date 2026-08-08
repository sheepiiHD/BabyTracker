import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import type { BabyEvent, NotificationPrefs, SleepPrediction } from "../types/baby";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export const requestNotificationPermissions = async (): Promise<boolean> => {
  const { status } = await Notifications.requestPermissionsAsync();
  return status === "granted";
};

const MONITOR_ALERTS_CHANNEL_ID = "monitor-alerts";

const ensureMonitorAlertsChannel = async () => {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync(MONITOR_ALERTS_CHANNEL_ID, {
    name: "Sound monitor alerts",
    importance: Notifications.AndroidImportance.MAX,
    sound: "default",
    vibrationPattern: [0, 250, 150, 250],
  });
};

export const monitorNotificationPermissionGranted = async (): Promise<boolean> => {
  const { status } = await Notifications.getPermissionsAsync();
  return status === "granted";
};

export const requestMonitorNotificationPermissions = async (): Promise<boolean> => {
  await ensureMonitorAlertsChannel();
  const granted = await requestNotificationPermissions();
  return granted;
};

export const presentMonitorSoundNotification = async () => {
  await ensureMonitorAlertsChannel();
  await Notifications.scheduleNotificationAsync({
    content: {
      title: "Sound detected",
      body: "Open Tiny Days to listen.",
      data: { tag: "monitor_sound" },
      sound: "default",
    },
    trigger: { channelId: MONITOR_ALERTS_CHANNEL_ID },
  });
};

export const scheduleSleepPredictionNotification = async (
  prediction: SleepPrediction | null,
  prefs: NotificationPrefs | undefined,
) => {
  if (!prediction || prefs?.sleepPredictions === false) return;
  const seconds = Math.floor((prediction.earliestAt - Date.now()) / 1000);
  if (seconds < 120) return;
  await Notifications.scheduleNotificationAsync({
    content: {
      title: "Sleep window soon",
      body: "Baby may be ready for sleep soon.",
      data: { tag: "sleep_prediction" },
    },
    trigger: { seconds, channelId: "default" } as Notifications.TimeIntervalTriggerInput,
  });
};

export const scheduleGapReminder = async (
  latest: BabyEvent | null,
  hours: number,
  title: string,
  body: string,
  enabled: boolean,
) => {
  if (!latest || !enabled) return;
  const fireAt = latest.startedAt + hours * 60 * 60 * 1000;
  const seconds = Math.floor((fireAt - Date.now()) / 1000);
  if (seconds < 120) return;
  await Notifications.scheduleNotificationAsync({
    content: { title, body, data: { tag: "gap_reminder" } },
    trigger: { seconds, channelId: "default" } as Notifications.TimeIntervalTriggerInput,
  });
};
