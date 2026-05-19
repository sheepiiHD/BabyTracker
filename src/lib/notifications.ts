import * as Notifications from "expo-notifications";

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
