import { useEffect, useMemo, useRef, useState } from "react";
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ActionButton } from "../components/ActionButton";
import { Card } from "../components/Card";
import { Field } from "../components/Field";
import { Message } from "../components/Message";
import { formatDuration, formatTime, minutesBetween } from "../lib/date";
import { analyzeCareTimeline } from "../services/forecast";
import { colors, radii, shadow, typography } from "../styles/theme";
import type { Baby, BabyEvent, CareForecastKind, CareTimelineAnalysis, CareTimelineItem, DailySummary, Household, NewBabyEvent, SleepPrediction } from "../types/baby";

type BabyTab = "overview" | "sleep" | "feeding" | "cleaning" | "notes" | "contractions" | "checklist" | "settings";

type DashboardScreenProps = {
  activeBaby: Baby;
  activeTab: BabyTab;
  currentSleep: BabyEvent | null;
  events: BabyEvent[];
  household: Household | null;
  latestDiaper: BabyEvent | null;
  latestFeed: BabyEvent | null;
  message: string | null;
  onDeleteEvent: (eventId: string) => void;
  onEndSleep: () => void;
  onLogEvent: (event: Omit<NewBabyEvent, "babyId" | "createdBy">) => void;
  onRequestNotifications: () => void;
  onSaveCareStage: (careStage: "prebirth" | "postbirth") => void;
  onSaveFeedingDefaults: (input: { defaultBottleAmount: number; defaultBottleUnit: "ml" | "oz" }) => void;
  onSaveHospitalChecklistItem: (itemId: string, isComplete: boolean) => void;
  onSignOut: () => void;
  onStartSleep: () => void;
  sleepPrediction: SleepPrediction | null;
  summary: DailySummary | null;
};

type ModalKind = "feed" | "diaper" | "note" | "contraction" | null;

export function DashboardScreen({
  activeBaby,
  activeTab,
  currentSleep,
  events,
  household,
  latestDiaper,
  latestFeed,
  message,
  onDeleteEvent,
  onEndSleep,
  onLogEvent,
  onRequestNotifications,
  onSaveCareStage,
  onSaveFeedingDefaults,
  onSaveHospitalChecklistItem,
  onSignOut,
  onStartSleep,
  sleepPrediction,
  summary,
}: DashboardScreenProps) {
  const [modal, setModal] = useState<ModalKind>(null);
  const notes = useMemo(() => events.filter((event) => event.type === "note"), [events]);
  const feeds = useMemo(() => events.filter((event) => event.type === "feed_bottle" || event.type === "feed_breast"), [events]);
  const diapers = useMemo(() => events.filter((event) => event.type === "diaper"), [events]);
  const sleeps = useMemo(() => events.filter((event) => event.type === "sleep"), [events]);
  const contractions = useMemo(() => events.filter((event) => event.type === "contraction"), [events]);
  const timeline = useMemo(() => analyzeCareTimeline(events), [events]);
  const defaultBottleAmount = household?.settings?.feeding?.defaultBottleAmount ?? 90;
  const defaultBottleUnit = household?.settings?.feeding?.defaultBottleUnit ?? "ml";
  const careStage = household?.settings?.careStage ?? "postbirth";

  return (
    <>
      <BabyHeader
        activeBaby={activeBaby}
        activeTab={activeTab}
        currentSleep={currentSleep}
        latestDiaper={latestDiaper}
        latestFeed={latestFeed}
        sleepPrediction={sleepPrediction}
      />

      {activeTab === "overview" ? (
        <OverviewTab
          currentSleep={currentSleep}
          events={events}
          onEndSleep={onEndSleep}
          onOpenModal={setModal}
          onStartSleep={onStartSleep}
          summary={summary}
        />
      ) : null}

      {activeTab === "sleep" ? (
        <SleepTab
          currentSleep={currentSleep}
          onEndSleep={onEndSleep}
          onStartSleep={onStartSleep}
          sleepPrediction={sleepPrediction}
          sleeps={sleeps}
          summary={summary}
          timeline={timeline}
        />
      ) : null}

      {activeTab === "feeding" ? (
        <FeedingTab feeds={feeds} latestFeed={latestFeed} onOpenModal={setModal} summary={summary} timeline={timeline} />
      ) : null}

      {activeTab === "cleaning" ? (
        <CleaningTab diapers={diapers} latestDiaper={latestDiaper} onOpenModal={setModal} summary={summary} timeline={timeline} />
      ) : null}

      {activeTab === "notes" ? (
        <NotesTab events={notes} onDeleteEvent={onDeleteEvent} onOpenModal={setModal} />
      ) : null}

      {activeTab === "contractions" ? (
        <ContractionsTab contractions={contractions} onLogEvent={onLogEvent} onOpenModal={setModal} />
      ) : null}

      {activeTab === "checklist" ? (
        <HospitalChecklistTab
          checklist={household?.settings?.hospitalChecklist ?? {}}
          onToggleItem={onSaveHospitalChecklistItem}
        />
      ) : null}

      {activeTab === "settings" ? (
        <SettingsTab
          careStage={careStage}
          household={household}
          onOpenContraction={() => setModal("contraction")}
          onRequestNotifications={onRequestNotifications}
          onSaveCareStage={onSaveCareStage}
          onSaveFeedingDefaults={onSaveFeedingDefaults}
          onSignOut={onSignOut}
          defaultBottleAmount={defaultBottleAmount}
          defaultBottleUnit={defaultBottleUnit}
        />
      ) : null}

      <Message text={message} />
      <QuickLogModal
        defaultBottleAmount={defaultBottleAmount}
        defaultBottleUnit={defaultBottleUnit}
        kind={modal}
        onClose={() => setModal(null)}
        onLogEvent={onLogEvent}
      />
    </>
  );
}

function BabyHeader({
  activeBaby,
  activeTab,
  currentSleep,
  latestDiaper,
  latestFeed,
  sleepPrediction,
}: {
  activeBaby: Baby;
  activeTab: BabyTab;
  currentSleep: BabyEvent | null;
  latestDiaper: BabyEvent | null;
  latestFeed: BabyEvent | null;
  sleepPrediction: SleepPrediction | null;
}) {
  const feedMinutes = minutesBetween(latestFeed?.startedAt);
  const diaperMinutes = minutesBetween(latestDiaper?.startedAt);
  const isPrebirthTab = activeTab === "contractions" || activeTab === "checklist";
  const status = currentSleep
    ? `Sleeping ${formatDuration(Date.now() - currentSleep.startedAt)}`
    : [
        feedMinutes === null ? "No feed yet" : `Fed ${formatDuration(feedMinutes * 60000)} ago`,
        diaperMinutes === null ? "No diaper yet" : `Diaper ${formatDuration(diaperMinutes * 60000)} ago`,
      ].join(" · ");

  const displayStatus = isPrebirthTab ? "Prebirth mode · contractions and hospital readiness" : status;
  const pageTitle: Record<BabyTab, string> = {
    overview: "Overview",
    sleep: "Sleep",
    feeding: "Feeding",
    cleaning: "Diapers",
    notes: "Notes",
    contractions: "Contractions",
    checklist: "Hospital checklist",
    settings: "Settings",
  };

  if (activeTab === "overview") {
    return (
      <View style={styles.headerShell}>
        <View style={styles.mastheadRow}>
          <Text style={styles.mastheadTitle}>Tiny Days</Text>
          <View style={styles.householdMark}>
            <MaterialCommunityIcons name="account-multiple-outline" size={20} color={colors.ink} />
          </View>
        </View>
        <View style={styles.overviewHero}>
          <Image source={require("../../assets/tiny-days-icon.png")} style={styles.heroIllustration} />
          <View style={styles.overviewHeroCopy}>
            <Text style={styles.overviewBabyName}>{activeBaby.name}</Text>
            <Text style={styles.overviewStatus}>{status}</Text>
            <Text style={styles.overviewTagline}>{currentSleep ? "Resting beautifully." : "Everything at a glance."}</Text>
          </View>
          <MaterialCommunityIcons name="sprout-outline" size={42} color={colors.diaper} style={styles.heroLeaf} />
        </View>
        {sleepPrediction ? (
          <View style={styles.nextSleepCard}>
            <View style={styles.nextSleepIcon}>
              <MaterialCommunityIcons name="clock-outline" size={21} color={colors.ink} />
            </View>
            <View style={styles.nextSleepCopy}>
              <Text style={styles.nextSleepLabel}>Next sleep window</Text>
              <Text style={styles.nextSleepTime}>
                {formatTime(sleepPrediction.earliestAt)}–{formatTime(sleepPrediction.latestAt)}
              </Text>
            </View>
            <MaterialCommunityIcons name="weather-night" size={24} color={colors.sleep} />
          </View>
        ) : null}
      </View>
    );
  }

  return (
    <View style={styles.headerShell}>
      <View style={styles.mastheadRow}>
        <Text style={styles.mastheadTitle}>Tiny Days</Text>
        <View style={styles.householdMark}>
          <Text style={styles.householdInitial}>{activeBaby.name.slice(0, 1).toUpperCase()}</Text>
        </View>
      </View>
      <View style={styles.pageHeading}>
        <Text style={styles.kicker}>{activeBaby.name}</Text>
        <Text style={styles.title}>{pageTitle[activeTab]}</Text>
        <Text numberOfLines={2} style={styles.pageStatus}>{displayStatus}</Text>
      </View>
    </View>
  );
}

