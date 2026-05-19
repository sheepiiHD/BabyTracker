import type { BabyEvent, DailySummary } from "../types/baby";
import { localDateKey } from "../lib/date";

const toMl = (amount: number, unit: unknown): number => (unit === "oz" ? amount * 29.5735 : amount);

export const summarizeEventsForDate = (
  events: BabyEvent[],
  babyId: string,
  date = new Date(),
): DailySummary => {
  const dateKey = localDateKey(date);
  const summary: DailySummary = {
    babyId,
    dateKey,
    feedCount: 0,
    breastMinutes: 0,
    bottleMl: 0,
    wetDiapers: 0,
    dirtyDiapers: 0,
    sleepMinutes: 0,
    napCount: 0,
    contractionCount: 0,
  };

  events
    .filter((event) => localDateKey(new Date(event.startedAt)) === dateKey)
    .forEach((event) => {
      if (event.type === "feed_breast") {
        summary.feedCount += 1;
        const left = Number(event.details.leftDurationSeconds ?? 0);
        const right = Number(event.details.rightDurationSeconds ?? 0);
        summary.breastMinutes += Math.round((left + right) / 60);
      }
      if (event.type === "feed_bottle") {
        summary.feedCount += 1;
        summary.bottleMl += toMl(Number(event.details.amount ?? 0), event.details.unit);
      }
      if (event.type === "diaper") {
        if (event.details.wet === true) summary.wetDiapers += 1;
        if (event.details.dirty === true) summary.dirtyDiapers += 1;
      }
      if (event.type === "sleep") {
        const end = event.endedAt ?? Date.now();
        summary.sleepMinutes += Math.max(0, Math.round((end - event.startedAt) / 60000));
        summary.napCount += 1;
      }
      if (event.type === "contraction") summary.contractionCount += 1;
    });

  return summary;
};
