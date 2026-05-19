import type { BabyEvent, CareForecastKind, CareTimelineAnalysis, CareTimelineItem } from "../types/baby";

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

const FEED_TYPES = new Set(["feed_breast", "feed_bottle"]);

const averageIntervalMinutes = (timestamps: number[]): number | null => {
  const sorted = timestamps.slice().sort((a, b) => a - b);
  const intervals: number[] = [];
  for (let index = 1; index < sorted.length; index += 1) {
    const minutes = Math.round((sorted[index] - sorted[index - 1]) / 60000);
    if (minutes >= 20 && minutes <= 720) intervals.push(minutes);
  }
  if (intervals.length === 0) return null;
  return Math.round(intervals.reduce((sum, value) => sum + value, 0) / intervals.length);
};

const averageWakeWindowMinutes = (events: BabyEvent[]): number | null => {
  const sleeps = events
    .filter((event) => event.type === "sleep" && event.endedAt)
    .sort((a, b) => a.startedAt - b.startedAt);
  const windows: number[] = [];
  for (let index = 1; index < sleeps.length; index += 1) {
    const previousEnd = sleeps[index - 1].endedAt;
    if (!previousEnd) continue;
    const minutes = Math.round((sleeps[index].startedAt - previousEnd) / 60000);
    if (minutes >= 30 && minutes <= 360) windows.push(minutes);
  }
  if (windows.length === 0) return null;
  return Math.round(windows.reduce((sum, value) => sum + value, 0) / windows.length);
};

const itemLabel = (kind: CareForecastKind, source: "history" | "forecast") => {
  if (kind === "feed") return source === "history" ? "Fed" : "Likely feed";
  if (kind === "sleep") return source === "history" ? "Slept" : "Likely sleep";
  return source === "history" ? "Cleaned" : "Likely diaper";
};

const confidenceFor = (count: number): "low" | "medium" | "high" => {
  if (count >= 5) return "high";
  if (count >= 3) return "medium";
  return "low";
};

const projectRepeating = (
  kind: CareForecastKind,
  lastAt: number | null,
  intervalMinutes: number | null,
  futureEndAt: number,
  sampleCount: number,
  durationMinutes = 20,
): CareTimelineItem[] => {
  if (!lastAt || !intervalMinutes) return [];
  const items: CareTimelineItem[] = [];
  let nextAt = lastAt + intervalMinutes * 60000;
  let index = 0;
  while (nextAt <= futureEndAt && index < 16) {
    if (nextAt > Date.now()) {
      items.push({
        id: `future-${kind}-${index}`,
        kind,
        label: itemLabel(kind, "forecast"),
        startedAt: nextAt,
        endedAt: nextAt + durationMinutes * 60000,
        source: "forecast",
        confidence: confidenceFor(sampleCount),
        reason: `Based on an average ${intervalMinutes}m interval.`,
      });
    }
    nextAt += intervalMinutes * 60000;
    index += 1;
  }
  return items;
};

export const analyzeCareTimeline = (events: BabyEvent[], now = Date.now()): CareTimelineAnalysis => {
  const pastStartAt = now - DAY_MS;
  const futureEndAt = now + DAY_MS;
  const recent = events
    .filter((event) => event.startedAt >= pastStartAt && event.startedAt <= now)
    .sort((a, b) => a.startedAt - b.startedAt);
  const allSorted = events.slice().sort((a, b) => a.startedAt - b.startedAt);

  const feedEvents = allSorted.filter((event) => FEED_TYPES.has(event.type));
  const cleanEvents = allSorted.filter((event) => event.type === "diaper");
  const sleepEvents = allSorted.filter((event) => event.type === "sleep");
  const recentSleepEvents = recent.filter((event) => event.type === "sleep");

  const feedAverage = averageIntervalMinutes(feedEvents.map((event) => event.startedAt));
  const cleanAverage = averageIntervalMinutes(cleanEvents.map((event) => event.startedAt));
  const wakeAverage = averageWakeWindowMinutes(allSorted);

  const history: CareTimelineItem[] = recent
    .flatMap((event): CareTimelineItem[] => {
      if (FEED_TYPES.has(event.type)) {
        return [{
          id: `history-feed-${event.id}`,
          kind: "feed",
          label: itemLabel("feed", "history"),
          startedAt: event.startedAt,
          endedAt: event.endedAt ?? event.startedAt + 20 * 60000,
          source: "history",
        }];
      }
      if (event.type === "diaper") {
        return [{
          id: `history-clean-${event.id}`,
          kind: "clean",
          label: itemLabel("clean", "history"),
          startedAt: event.startedAt,
          endedAt: event.startedAt + 10 * 60000,
          source: "history",
        }];
      }
      if (event.type === "sleep") {
        return [{
          id: `history-sleep-${event.id}`,
          kind: "sleep",
          label: itemLabel("sleep", "history"),
          startedAt: event.startedAt,
          endedAt: event.endedAt ?? now,
          source: "history",
        }];
      }
      return [];
    })
    .sort((a, b) => a.startedAt - b.startedAt);

  const lastFeedAt = feedEvents.at(-1)?.startedAt ?? null;
  const lastCleanAt = cleanEvents.at(-1)?.startedAt ?? null;
  const lastSleepEndAt = [...sleepEvents].reverse().find((event) => event.endedAt)?.endedAt ?? null;
  const feedForecast = projectRepeating("feed", lastFeedAt, feedAverage ?? 150, futureEndAt, feedEvents.length, 30);
  const cleanForecast = projectRepeating("clean", lastCleanAt, cleanAverage ?? 180, futureEndAt, cleanEvents.length, 15);
  const sleepForecast = projectRepeating("sleep", lastSleepEndAt, wakeAverage ?? 95, futureEndAt, sleepEvents.length, 65);

  const sleepMinutes24h = recentSleepEvents.reduce((sum, event) => {
    const end = Math.min(event.endedAt ?? now, now);
    return sum + Math.max(0, Math.round((end - event.startedAt) / 60000));
  }, 0);

  return {
    generatedAt: now,
    pastStartAt,
    futureEndAt,
    history,
    forecast: [...feedForecast, ...cleanForecast, ...sleepForecast].sort((a, b) => a.startedAt - b.startedAt),
    stats: {
      averageFeedIntervalMinutes: feedAverage,
      averageCleanIntervalMinutes: cleanAverage,
      averageWakeWindowMinutes: wakeAverage,
      feedCount24h: recent.filter((event) => FEED_TYPES.has(event.type)).length,
      cleanCount24h: recent.filter((event) => event.type === "diaper").length,
      sleepMinutes24h,
    },
  };
};