function OverviewTab({
  currentSleep,
  events,
  onEndSleep,
  onOpenModal,
  onStartSleep,
  summary,
}: {
  currentSleep: BabyEvent | null;
  events: BabyEvent[];
  onEndSleep: () => void;
  onOpenModal: (kind: ModalKind) => void;
  onStartSleep: () => void;
  summary: DailySummary | null;
}) {
  return (
    <>
      <View style={styles.quickActionRow}>
        <ActionTile icon="baby-bottle-outline" label="Feed" tone="feed" onPress={() => onOpenModal("feed")} />
        <ActionTile icon="water-outline" label="Diaper" tone="diaper" onPress={() => onOpenModal("diaper")} />
        <ActionTile
          icon={currentSleep ? "weather-sunset-up" : "moon-waning-crescent"}
          label={currentSleep ? "End sleep" : "Start sleep"}
          tone="sleep"
          onPress={currentSleep ? onEndSleep : onStartSleep}
        />
        <ActionTile icon="notebook-plus-outline" label="Note" tone="note" onPress={() => onOpenModal("note")} />
      </View>
      <MetricGrid summary={summary} />
      <RecentEvents events={events.slice(0, 5)} />
    </>
  );
}

function SleepTab({
  currentSleep,
  onEndSleep,
  onStartSleep,
  sleepPrediction,
  sleeps,
  summary,
  timeline,
}: {
  currentSleep: BabyEvent | null;
  onEndSleep: () => void;
  onStartSleep: () => void;
  sleepPrediction: SleepPrediction | null;
  sleeps: BabyEvent[];
  summary: DailySummary | null;
  timeline: CareTimelineAnalysis;
}) {
  return (
    <>
      <Card tone="elevated">
        <SectionHeader icon="moon-waning-crescent" title={currentSleep ? "Sleep in progress" : "Sleep rhythm"} eyebrow="Rest" />
        <Text style={styles.displayLine}>
          {currentSleep ? formatDuration(Date.now() - currentSleep.startedAt) : formatDuration((summary?.sleepMinutes ?? 0) * 60000)}
        </Text>
        <Text style={styles.body}>{currentSleep ? `Started at ${formatTime(currentSleep.startedAt)}` : "Total sleep logged today."}</Text>
        <ActionButton label={currentSleep ? "End sleep" : "Start sleep"} onPress={currentSleep ? onEndSleep : onStartSleep} tone="sleep" />
      </Card>
      {sleepPrediction ? (
        <InsightCard
          icon="star-four-points-outline"
          title="Next sleep window"
          body={`${formatTime(sleepPrediction.earliestAt)}-${formatTime(sleepPrediction.latestAt)} · ${sleepPrediction.reason}`}
        />
      ) : null}
      <DomainForecast kind="sleep" timeline={timeline} />
      <EventList empty="No sleep sessions yet." events={sleeps.slice(0, 8)} />
    </>
  );
}

function FeedingTab({
  feeds,
  latestFeed,
  onOpenModal,
  summary,
  timeline,
}: {
  feeds: BabyEvent[];
  latestFeed: BabyEvent | null;
  onOpenModal: (kind: ModalKind) => void;
  summary: DailySummary | null;
  timeline: CareTimelineAnalysis;
}) {
  return (
    <>
      <Card tone="elevated">
        <SectionHeader icon="baby-bottle-outline" title="Feeding" eyebrow="Nourish" />
        <View style={styles.duoRow}>
          <MiniStat label="Feeds" value={`${summary?.feedCount ?? 0}`} />
          <MiniStat label="Bottle" value={`${Math.round(summary?.bottleMl ?? 0)} ml`} />
        </View>
        <Text style={styles.body}>{latestFeed ? `Last feed at ${formatTime(latestFeed.startedAt)}` : "No feeding logged yet today."}</Text>
        <ActionButton label="Log feed" onPress={() => onOpenModal("feed")} tone="feed" />
      </Card>
      <DomainForecast kind="feed" timeline={timeline} />
      <EventList empty="No feeds yet." events={feeds.slice(0, 10)} />
    </>
  );
}

function CleaningTab({
  diapers,
  latestDiaper,
  onOpenModal,
  summary,
  timeline,
}: {
  diapers: BabyEvent[];
  latestDiaper: BabyEvent | null;
  onOpenModal: (kind: ModalKind) => void;
  summary: DailySummary | null;
  timeline: CareTimelineAnalysis;
}) {
  return (
    <>
      <Card tone="elevated">
        <SectionHeader icon="water-outline" title="Diapers" eyebrow="Care" />
        <View style={styles.duoRow}>
          <MiniStat label="Wet" value={`${summary?.wetDiapers ?? 0}`} />
          <MiniStat label="Dirty" value={`${summary?.dirtyDiapers ?? 0}`} />
        </View>
        <Text style={styles.body}>{latestDiaper ? `Last diaper at ${formatTime(latestDiaper.startedAt)}` : "No diaper logged yet today."}</Text>
        <ActionButton label="Log diaper" onPress={() => onOpenModal("diaper")} tone="diaper" />
      </Card>
      <DomainForecast kind="clean" timeline={timeline} />
      <EventList empty="No diapers yet." events={diapers.slice(0, 10)} />
    </>
  );
}

function NotesTab({
  events,
  onDeleteEvent,
  onOpenModal,
}: {
  events: BabyEvent[];
  onDeleteEvent: (eventId: string) => void;
  onOpenModal: (kind: ModalKind) => void;
}) {
  return (
    <>
      <Card tone="elevated">
        <SectionHeader icon="notebook-outline" title="Notes" eyebrow="Memory" />
        <Text style={styles.body}>A calmer place for handoffs, symptoms, questions, and the little details you want preserved.</Text>
        <ActionButton label="Add note" onPress={() => onOpenModal("note")} tone="light" />
      </Card>
      <EventList empty="No notes yet." events={events} onDeleteEvent={onDeleteEvent} />
    </>
  );
}

