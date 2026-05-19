import { Pressable, StyleSheet, Text, View } from "react-native";

import { Card } from "../components/Card";
import { formatDuration, formatTime } from "../lib/date";
import { colors } from "../styles/theme";
import type { BabyEvent } from "../types/baby";

type TimelineScreenProps = {
  events: BabyEvent[];
  onDeleteEvent: (eventId: string) => void;
};

export function TimelineScreen({ events, onDeleteEvent }: TimelineScreenProps) {
  return (
    <>
      <Text style={styles.title}>Timeline</Text>
      {events.length === 0 ? (
        <Card>
          <Text style={styles.body}>No events yet. Log a feed, diaper, sleep, or note from Today.</Text>
        </Card>
      ) : null}
      {events.map((event) => (
        <Card key={event.id}>
          <View style={styles.row}>
            <View style={styles.eventMain}>
              <Text style={[styles.eventType, { color: colorForEvent(event) }]}>{labelForEvent(event)}</Text>
              <Text style={styles.eventTime}>{formatEventTime(event)}</Text>
              {event.note ? <Text style={styles.body}>{event.note}</Text> : null}
            </View>
            <Pressable onPress={() => onDeleteEvent(event.id)} style={styles.deleteButton}>
              <Text style={styles.deleteText}>Delete</Text>
            </Pressable>
          </View>
        </Card>
      ))}
    </>
  );
}

const labelForEvent = (event: BabyEvent): string => {
  if (event.type === "feed_bottle") return `Bottle ${event.details.amount ?? 0}${event.details.unit ?? "ml"}`;
  if (event.type === "feed_breast") return "Breastfeeding";
  if (event.type === "diaper") {
    if (event.details.wet && event.details.dirty) return "Mixed diaper";
    if (event.details.wet) return "Wet diaper";
    if (event.details.dirty) return "Dirty diaper";
    return "Diaper";
  }
  if (event.type === "sleep") return event.endedAt ? "Sleep" : "Sleep in progress";
  if (event.type === "contraction") return "Contraction";
  if (event.type === "note") return "Note";
  return event.type.replace("_", " ");
};

const colorForEvent = (event: BabyEvent): string => {
  if (event.type.startsWith("feed")) return colors.feed;
  if (event.type === "diaper") return colors.diaper;
  if (event.type === "sleep") return colors.sleep;
  if (event.type === "contraction") return colors.hospital;
  return colors.note;
};

const formatEventTime = (event: BabyEvent): string => {
  if (event.endedAt && event.endedAt !== event.startedAt) {
    return `${formatTime(event.startedAt)}-${formatTime(event.endedAt)} (${formatDuration(event.endedAt - event.startedAt)})`;
  }
  return formatTime(event.startedAt);
};

const styles = StyleSheet.create({
  title: {
    color: colors.ink,
    fontSize: 30,
    fontWeight: "900",
  },
  row: {
    alignItems: "flex-start",
    flexDirection: "row",
    gap: 12,
    justifyContent: "space-between",
  },
  eventMain: {
    flex: 1,
    gap: 4,
  },
  eventType: {
    fontSize: 17,
    fontWeight: "900",
    textTransform: "capitalize",
  },
  eventTime: {
    color: colors.muted,
    fontSize: 14,
    fontWeight: "700",
  },
  body: {
    color: colors.muted,
    fontSize: 15,
    lineHeight: 22,
  },
  deleteButton: {
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  deleteText: {
    color: colors.health,
    fontSize: 13,
    fontWeight: "800",
  },
});
