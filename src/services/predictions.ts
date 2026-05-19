import type { Baby, BabyEvent, SleepPrediction } from "../types/baby";
import { formatDuration } from "../lib/date";

const ageFallbackWakeWindowMinutes = (baby: Baby | null): number => {
  if (!baby?.birthDate) return 90;
  const ageDays = Math.max(0, Math.floor((Date.now() - new Date(baby.birthDate).getTime()) / 86400000));
  if (ageDays < 28) return 55;
  if (ageDays < 84) return 85;
  if (ageDays < 180) return 120;
  if (ageDays < 365) return 180;
  return 240;
};

export const predictNextSleep = (baby: Baby | null, events: BabyEvent[]): SleepPrediction | null => {
  const sleeps = events
    .filter((event) => event.type === "sleep" && event.endedAt)
    .sort((a, b) => a.startedAt - b.startedAt);
  const lastSleep = [...sleeps].reverse()[0];
  if (!lastSleep?.endedAt) return null;

  const wakeWindows: number[] = [];
  for (let index = 1; index < sleeps.length; index += 1) {
    const previousEnd = sleeps[index - 1].endedAt;
    if (!previousEnd) continue;
    const windowMinutes = Math.round((sleeps[index].startedAt - previousEnd) / 60000);
    if (windowMinutes > 20 && windowMinutes < 420) wakeWindows.push(windowMinutes);
  }

  const fallback = ageFallbackWakeWindowMinutes(baby);
  const recent = wakeWindows.slice(-5);
  const average = recent.length
    ? Math.round(recent.reduce((sum, value) => sum + value, 0) / recent.length)
    : fallback;
  const blended = Math.round((average + fallback) / 2);
  const center = lastSleep.endedAt + blended * 60000;
  const range = recent.length >= 3 ? 15 * 60000 : 25 * 60000;

  return {
    earliestAt: center - range,
    latestAt: center + range,
    confidence: recent.length >= 5 ? "high" : recent.length >= 3 ? "medium" : "low",
    reason: recent.length
      ? `Based on a recent average wake window of ${formatDuration(average * 60000)}.`
      : `Based on a typical wake window of ${formatDuration(fallback * 60000)} for this age.`,
  };
};