const HOSPITAL_CHECKLIST = [
  { id: "birth-plan", label: "Birth plan", icon: "file-document-outline" },
  { id: "insurance-id", label: "Insurance and ID", icon: "card-account-details-outline" },
  { id: "phone-chargers", label: "Phone chargers", icon: "cellphone-charging" },
  { id: "parent-clothes", label: "Parent clothes", icon: "hanger" },
  { id: "baby-going-home", label: "Baby going-home outfit", icon: "tshirt-crew-outline" },
  { id: "car-seat", label: "Car seat installed", icon: "car-child-seat" },
  { id: "snacks-water", label: "Snacks and water bottle", icon: "food-apple-outline" },
  { id: "toiletries", label: "Toiletries", icon: "toothbrush-paste" },
] as const;

function ContractionsTab({
  contractions,
  onLogEvent,
  onOpenModal,
}: {
  contractions: BabyEvent[];
  onLogEvent: (event: Omit<NewBabyEvent, "babyId" | "createdBy">) => void;
  onOpenModal: (kind: ModalKind) => void;
}) {
  const [holdStartedAt, setHoldStartedAt] = useState<number | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [pendingContraction, setPendingContraction] = useState<{ startedAt: number; endedAt: number; durationSeconds: number } | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recent = contractions.slice(0, 8);
  const latest = recent[0];
  const lastHour = contractions.filter((event) => Date.now() - event.startedAt <= 60 * 60 * 1000);
  const averageDuration = lastHour.length
    ? Math.round(
        lastHour.reduce((total, event) => {
          const duration = typeof event.details.durationSeconds === "number"
            ? event.details.durationSeconds
            : event.endedAt
              ? Math.round((event.endedAt - event.startedAt) / 1000)
              : 0;
          return total + duration;
        }, 0) / lastHour.length,
      )
    : 0;
  const spacingMinutes =
    recent.length >= 2 ? Math.round((recent[0].startedAt - recent[1].startedAt) / 60000) : null;
  const hospitalSignal = lastHour.length >= 6 && spacingMinutes !== null && spacingMinutes <= 5 && averageDuration >= 60;
  const watchSignal = lastHour.length >= 3 || (spacingMinutes !== null && spacingMinutes <= 8);
  const hospitalStatus = hospitalSignal ? "Call / go in" : watchSignal ? "Watch closely" : "Early tracking";
  const hospitalBody = hospitalSignal
    ? "Your recent pattern is close to the common 5-1-1 hospital rule. Follow your clinician's instructions."
    : watchSignal
      ? "Contractions are building. Keep timing each one and watch spacing over the next hour."
      : "Start timing each contraction so Tiny Days can see the pattern clearly.";

  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  const startHold = () => {
    const startedAt = Date.now();
    setPendingContraction(null);
    setHoldStartedAt(startedAt);
    setElapsedSeconds(0);
    if (intervalRef.current) clearInterval(intervalRef.current);
    intervalRef.current = setInterval(() => {
      setElapsedSeconds(Math.max(1, Math.round((Date.now() - startedAt) / 1000)));
    }, 250);
  };

  const endHold = () => {
    if (!holdStartedAt) return;
    const endedAt = Date.now();
    if (intervalRef.current) clearInterval(intervalRef.current);
    intervalRef.current = null;
    const durationSeconds = Math.max(1, Math.round((endedAt - holdStartedAt) / 1000));
    setHoldStartedAt(null);
    setElapsedSeconds(durationSeconds);
    setPendingContraction({ startedAt: holdStartedAt, endedAt, durationSeconds });
  };

  const confirmHold = () => {
    if (!pendingContraction) return;
    onLogEvent({
      type: "contraction",
      startedAt: pendingContraction.startedAt,
      endedAt: pendingContraction.endedAt,
      details: { durationSeconds: pendingContraction.durationSeconds, intensity: "moderate", sessionId: "default" },
      source: "timer",
      note: "Logged with press-and-hold timer.",
    });
    setPendingContraction(null);
    setElapsedSeconds(0);
  };

  return (
    <>
      <View style={styles.prebirthHero}>
        <View style={styles.prebirthGlow} />
        <Text style={styles.heroEyebrow}>Hospital status</Text>
        <Text style={styles.laborHeroTitle}>{hospitalStatus}</Text>
        <Text style={styles.laborHeroBody}>{hospitalBody}</Text>
        <View style={styles.laborStatusGrid}>
          <View style={styles.laborStatusPill}>
            <Text style={styles.laborStatusValue}>{lastHour.length}</Text>
            <Text style={styles.laborStatusLabel}>Last hour</Text>
          </View>
          <View style={styles.laborStatusPill}>
            <Text style={styles.laborStatusValue}>{spacingMinutes === null ? "--" : `${spacingMinutes}m`}</Text>
            <Text style={styles.laborStatusLabel}>Spacing</Text>
          </View>
          <View style={styles.laborStatusPill}>
            <Text style={styles.laborStatusValue}>{averageDuration ? `${averageDuration}s` : "--"}</Text>
            <Text style={styles.laborStatusLabel}>Avg length</Text>
          </View>
        </View>
      </View>
      <Card tone="elevated">
        <SectionHeader icon="gesture-tap-hold" title="Easy contraction log" eyebrow="Press and hold" />
        <Text style={styles.body}>Hold the button when a contraction starts. Release when it ends. Tiny Days will ask you to confirm before saving.</Text>
        <Pressable
          onPressIn={startHold}
          onPressOut={endHold}
          style={({ pressed }) => [styles.holdButton, (pressed || Boolean(holdStartedAt)) && styles.holdButtonActive]}
        >
          <View style={styles.holdIconRing}>
            <MaterialCommunityIcons name={holdStartedAt ? "timer-sand" : "gesture-tap-hold"} size={34} color={colors.paper} />
          </View>
          <Text style={styles.holdTimer}>{formatHoldSeconds(holdStartedAt ? elapsedSeconds : pendingContraction?.durationSeconds ?? 0)}</Text>
          <Text style={styles.holdLabel}>{holdStartedAt ? "Release when it ends" : "Press and hold"}</Text>
        </Pressable>
        {pendingContraction ? (
          <View style={styles.confirmCard}>
            <Text style={styles.confirmTitle}>Was that correct?</Text>
            <Text style={styles.body}>
              Started {formatTime(pendingContraction.startedAt)} and lasted {formatHoldSeconds(pendingContraction.durationSeconds)}.
            </Text>
            <View style={styles.confirmActions}>
              <ActionButton label="Count it" onPress={confirmHold} tone="hospital" />
              <ActionButton label="Try again" onPress={() => setPendingContraction(null)} tone="light" />
            </View>
          </View>
        ) : null}
        <Pressable onPress={() => onOpenModal("contraction")} style={({ pressed }) => [styles.manualButton, pressed && styles.pressed]}>
          <MaterialCommunityIcons name="pencil-outline" size={18} color={colors.hospital} />
          <Text style={styles.manualButtonText}>Manually log contraction</Text>
        </Pressable>
      </Card>
      <RecentContractions contractions={recent} latest={latest} />
    </>
  );
}

function RecentContractions({
  contractions,
  latest,
}: {
  contractions: BabyEvent[];
  latest: BabyEvent | undefined;
}) {
  return (
    <Card>
      <SectionHeader icon="history" title="Recent contractions" eyebrow={latest ? `Latest ${formatTime(latest.startedAt)}` : "No history yet"} />
      <EventList empty="No contractions logged yet." events={contractions} compact />
    </Card>
  );
}

function HospitalChecklistTab({
  checklist,
  onToggleItem,
}: {
  checklist: Record<string, boolean>;
  onToggleItem: (itemId: string, isComplete: boolean) => void;
}) {
  const completeCount = HOSPITAL_CHECKLIST.filter((item) => checklist[item.id]).length;
  const percent = Math.round((completeCount / HOSPITAL_CHECKLIST.length) * 100);

  return (
    <>
      <Card tone="elevated">
        <SectionHeader icon="clipboard-check-outline" title="Hospital checklist" eyebrow="Prebirth" />
        <Text style={styles.displayLine}>{percent}%</Text>
        <Text style={styles.body}>{completeCount} of {HOSPITAL_CHECKLIST.length} essentials ready.</Text>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${percent}%` }]} />
        </View>
      </Card>
      <View style={styles.checklist}>
        {HOSPITAL_CHECKLIST.map((item) => {
          const isComplete = Boolean(checklist[item.id]);
          return (
            <Pressable
              key={item.id}
              onPress={() => onToggleItem(item.id, !isComplete)}
              style={({ pressed }) => [styles.checkItem, isComplete && styles.checkItemDone, pressed && styles.pressed]}
            >
              <View style={[styles.checkIcon, isComplete && styles.checkIconDone]}>
                <MaterialCommunityIcons
                  name={isComplete ? "check" : item.icon}
                  size={21}
                  color={isComplete ? colors.paper : colors.ink}
                />
              </View>
              <Text style={[styles.checkLabel, isComplete && styles.checkLabelDone]}>{item.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </>
  );
}

function SettingsTab({
  careStage,
  defaultBottleAmount,
  defaultBottleUnit,
  household,
  onOpenContraction,
  onRequestNotifications,
  onSaveCareStage,
  onSaveFeedingDefaults,
  onSignOut,
}: {
  careStage: "prebirth" | "postbirth";
  defaultBottleAmount: number;
  defaultBottleUnit: "ml" | "oz";
  household: Household | null;
  onOpenContraction: () => void;
  onRequestNotifications: () => void;
  onSaveCareStage: (careStage: "prebirth" | "postbirth") => void;
  onSaveFeedingDefaults: (input: { defaultBottleAmount: number; defaultBottleUnit: "ml" | "oz" }) => void;
  onSignOut: () => void;
}) {
  const [amount, setAmount] = useState(String(defaultBottleAmount));
  const [unit, setUnit] = useState<"ml" | "oz">(defaultBottleUnit);

  return (
    <>
      <Card tone="elevated">
        <SectionHeader icon="home-heart" title={household?.name ?? "Household"} eyebrow="Settings" />
        <View style={styles.stageSwitch}>
          <Pressable
            onPress={() => onSaveCareStage("prebirth")}
            style={[styles.stageOption, careStage === "prebirth" && styles.stageOptionActive]}
          >
            <MaterialCommunityIcons name="timer-outline" size={20} color={careStage === "prebirth" ? colors.paper : colors.ink} />
            <Text style={[styles.stageOptionText, careStage === "prebirth" && styles.stageOptionTextActive]}>Prebirth</Text>
          </Pressable>
          <Pressable
            onPress={() => onSaveCareStage("postbirth")}
            style={[styles.stageOption, careStage === "postbirth" && styles.stageOptionActive]}
          >
            <MaterialCommunityIcons name="view-dashboard-outline" size={20} color={careStage === "postbirth" ? colors.paper : colors.ink} />
            <Text style={[styles.stageOptionText, careStage === "postbirth" && styles.stageOptionTextActive]}>Postbirth</Text>
          </Pressable>
        </View>
        <View style={styles.settingRow}>
          <Text style={styles.settingLabel}>Invite code</Text>
          <Text style={styles.settingValue}>{household?.inviteCode ?? "Loading"}</Text>
        </View>
        <View style={styles.settingRow}>
          <Text style={styles.settingLabel}>Members</Text>
          <Text style={styles.settingValue}>{household?.memberIds.length ?? 0}</Text>
        </View>
      </Card>
      <Card tone="elevated">
        <SectionHeader icon="baby-bottle-outline" title="Feeding defaults" eyebrow="Preference" />
        <Text style={styles.body}>Used as the starter value when logging bottle feeds.</Text>
        <Field label="Default bottle amount" keyboardType="numeric" value={amount} onChangeText={setAmount} placeholder="90" />
        <View style={styles.unitToggle}>
          <Pressable onPress={() => setUnit("ml")} style={[styles.unitOption, unit === "ml" && styles.unitOptionActive]}>
            <Text style={[styles.unitOptionText, unit === "ml" && styles.unitOptionTextActive]}>ml</Text>
          </Pressable>
          <Pressable onPress={() => setUnit("oz")} style={[styles.unitOption, unit === "oz" && styles.unitOptionActive]}>
            <Text style={[styles.unitOptionText, unit === "oz" && styles.unitOptionTextActive]}>oz</Text>
          </Pressable>
        </View>
        <ActionButton
          label="Save feeding default"
          onPress={() => onSaveFeedingDefaults({ defaultBottleAmount: Number(amount) || 0, defaultBottleUnit: unit })}
        />
      </Card>
      <View style={styles.quickGrid}>
        <ActionTile icon="bell-outline" label="Notifications" tone="note" onPress={onRequestNotifications} />
        <ActionTile icon="timer-outline" label="Contraction" tone="hospital" onPress={onOpenContraction} />
      </View>
      <ActionButton label="Sign out" onPress={onSignOut} tone="light" />
    </>
  );
}

function DomainForecast({ kind, timeline }: { kind: CareForecastKind; timeline: CareTimelineAnalysis }) {
  const history = timeline.history.filter((item) => item.kind === kind);
  const forecast = timeline.forecast.filter((item) => item.kind === kind);
  const next = forecast[0];
  const stat =
    kind === "feed"
      ? timeline.stats.averageFeedIntervalMinutes
      : kind === "clean"
        ? timeline.stats.averageCleanIntervalMinutes
        : timeline.stats.averageWakeWindowMinutes;
  return (
    <Card tone="warm">
      <SectionHeader eyebrow="Pattern" icon="chart-timeline-variant" title={`${kindLabel(kind)} forecast`} />
      <Text style={styles.body}>
        {next
          ? `Next likely ${kindLabel(kind).toLowerCase()} around ${formatTime(next.startedAt)}. ${next.reason ?? ""}`
          : `More ${kindLabel(kind).toLowerCase()} logs will make this forecast useful.`}
      </Text>
      <Text style={styles.patternMeta}>
        Last 24h: {history.length} · Average interval: {stat ? `${stat}m` : "learning"}
      </Text>
      <CareTimelineVisual compact kindFilter={kind} timeline={timeline} />
    </Card>
  );
}

function CareTimelineVisual({
  compact = false,
  kindFilter,
  timeline,
}: {
  compact?: boolean;
  kindFilter?: CareForecastKind;
  timeline: CareTimelineAnalysis;
}) {
  const start = timeline.pastStartAt;
  const end = timeline.futureEndAt;
  const now = timeline.generatedAt;
  const items = [...timeline.history, ...timeline.forecast].filter((item) => !kindFilter || item.kind === kindFilter);
  const width = compact ? 720 : 980;
  const laneHeight = compact ? 30 : 38;
  const lanes: CareForecastKind[] = kindFilter ? [kindFilter] : ["feed", "sleep", "clean"];
  const total = end - start;
  const nowLeft = ((now - start) / total) * width;

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
      <View style={[styles.timelineCanvas, { height: lanes.length * laneHeight + 38, width }]}>
        <View style={[styles.nowLine, { left: nowLeft }]} />
        <Text style={[styles.nowLabel, { left: Math.max(0, nowLeft - 18) }]}>now</Text>
        <View style={styles.timelineLabels}>
          <Text style={styles.timelineEdgeLabel}>-24h</Text>
          <Text style={styles.timelineEdgeLabel}>+24h</Text>
        </View>
        {lanes.map((lane, laneIndex) => (
          <View key={lane} style={[styles.timelineLane, { top: 28 + laneIndex * laneHeight }]}>
            <Text style={styles.laneLabel}>{kindLabel(lane)}</Text>
            <View style={styles.laneTrack} />
            {items
              .filter((item) => item.kind === lane)
              .map((item) => {
                const left = Math.max(72, ((item.startedAt - start) / total) * width);
                const rawWidth = (((item.endedAt ?? item.startedAt + 20 * 60000) - item.startedAt) / total) * width;
                const blockWidth = Math.max(item.source === "forecast" ? 34 : 18, rawWidth);
                return (
                  <View
                    key={item.id}
                    style={[
                      styles.timelineItem,
                      {
                        backgroundColor: item.source === "forecast" ? "transparent" : kindColor(item.kind),
                        borderColor: kindColor(item.kind),
                        borderStyle: item.source === "forecast" ? "dashed" : "solid",
                        left,
                        width: blockWidth,
                      },
                    ]}
                  />
                );
              })}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

function MetricGrid({ summary }: { summary: DailySummary | null }) {
  return (
    <View style={styles.metricsGrid}>
      <MetricCard icon="baby-bottle-outline" label="Feeds" value={`${summary?.feedCount ?? 0}`} color={colors.feed} />
      <MetricCard icon="water-outline" label="Wet" value={`${summary?.wetDiapers ?? 0}`} color={colors.diaper} />
      <MetricCard icon="emoticon-poop-outline" label="Dirty" value={`${summary?.dirtyDiapers ?? 0}`} color={colors.hospital} />
      <MetricCard icon="moon-waning-crescent" label="Sleep" value={formatDuration((summary?.sleepMinutes ?? 0) * 60000)} color={colors.sleep} isLast />
    </View>
  );
}

function MetricCard({
  color,
  icon,
  isLast = false,
  label,
  value,
}: {
  color: string;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  isLast?: boolean;
  label: string;
  value: string;
}) {
  return (
    <View style={[styles.metricCard, !isLast && styles.metricCardDivider]}>
      <MaterialCommunityIcons name={icon} size={18} color={color} />
      <Text adjustsFontSizeToFit minimumFontScale={0.72} numberOfLines={1} style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.miniStat}>
      <Text style={styles.miniValue}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

function ActionTile({
  icon,
  label,
  onPress,
  tone,
}: {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  label: string;
  onPress: () => void;
  tone: "feed" | "diaper" | "sleep" | "note" | "hospital";
}) {
  const palette = {
    feed: [colors.feed, colors.feedSoft],
    diaper: [colors.diaper, colors.diaperSoft],
    sleep: [colors.sleep, colors.sleepSoft],
    note: [colors.note, colors.noteSoft],
    hospital: [colors.hospital, colors.hospitalSoft],
  }[tone];
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.actionTile, pressed && styles.pressed]}>
      <View style={[styles.actionIcon, { backgroundColor: palette[1] }]}>
        <MaterialCommunityIcons name={icon} size={21} color={palette[0]} />
      </View>
      <Text style={styles.actionLabel}>{label}</Text>
    </Pressable>
  );
}

function SectionHeader({
  eyebrow,
  icon,
  title,
}: {
  eyebrow: string;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  title: string;
}) {
  return (
    <View style={styles.sectionHeader}>
      <View style={styles.sectionIcon}>
        <MaterialCommunityIcons name={icon} size={20} color={colors.ink} />
      </View>
      <View>
        <Text style={styles.sectionEyebrow}>{eyebrow}</Text>
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
    </View>
  );
}

function InsightCard({ body, icon, title }: { body: string; icon: keyof typeof MaterialCommunityIcons.glyphMap; title: string }) {
  return (
    <Card tone="warm">
      <SectionHeader eyebrow="Insight" icon={icon} title={title} />
      <Text style={styles.body}>{body}</Text>
    </Card>
  );
}

function RecentEvents({ events }: { events: BabyEvent[] }) {
  return (
    <Card>
      <SectionHeader eyebrow="Today" icon="history" title="Recent care" />
      <EventList empty="No care events yet." events={events} compact />
    </Card>
  );
}

function EventList({
  compact = false,
  empty,
  events,
  onDeleteEvent,
}: {
  compact?: boolean;
  empty: string;
  events: BabyEvent[];
  onDeleteEvent?: (eventId: string) => void;
}) {
  if (events.length === 0) {
    return <Text style={styles.body}>{empty}</Text>;
  }
  return (
    <View style={styles.eventList}>
      {events.map((event, index) => (
        <View key={event.id} style={[styles.eventRow, index > 0 && styles.eventRowBorder]}>
          <View style={[styles.eventIcon, { backgroundColor: eventSoftColor(event) }]}>
            <MaterialCommunityIcons name={eventIcon(event)} size={18} color={eventColor(event)} />
          </View>
          <View style={styles.eventCopy}>
            <Text style={styles.eventTitle}>{eventTitle(event)}</Text>
            <Text style={styles.eventMeta}>{formatEventTime(event)}</Text>
            {!compact && event.note ? <Text style={styles.body}>{event.note}</Text> : null}
          </View>
          {onDeleteEvent ? (
            <Pressable onPress={() => onDeleteEvent(event.id)} style={styles.deleteButton}>
              <MaterialCommunityIcons name="trash-can-outline" size={18} color={colors.health} />
            </Pressable>
          ) : compact ? <MaterialCommunityIcons name="chevron-right" size={19} color={colors.softText} /> : null}
        </View>
      ))}
    </View>
  );
}

function QuickLogModal({
  defaultBottleAmount,
  defaultBottleUnit,
  kind,
  onClose,
  onLogEvent,
}: {
  defaultBottleAmount: number;
  defaultBottleUnit: "ml" | "oz";
  kind: ModalKind;
  onClose: () => void;
  onLogEvent: (event: Omit<NewBabyEvent, "babyId" | "createdBy">) => void;
}) {
  const [amount, setAmount] = useState(String(defaultBottleAmount || ""));
  const [note, setNote] = useState("");
  const insets = useSafeAreaInsets();
  if (!kind) return null;

  const amountStep = defaultBottleUnit === "ml" ? 10 : 0.5;
  const adjustAmount = (direction: -1 | 1) => {
    const parsed = Number(amount);
    const current = Number.isFinite(parsed) && parsed > 0 ? parsed : defaultBottleAmount || amountStep;
    const next = Math.max(amountStep, current + direction * amountStep);
    setAmount(String(Number(next.toFixed(defaultBottleUnit === "ml" ? 0 : 1))));
  };

  const save = (event: Omit<NewBabyEvent, "babyId" | "createdBy">) => {
    onLogEvent(event);
    setAmount(String(defaultBottleAmount || ""));
    setNote("");
    onClose();
  };

  return (
    <Modal animationType="slide" transparent visible onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <View style={[styles.modalCard, { paddingBottom: 16 + insets.bottom }]}>
          <View style={styles.sheetHandle} />
          <View style={styles.sheetHeader}>
            <View style={styles.sheetTitleCopy}>
              <Text style={styles.sheetEyebrow}>Quick log</Text>
              <Text style={styles.sheetTitle}>{modalTitle(kind)}</Text>
            </View>
            <View style={styles.sheetIcon}>
              <MaterialCommunityIcons name={modalIcon(kind)} size={24} color={colors.ink} />
            </View>
          </View>
          {kind === "feed" ? (
            <>
              <Text style={styles.stepperLabel}>Bottle amount</Text>
              <View style={styles.feedStepper}>
                <View style={[styles.stepperKindIcon, { backgroundColor: colors.feedSoft }]}>
                  <MaterialCommunityIcons name="baby-bottle-outline" size={27} color={colors.feed} />
                </View>
                <AmountStepButton accessibilityLabel={`Decrease by ${amountStep} ${defaultBottleUnit}`} icon="minus" onPress={() => adjustAmount(-1)} />
                <View style={styles.amountReadout}>
                  <Text style={styles.amountValue}>{Number(amount) || defaultBottleAmount || 0}</Text>
                  <Text style={styles.amountUnit}>{defaultBottleUnit}</Text>
                </View>
                <AmountStepButton accessibilityLabel={`Increase by ${amountStep} ${defaultBottleUnit}`} icon="plus" onPress={() => adjustAmount(1)} />
              </View>
              <Field label="Note (optional)" value={note} onChangeText={setNote} placeholder="Add a note…" />
              <ActionButton
                label="Log bottle"
                onPress={() =>
                  save({
                    type: "feed_bottle",
                    startedAt: Date.now(),
                    endedAt: Date.now(),
                    details: { amount: Number(amount) || defaultBottleAmount || 0, unit: defaultBottleUnit, milkType: "breast_milk" },
                    source: "manual",
                    note,
                  })
                }
                tone="feed"
              />
              <ActionButton
                label="Log breastfeeding"
                onPress={() =>
                  save({
                    type: "feed_breast",
                    startedAt: Date.now(),
                    endedAt: Date.now(),
                    details: { leftDurationSeconds: 0, rightDurationSeconds: 0, switches: [] },
                    source: "manual",
                    note,
                  })
                }
                tone="light"
              />
            </>
          ) : null}
          {kind === "diaper" ? (
            <>
              <Field label="Note (optional)" value={note} onChangeText={setNote} placeholder="Add a note…" />
              <View style={styles.quickGrid}>
                <ActionButton label="Wet" onPress={() => save({ type: "diaper", startedAt: Date.now(), endedAt: Date.now(), details: { wet: true, dirty: false }, source: "manual", note })} tone="diaper" />
                <ActionButton label="Dirty" onPress={() => save({ type: "diaper", startedAt: Date.now(), endedAt: Date.now(), details: { wet: false, dirty: true }, source: "manual", note })} tone="diaper" />
                <ActionButton label="Mixed" onPress={() => save({ type: "diaper", startedAt: Date.now(), endedAt: Date.now(), details: { wet: true, dirty: true }, source: "manual", note })} tone="diaper" />
              </View>
            </>
          ) : null}
          {kind === "note" ? (
            <>
              <Field label="Note" value={note} onChangeText={setNote} placeholder="What should everyone know?" />
              <ActionButton label="Save note" onPress={() => save({ type: "note", startedAt: Date.now(), endedAt: Date.now(), details: {}, source: "manual", note })} />
            </>
          ) : null}
          {kind === "contraction" ? (
            <>
              <Field label="Duration seconds" keyboardType="numeric" value={amount} onChangeText={setAmount} placeholder="60" />
              <Field label="Note (optional)" value={note} onChangeText={setNote} placeholder="Add a note…" />
              <ActionButton
                label="Log contraction"
                onPress={() =>
                  save({
                    type: "contraction",
                    startedAt: Date.now() - (Number(amount) || 60) * 1000,
                    endedAt: Date.now(),
                    details: { durationSeconds: Number(amount) || 60, intensity: "moderate", sessionId: "default" },
                    source: "manual",
                    note,
                  })
                }
                tone="hospital"
              />
            </>
          ) : null}
          <Pressable accessibilityRole="button" onPress={onClose} style={({ pressed }) => [styles.cancelButton, pressed && styles.pressed]}>
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

function AmountStepButton({
  accessibilityLabel,
  icon,
  onPress,
}: {
  accessibilityLabel: string;
  icon: "minus" | "plus";
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      hitSlop={8}
      onPress={onPress}
      style={({ pressed }) => [styles.stepperButton, pressed && styles.pressed]}
    >
      <MaterialCommunityIcons name={icon} size={22} color={colors.ink} />
    </Pressable>
  );
}

const modalTitle = (kind: Exclude<ModalKind, null>) =>
  ({ feed: "Log feed", diaper: "Log diaper", note: "Add note", contraction: "Log contraction" })[kind];

const modalIcon = (kind: Exclude<ModalKind, null>): keyof typeof MaterialCommunityIcons.glyphMap =>
  ({
    feed: "baby-bottle-outline",
    diaper: "water-outline",
    note: "notebook-plus-outline",
    contraction: "timer-outline",
  })[kind] as keyof typeof MaterialCommunityIcons.glyphMap;

const eventColor = (event: BabyEvent) => {
  if (event.type.startsWith("feed")) return colors.feed;
  if (event.type === "diaper") return colors.diaper;
  if (event.type === "sleep") return colors.sleep;
  if (event.type === "contraction") return colors.hospital;
  return colors.note;
};

const eventSoftColor = (event: BabyEvent) => {
  if (event.type.startsWith("feed")) return colors.feedSoft;
  if (event.type === "diaper") return colors.diaperSoft;
  if (event.type === "sleep") return colors.sleepSoft;
  if (event.type === "contraction") return colors.hospitalSoft;
  return colors.noteSoft;
};

const eventIcon = (event: BabyEvent): keyof typeof MaterialCommunityIcons.glyphMap => {
  if (event.type.startsWith("feed")) return "baby-bottle-outline";
  if (event.type === "diaper") return "water-outline";
  if (event.type === "sleep") return "moon-waning-crescent";
  if (event.type === "contraction") return "timer-outline";
  return "notebook-outline";
};

const eventTitle = (event: BabyEvent): string => {
  if (event.type === "feed_bottle") return `Bottle · ${event.details.amount ?? 0}${event.details.unit ?? "ml"}`;
  if (event.type === "feed_breast") return "Breastfeeding";
  if (event.type === "diaper") {
    if (event.details.wet && event.details.dirty) return "Mixed diaper";
    if (event.details.wet) return "Wet diaper";
    if (event.details.dirty) return "Dirty diaper";
    return "Diaper";
  }
  if (event.type === "sleep") return event.endedAt ? "Sleep session" : "Sleep in progress";
  if (event.type === "contraction") return "Contraction";
  if (event.type === "note") return "Note";
  return event.type.replace("_", " ");
};

const formatEventTime = (event: BabyEvent): string => {
  if (event.endedAt && event.endedAt !== event.startedAt) {
    return `${formatTime(event.startedAt)}-${formatTime(event.endedAt)} · ${formatDuration(event.endedAt - event.startedAt)}`;
  }
  return formatTime(event.startedAt);
};

const formatHoldSeconds = (seconds: number): string => {
  const safeSeconds = Math.max(0, seconds);
  const minutes = Math.floor(safeSeconds / 60);
  const remainingSeconds = safeSeconds % 60;
  if (minutes <= 0) return `${remainingSeconds}s`;
  return `${minutes}:${String(remainingSeconds).padStart(2, "0")}`;
};

const kindColor = (kind: CareForecastKind) => {
  if (kind === "feed") return colors.feed;
  if (kind === "sleep") return colors.sleep;
  return colors.diaper;
};

const kindLabel = (kind: CareForecastKind) => {
  if (kind === "feed") return "Feed";
  if (kind === "sleep") return "Sleep";
  return "Diaper";
};

const styles = StyleSheet.create({
  headerShell: {
    gap: 12,
  },
  mastheadRow: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  mastheadTitle: {
    color: colors.ink,
    fontFamily: typography.display,
    fontSize: 29,
    fontWeight: "500",
    letterSpacing: 0.2,
  },
  householdMark: {
    alignItems: "center",
    backgroundColor: colors.paper,
    borderColor: colors.line,
    borderRadius: radii.full,
    borderWidth: 1,
    height: 42,
    justifyContent: "center",
    width: 42,
  },
  householdInitial: {
    color: colors.ink,
    fontFamily: typography.display,
    fontSize: 19,
    fontWeight: "600",
  },
  overviewHero: {
    alignItems: "center",
    backgroundColor: colors.paperWarm,
    borderColor: colors.line,
    borderRadius: radii.lg,
    borderWidth: 1,
    flexDirection: "row",
    minHeight: 146,
    overflow: "hidden",
    padding: 14,
  },
  heroIllustration: {
    borderRadius: radii.lg,
    height: 112,
    marginLeft: -5,
    width: 112,
  },
  overviewHeroCopy: {
    flex: 1,
    gap: 5,
    marginLeft: 10,
    zIndex: 2,
  },
  overviewBabyName: {
    color: colors.ink,
    fontFamily: typography.display,
    fontSize: 31,
    fontWeight: "500",
    lineHeight: 35,
  },
  overviewStatus: {
    color: colors.muted,
    fontFamily: typography.body,
    fontSize: 13,
    lineHeight: 19,
  },
  overviewTagline: {
    color: colors.ink,
    fontFamily: typography.display,
    fontSize: 15,
    fontStyle: "italic",
    marginTop: 2,
  },
  heroLeaf: {
    bottom: -5,
    opacity: 0.28,
    position: "absolute",
    right: -5,
    transform: [{ rotate: "-20deg" }],
  },
  nextSleepCard: {
    alignItems: "center",
    backgroundColor: colors.paper,
    borderColor: colors.line,
    borderRadius: radii.md,
    borderWidth: 1,
    flexDirection: "row",
    gap: 11,
    minHeight: 64,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  nextSleepIcon: {
    alignItems: "center",
    borderColor: colors.lineStrong,
    borderRadius: radii.full,
    borderWidth: 1,
    height: 36,
    justifyContent: "center",
    width: 36,
  },
  nextSleepCopy: {
    flex: 1,
    gap: 1,
  },
  nextSleepLabel: {
    color: colors.muted,
    fontFamily: typography.bodyMedium,
    fontSize: 12,
  },
  nextSleepTime: {
    color: colors.ink,
    fontFamily: typography.display,
    fontSize: 20,
    fontWeight: "500",
  },
  pageHeading: {
    gap: 3,
    paddingBottom: 2,
  },
  kicker: {
    color: colors.diaper,
    fontFamily: typography.bodyMedium,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.9,
    textTransform: "uppercase",
  },
  title: {
    color: colors.ink,
    fontFamily: typography.display,
    fontSize: 33,
    fontWeight: "500",
    lineHeight: 38,
  },
  pageStatus: {
    color: colors.muted,
    fontFamily: typography.body,
    fontSize: 13,
    lineHeight: 19,
  },
  heroEyebrow: {
    color: colors.gold,
    fontFamily: typography.bodyMedium,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1.1,
    textTransform: "uppercase",
  },
  quickActionRow: {
    flexDirection: "row",
    gap: 8,
  },
  quickGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  actionTile: {
    alignItems: "center",
    backgroundColor: colors.paper,
    borderColor: colors.line,
    borderRadius: radii.md,
    borderWidth: 1,
    flex: 1,
    gap: 7,
    minHeight: 82,
    justifyContent: "center",
    paddingHorizontal: 5,
    paddingVertical: 9,
  },
  actionIcon: {
    alignItems: "center",
    borderRadius: radii.full,
    height: 38,
    justifyContent: "center",
    width: 38,
  },
  actionLabel: {
    color: colors.ink,
    fontFamily: typography.bodyMedium,
    fontSize: 11,
    fontWeight: "600",
    textAlign: "center",
  },
  pressed: {
    opacity: 0.78,
    transform: [{ scale: 0.99 }],
  },
  prebirthHero: {
    backgroundColor: colors.hospital,
    borderRadius: radii.xl,
    gap: 10,
    overflow: "hidden",
    padding: 16,
    ...shadow,
  },
  prebirthGlow: {
    backgroundColor: "rgba(255,253,248,0.18)",
    borderRadius: 120,
    height: 210,
    position: "absolute",
    right: -70,
    top: -76,
    width: 210,
  },
  laborStatusGrid: {
    flexDirection: "row",
    gap: 8,
    marginTop: 2,
  },
  laborHeroTitle: {
    color: colors.paper,
    fontFamily: typography.display,
    fontSize: 28,
    fontWeight: "600",
    lineHeight: 32,
  },
  laborHeroBody: {
    color: "#F1E7DA",
    fontFamily: typography.body,
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 19,
  },
  laborStatusPill: {
    backgroundColor: "rgba(255,253,248,0.14)",
    borderColor: "rgba(255,253,248,0.22)",
    borderRadius: radii.md,
    borderWidth: 1,
    flex: 1,
    paddingHorizontal: 8,
    paddingVertical: 9,
  },
  laborStatusValue: {
    color: colors.paper,
    fontSize: 18,
    fontWeight: "900",
  },
  laborStatusLabel: {
    color: "#F1E7DA",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  holdButton: {
    alignItems: "center",
    backgroundColor: colors.hospital,
    borderRadius: radii.xl,
    gap: 6,
    justifyContent: "center",
    minHeight: 152,
    padding: 18,
  },
  holdButtonActive: {
    backgroundColor: colors.ink,
    transform: [{ scale: 0.99 }],
  },
  holdIconRing: {
    alignItems: "center",
    backgroundColor: "rgba(255,253,248,0.18)",
    borderRadius: 999,
    height: 58,
    justifyContent: "center",
    width: 58,
  },
  holdTimer: {
    color: colors.paper,
    fontFamily: typography.display,
    fontSize: 42,
    fontWeight: "600",
    lineHeight: 48,
  },
  holdLabel: {
    color: "#F1E7DA",
    fontSize: 13,
    fontWeight: "900",
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
  confirmCard: {
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderRadius: radii.lg,
    borderWidth: 1,
    gap: 10,
    padding: 14,
  },
  confirmTitle: {
    color: colors.ink,
    fontFamily: typography.display,
    fontSize: 18,
    fontWeight: "600",
  },
  confirmActions: {
    gap: 8,
  },
  manualButton: {
    alignItems: "center",
    alignSelf: "center",
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  manualButtonText: {
    color: colors.hospital,
    fontSize: 13,
    fontWeight: "900",
  },
  metricsGrid: {
    backgroundColor: colors.paper,
    borderColor: colors.line,
    borderRadius: radii.md,
    borderWidth: 1,
    flexDirection: "row",
    paddingHorizontal: 4,
    paddingVertical: 11,
  },
  metricCard: {
    alignItems: "center",
    flex: 1,
    gap: 3,
    justifyContent: "center",
    minHeight: 62,
    paddingHorizontal: 4,
  },
  metricCardDivider: {
    borderRightColor: colors.line,
    borderRightWidth: 1,
  },
  metricValue: {
    color: colors.ink,
    fontFamily: typography.display,
    fontSize: 21,
    fontWeight: "600",
  },
  metricLabel: {
    color: colors.muted,
    fontFamily: typography.bodyMedium,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 0.45,
    textTransform: "uppercase",
  },
  duoRow: {
    flexDirection: "row",
    gap: 10,
  },
  miniStat: {
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderRadius: radii.md,
    borderWidth: 1,
    flex: 1,
    gap: 4,
    padding: 14,
  },
  miniValue: {
    color: colors.ink,
    fontFamily: typography.display,
    fontSize: 24,
    fontWeight: "600",
  },
  sectionHeader: {
    alignItems: "center",
    flexDirection: "row",
    gap: 10,
  },
  sectionIcon: {
    alignItems: "center",
    backgroundColor: colors.paperWarm,
    borderRadius: 999,
    height: 38,
    justifyContent: "center",
    width: 38,
  },
  sectionEyebrow: {
    color: colors.softText,
    fontFamily: typography.bodyMedium,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  sectionTitle: {
    color: colors.ink,
    fontFamily: typography.display,
    fontSize: 20,
    fontWeight: "600",
  },
  displayLine: {
    color: colors.ink,
    fontFamily: typography.display,
    fontSize: 40,
    fontWeight: "600",
  },
  body: {
    color: colors.muted,
    fontFamily: typography.body,
    fontSize: 15,
    fontWeight: "400",
    lineHeight: 22,
  },
  eventList: {
    gap: 0,
  },
  eventRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 11,
    minHeight: 59,
    paddingVertical: 9,
  },
  eventRowBorder: {
    borderTopColor: colors.line,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  eventIcon: {
    alignItems: "center",
    borderRadius: radii.full,
    height: 36,
    justifyContent: "center",
    width: 36,
  },
  eventCopy: {
    flex: 1,
    gap: 2,
  },
  eventTitle: {
    color: colors.ink,
    fontFamily: typography.bodyMedium,
    fontSize: 15,
    fontWeight: "600",
  },
  eventMeta: {
    color: colors.softText,
    fontFamily: typography.body,
    fontSize: 13,
    fontWeight: "400",
  },
  deleteButton: {
    padding: 6,
  },
  settingRow: {
    alignItems: "center",
    borderTopColor: colors.line,
    borderTopWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    paddingTop: 12,
  },
  settingLabel: {
    color: colors.muted,
    fontSize: 14,
    fontWeight: "800",
  },
  settingValue: {
    color: colors.ink,
    fontSize: 16,
    fontWeight: "900",
  },
  stageSwitch: {
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderRadius: radii.lg,
    borderWidth: 1,
    flexDirection: "row",
    gap: 6,
    padding: 5,
  },
  stageOption: {
    alignItems: "center",
    borderRadius: radii.md,
    flex: 1,
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
    minHeight: 48,
    paddingHorizontal: 10,
  },
  stageOptionActive: {
    backgroundColor: colors.ink,
  },
  stageOptionText: {
    color: colors.ink,
    fontSize: 13,
    fontWeight: "900",
  },
  stageOptionTextActive: {
    color: colors.paper,
  },
  unitToggle: {
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderRadius: radii.md,
    borderWidth: 1,
    flexDirection: "row",
    padding: 4,
  },
  unitOption: {
    alignItems: "center",
    borderRadius: radii.sm,
    flex: 1,
    paddingVertical: 10,
  },
  unitOptionActive: {
    backgroundColor: colors.ink,
  },
  unitOptionText: {
    color: colors.muted,
    fontSize: 14,
    fontWeight: "900",
  },
  unitOptionTextActive: {
    color: colors.paper,
  },
  forecastStrip: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  forecastChip: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: "row",
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  forecastDot: {
    borderRadius: 999,
    height: 8,
    width: 8,
  },
  forecastChipText: {
    color: colors.ink,
    fontSize: 12,
    fontWeight: "800",
  },
  patternMeta: {
    color: colors.softText,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  timelineCanvas: {
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderRadius: radii.lg,
    borderWidth: 1,
    marginTop: 2,
    overflow: "hidden",
    paddingTop: 10,
  },
  timelineLabels: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 12,
  },
  timelineEdgeLabel: {
    color: colors.softText,
    fontSize: 11,
    fontWeight: "900",
  },
  nowLine: {
    backgroundColor: colors.ink,
    bottom: 0,
    position: "absolute",
    top: 0,
    width: 2,
    zIndex: 4,
  },
  nowLabel: {
    color: colors.ink,
    fontSize: 10,
    fontWeight: "900",
    position: "absolute",
    top: 4,
    zIndex: 5,
  },
  timelineLane: {
    height: 28,
    left: 0,
    position: "absolute",
    right: 0,
  },
  laneLabel: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "900",
    left: 12,
    position: "absolute",
    top: 6,
    width: 52,
  },
  laneTrack: {
    backgroundColor: colors.line,
    height: 2,
    left: 72,
    position: "absolute",
    right: 12,
    top: 15,
  },
  timelineItem: {
    borderRadius: 999,
    borderWidth: 2,
    height: 14,
    position: "absolute",
    top: 9,
  },
  progressTrack: {
    backgroundColor: colors.line,
    borderRadius: 999,
    height: 10,
    overflow: "hidden",
  },
  progressFill: {
    backgroundColor: colors.hospital,
    borderRadius: 999,
    height: "100%",
  },
  checklist: {
    gap: 10,
  },
  checkItem: {
    alignItems: "center",
    backgroundColor: colors.paper,
    borderColor: colors.line,
    borderRadius: radii.lg,
    borderWidth: 1,
    flexDirection: "row",
    gap: 12,
    minHeight: 66,
    padding: 14,
  },
  checkItemDone: {
    backgroundColor: colors.paperWarm,
    borderColor: colors.gold,
  },
  checkIcon: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: 999,
    height: 38,
    justifyContent: "center",
    width: 38,
  },
  checkIconDone: {
    backgroundColor: colors.ink,
  },
  checkLabel: {
    color: colors.ink,
    flex: 1,
    fontSize: 15,
    fontWeight: "900",
  },
  checkLabelDone: {
    color: colors.muted,
    textDecorationLine: "line-through",
  },
  modalBackdrop: {
    backgroundColor: colors.overlay,
    flex: 1,
    justifyContent: "flex-end",
  },
  modalCard: {
    backgroundColor: colors.surfaceRaised,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    gap: 14,
    paddingHorizontal: 18,
    paddingTop: 9,
  },
  sheetHandle: {
    alignSelf: "center",
    backgroundColor: colors.lineStrong,
    borderRadius: radii.full,
    height: 4,
    marginBottom: 4,
    width: 42,
  },
  sheetHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 2,
  },
  sheetTitleCopy: {
    gap: 1,
  },
  sheetEyebrow: {
    color: colors.softText,
    fontFamily: typography.bodyMedium,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.9,
    textTransform: "uppercase",
  },
  sheetTitle: {
    color: colors.ink,
    fontFamily: typography.display,
    fontSize: 29,
    fontWeight: "500",
    lineHeight: 34,
  },
  sheetIcon: {
    alignItems: "center",
    backgroundColor: colors.paperWarm,
    borderRadius: radii.full,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  stepperLabel: {
    color: colors.muted,
    fontFamily: typography.bodyMedium,
    fontSize: 12,
    fontWeight: "600",
  },
  feedStepper: {
    alignItems: "center",
    backgroundColor: colors.paperWarm,
    borderColor: colors.line,
    borderRadius: radii.lg,
    borderWidth: 1,
    flexDirection: "row",
    gap: 9,
    minHeight: 88,
    paddingHorizontal: 13,
    paddingVertical: 12,
  },
  stepperKindIcon: {
    alignItems: "center",
    borderRadius: radii.full,
    height: 50,
    justifyContent: "center",
    width: 50,
  },
  stepperButton: {
    alignItems: "center",
    backgroundColor: colors.paper,
    borderColor: colors.lineStrong,
    borderRadius: radii.full,
    borderWidth: 1,
    height: 42,
    justifyContent: "center",
    width: 42,
  },
  amountReadout: {
    alignItems: "baseline",
    flex: 1,
    flexDirection: "row",
    gap: 5,
    justifyContent: "center",
  },
  amountValue: {
    color: colors.ink,
    fontFamily: typography.display,
    fontSize: 38,
    fontWeight: "500",
    lineHeight: 43,
  },
  amountUnit: {
    color: colors.muted,
    fontFamily: typography.bodyMedium,
    fontSize: 14,
    fontWeight: "600",
  },
  cancelButton: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 44,
  },
  cancelButtonText: {
    color: colors.ink,
    fontFamily: typography.bodyMedium,
    fontSize: 15,
    fontWeight: "600",
  },
});
