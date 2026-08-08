import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import type { Firestore } from "firebase/firestore";

import { useAppTheme } from "../../styles/ThemeProvider";
import {
  radii,
  shadowFor,
  spacing,
  typography,
  type ThemePalette,
} from "../../styles/theme";
import type { Baby } from "../../types/baby";
import type { MonitorSettings } from "./nativeMonitor";
import { useMonitorController } from "./useMonitorController";

type MonitorScreenProps = {
  activeBaby: Baby;
  canRunStation: boolean;
  db: Firestore;
  householdId: string;
  userId: string;
};

const SENSITIVITY_OPTIONS = [
  { label: "High", value: -42 },
  { label: "Balanced", value: -35 },
  { label: "Low", value: -28 },
] as const;

const DURATION_OPTIONS = [
  { label: "1 sec", value: 1_000 },
  { label: "1.5 sec", value: 1_500 },
  { label: "2.5 sec", value: 2_500 },
] as const;

const LEVEL_FLOOR_DB = -80;
const LEVEL_CEILING_DB = 0;
const LEVEL_HISTORY_SIZE = 28;
const LEVEL_HISTORY_SAMPLE_MS = 140;

const clampLevel = (level: number) =>
  Math.max(LEVEL_FLOOR_DB, Math.min(LEVEL_CEILING_DB, level));

const levelToPercent = (level: number) =>
  ((clampLevel(level) - LEVEL_FLOOR_DB) / (LEVEL_CEILING_DB - LEVEL_FLOOR_DB)) * 100;

const formatRelativeTime = (timestamp: number | null, now: number) => {
  if (!timestamp) return "No sound detected yet";
  const seconds = Math.max(0, Math.floor((now - timestamp) / 1_000));
  if (seconds < 10) return "Last sound just now";
  if (seconds < 60) return `Last sound ${seconds} sec ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `Last sound ${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Last sound ${hours} hr ago`;
  return `Last sound ${Math.floor(hours / 24)} day${hours >= 48 ? "s" : ""} ago`;
};

export function MonitorScreen({
  activeBaby,
  canRunStation,
  db,
  householdId,
  userId,
}: MonitorScreenProps) {
  const { mode, palette, setMode } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const [thresholdDb, setThresholdDb] = useState(-35);
  const [minimumSoundMs, setMinimumSoundMs] = useState(1_500);
  const [now, setNow] = useState(Date.now());
  const [levelHistory, setLevelHistory] = useState<number[]>([]);
  const lastHistorySampleAtRef = useRef(0);
  const monitor = useMonitorController({
    db,
    householdId,
    babyId: activeBaby.id,
    stationUid: userId,
  });

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!canRunStation && (monitor.isStarting || monitor.nativeState !== "stopped")) {
      void monitor.stopMonitoring();
    }
  }, [canRunStation, monitor.isStarting, monitor.nativeState, monitor.stopMonitoring]);

  const isRunning = monitor.nativeState !== "stopped";
  const isCapturing = monitor.nativeState === "capturing" || monitor.nativeState === "encoding";

  useEffect(() => {
    if (!isRunning) {
      lastHistorySampleAtRef.current = 0;
      setLevelHistory((current) => (current.length ? [] : current));
      return;
    }
    if (monitor.levelDb === null) return;
    const sampledAt = Date.now();
    if (sampledAt - lastHistorySampleAtRef.current < LEVEL_HISTORY_SAMPLE_MS) return;
    lastHistorySampleAtRef.current = sampledAt;
    setLevelHistory((current) => [
      ...current.slice(-(LEVEL_HISTORY_SIZE - 1)),
      clampLevel(monitor.levelDb as number),
    ]);
  }, [isRunning, monitor.levelDb]);

  const options = useMemo<MonitorSettings>(
    () => ({
      thresholdDb,
      adaptiveMarginDb: 12,
      minimumSoundMs,
      preRollMs: 4_000,
      postRollMs: 8_000,
      cooldownMs: 30_000,
    }),
    [minimumSoundMs, thresholdDb],
  );

  const meterPercent = levelToPercent(monitor.levelDb ?? LEVEL_FLOOR_DB);
  const thresholdPercent = levelToPercent(thresholdDb);
  const stationIsFresh = Boolean(
    monitor.status?.stationState === "monitoring" && now - monitor.status.updatedAt.toMillis() < 120_000,
  );
  const stationBusyElsewhere = Boolean(
    stationIsFresh &&
    monitor.status?.stationSessionId !== monitor.stationSessionId &&
    monitor.status?.stationDeviceId !== monitor.deviceId &&
    !isRunning,
  );
  const stationLabel = !monitor.statusLoaded
    ? "Checking Baby Station…"
    : monitor.status?.stationState === "error"
      ? "Monitor needs attention"
      : !monitor.status || monitor.status.stationState === "offline" || !stationIsFresh
        ? "Baby Station offline"
        : monitor.status.soundState === "capturing"
          ? "Sound detected — recording clip"
          : "Baby Station is listening";
  const latestSoundLabel = monitor.statusLoaded
    ? formatRelativeTime(monitor.status?.lastSoundAtMs ?? null, now)
    : "Loading recent sound…";
  const canListen = Boolean(monitor.status?.latestClipDocumentId && monitor.status?.latestSoundEventId);
  const levelLabel = monitor.levelDb === null ? "—" : `${Math.round(monitor.levelDb)}`;

  return (
    <>
      <View style={styles.header}>
        <View style={styles.headerCopy}>
          <Text style={styles.eyebrow}>{activeBaby.name}</Text>
          <Text style={styles.title}>Sound monitor</Text>
          <Text style={styles.subtitle}>Listen for sustained sound and privately share a short clip with your household.</Text>
        </View>
        <Pressable
          accessibilityLabel={mode === "moonlit" ? "Switch to daylight view" : "Turn on dim room view"}
          accessibilityRole="button"
          onPress={() => setMode(mode === "moonlit" ? "atlas" : "moonlit")}
          style={({ pressed }) => [styles.themeButton, pressed && styles.pressed]}
        >
          <MaterialCommunityIcons
            color={palette.signal}
            name={mode === "moonlit" ? "white-balance-sunny" : "weather-night"}
            size={19}
          />
          <Text style={styles.themeButtonText}>{mode === "moonlit" ? "Day view" : "Dim room"}</Text>
        </Pressable>
      </View>

      <View style={styles.stationCard}>
        <View style={styles.stationHeader}>
          <View style={[styles.stationIcon, isRunning && styles.stationIconActive]}>
            <MaterialCommunityIcons
              color={isRunning ? palette.signal : palette.muted}
              name="access-point"
              size={23}
            />
          </View>
          <View style={styles.flexCopy}>
            <Text style={styles.cardEyebrow}>THIS PHONE</Text>
            <Text style={styles.stationTitle}>Baby Station</Text>
          </View>
          <StatusPill
            active={isRunning}
            capturing={isCapturing}
            label={isRunning ? nativeStateLabel(monitor.nativeState) : "Stopped"}
            palette={palette}
            styles={styles}
          />
        </View>

        <View style={styles.levelHero}>
          <View pointerEvents="none" style={[styles.contourRing, styles.contourRingLarge]} />
          <View pointerEvents="none" style={[styles.contourRing, styles.contourRingMedium]} />
          <View pointerEvents="none" style={[styles.contourRing, styles.contourRingSmall]} />

          <Text style={styles.liveLabel}>
            {monitor.nativeState === "encoding"
              ? "LAST ROOM LEVEL · PREPARING CLIP"
              : isRunning
                ? "LIVE ROOM LEVEL"
                : "ROOM LEVEL"}
          </Text>
          <View style={styles.levelValueRow}>
            <Text style={[styles.levelValue, isCapturing && styles.levelValueCapturing]}>{levelLabel}</Text>
            <Text style={styles.levelUnit}>dBFS</Text>
          </View>

          <LevelHistory history={levelHistory} palette={palette} styles={styles} />

          <View style={styles.meterShell}>
            <View
              style={[
                styles.meterFill,
                isCapturing && styles.meterFillCapturing,
                { width: `${meterPercent}%` },
              ]}
            />
            <View style={[styles.thresholdMarker, { left: `${thresholdPercent}%` }]} />
          </View>
          <View style={styles.meterLabels}>
            <Text style={styles.scaleText}>−80</Text>
            <Text style={styles.scaleText}>−60</Text>
            <Text style={styles.scaleText}>−40</Text>
            <Text style={styles.scaleText}>−20</Text>
            <Text style={styles.scaleText}>0</Text>
          </View>
          <View style={styles.thresholdLegend}>
            <View style={styles.thresholdLegendLine} />
            <Text style={styles.thresholdLegendText}>Detection threshold {thresholdDb} dBFS</Text>
          </View>
        </View>

        <View style={styles.controlsPanel}>
          <SelectorRow
            disabled={isRunning}
            label="Sensitivity"
            options={SENSITIVITY_OPTIONS}
            palette={palette}
            selectedValue={thresholdDb}
            setSelectedValue={setThresholdDb}
            styles={styles}
          />
          <View style={styles.controlDivider} />
          <SelectorRow
            disabled={isRunning}
            label="Sound duration"
            options={DURATION_OPTIONS}
            palette={palette}
            selectedValue={minimumSoundMs}
            setSelectedValue={setMinimumSoundMs}
            styles={styles}
          />
          {isRunning ? (
            <View style={styles.lockedSettingsNote}>
              <MaterialCommunityIcons color={palette.softText} name="lock-outline" size={14} />
              <Text style={styles.lockedSettingsText}>Stop the station to change detection settings.</Text>
            </View>
          ) : null}
        </View>

        {!monitor.supportLoaded && !isRunning ? (
          <InfoRow
            icon="cellphone-cog"
            text="Checking whether this build can run the Baby Station…"
            palette={palette}
            styles={styles}
          />
        ) : !monitor.supported && !isRunning ? (
          <InfoRow
            icon="cellphone-off"
            text="Starting a Baby Station requires the Android development build. You can still watch household activity here."
            palette={palette}
            styles={styles}
          />
        ) : canRunStation || isRunning ? (
          <PrimaryButton
            disabled={stationBusyElsewhere || (!isRunning && !monitor.statusLoaded)}
            icon={isRunning ? "stop" : "microphone-outline"}
            label={isRunning ? "Stop Baby Station" : "Start Baby Station"}
            loading={!isRunning && (monitor.isStarting || !monitor.statusLoaded)}
            onPress={() => {
              if (isRunning) void monitor.stopMonitoring();
              else void monitor.startMonitoring(options);
            }}
            outline={isRunning}
            palette={palette}
            styles={styles}
          />
        ) : (
          <InfoRow
            icon="account-lock-outline"
            text="Owners and caregivers can start a Baby Station. You can still watch and listen below."
            palette={palette}
            styles={styles}
          />
        )}

        {stationBusyElsewhere ? (
          <InfoRow
            icon="cellphone-sound"
            text="Another household device is already running the Baby Station."
            palette={palette}
            styles={styles}
          />
        ) : null}

        {monitor.isPublishing ? (
          <InfoRow
            icon="shield-lock-outline"
            text="Saving the private sound clip for the household…"
            palette={palette}
            styles={styles}
          />
        ) : null}

        <View style={styles.keepOpenNotice}>
          <MaterialCommunityIcons color={palette.warning} name="cellphone-lock" size={19} />
          <Text style={styles.keepOpenText}>Keep this screen open. Monitoring stops when you leave it.</Text>
        </View>
      </View>

      <View style={styles.householdCard}>
        <View style={styles.householdHeader}>
          <View style={styles.flexCopy}>
            <Text style={styles.cardEyebrow}>HOUSEHOLD</Text>
            <Text style={styles.householdTitle}>{stationLabel}</Text>
          </View>
          <View style={[styles.householdSignal, stationIsFresh && styles.householdSignalActive]}>
            <MaterialCommunityIcons
              color={stationIsFresh ? palette.signal : palette.muted}
              name="radio-tower"
              size={23}
            />
          </View>
        </View>

        <View style={styles.lastSoundBox}>
          <View style={styles.soundIcon}>
            <MaterialCommunityIcons color={palette.signal} name="waveform" size={22} />
          </View>
          <View style={styles.flexCopy}>
            <Text style={styles.lastSound}>{latestSoundLabel}</Text>
            {monitor.status?.latestClipDurationMs ? (
              <Text style={styles.supportingText}>
                {Math.round(monitor.status.latestClipDurationMs / 1_000)} sec private clip available
              </Text>
            ) : (
              <Text style={styles.supportingText}>Household activity appears here when sound is detected.</Text>
            )}
          </View>
        </View>

        {canListen && monitor.supported && !isRunning && !monitor.isStarting ? (
          <SecondaryButton
            icon={monitor.isPlaying ? "stop-circle-outline" : "play-circle-outline"}
            label={monitor.isPlaying ? "Stop clip" : "Listen to latest clip"}
            loading={!monitor.isPlaying && monitor.isLoadingPlayback}
            onPress={() => {
              if (monitor.isPlaying) void monitor.stopPlayback();
              else void monitor.playLatestClip();
            }}
            palette={palette}
            styles={styles}
          />
        ) : null}

        {canListen && monitor.supportLoaded && !monitor.supported ? (
          <Text style={styles.supportingText}>Clip playback requires the Android development build in this prototype.</Text>
        ) : null}

        <View style={styles.alertRow}>
          <View style={[styles.alertIcon, monitor.alertsEnabled && styles.alertIconActive]}>
            <MaterialCommunityIcons
              color={monitor.alertsEnabled ? palette.signal : palette.muted}
              name={monitor.alertsEnabled ? "bell-ring-outline" : "bell-outline"}
              size={20}
            />
          </View>
          <View style={styles.flexCopy}>
            <Text style={styles.alertTitle}>{monitor.alertsEnabled ? "Alert sound enabled" : "Sound alerts are off"}</Text>
            <Text style={styles.supportingText}>Pings only while this Monitor screen is open.</Text>
          </View>
          {monitor.alertsEnabled ? (
            <View style={styles.onBadge}>
              <View style={styles.onBadgeDot} />
              <Text style={styles.onBadgeText}>On</Text>
            </View>
          ) : (
            <Pressable
              accessibilityRole="button"
              hitSlop={4}
              onPress={() => void monitor.enableAlerts()}
              style={({ pressed }) => [styles.enableAlertButton, pressed && styles.pressed]}
            >
              <Text style={styles.enableAlertText}>Enable</Text>
            </Pressable>
          )}
        </View>

        <View style={styles.privacyNote}>
          <MaterialCommunityIcons color={palette.softText} name="shield-lock-outline" size={17} />
          <Text style={styles.privacyText}>Clips are private and never autoplay.</Text>
        </View>
      </View>

      {monitor.message ? (
        <View style={styles.messageBox}>
          <MaterialCommunityIcons color={palette.warning} name="alert-circle-outline" size={19} />
          <Text style={styles.messageText}>{monitor.message}</Text>
        </View>
      ) : null}

      <View style={styles.safetyNote}>
        <MaterialCommunityIcons color={palette.muted} name="information-outline" size={18} />
        <Text style={styles.safetyText}>This is a convenience feature, not a medical or safety device. Always use normal caregiver checks.</Text>
      </View>
    </>
  );
}

type SelectorOption = { label: string; value: number };

function SelectorRow({
  disabled,
  label,
  options,
  palette,
  selectedValue,
  setSelectedValue,
  styles,
}: {
  disabled: boolean;
  label: string;
  options: readonly SelectorOption[];
  palette: ThemePalette;
  selectedValue: number;
  setSelectedValue: (value: number) => void;
  styles: ReturnType<typeof createStyles>;
}) {
  return (
    <View style={styles.selectorRow}>
      <Text style={styles.controlLabel}>{label}</Text>
      <View style={styles.segmentRow}>
        {options.map((option) => (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled, selected: selectedValue === option.value }}
            disabled={disabled}
            key={option.label}
            onPress={() => setSelectedValue(option.value)}
            style={({ pressed }) => [
              styles.segment,
              selectedValue === option.value && styles.segmentSelected,
              (disabled || pressed) && styles.segmentMuted,
            ]}
          >
            <Text
              numberOfLines={1}
              style={[
                styles.segmentText,
                selectedValue === option.value && { color: palette.buttonText },
              ]}
            >
              {option.label}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function LevelHistory({
  history,
  palette,
  styles,
}: {
  history: number[];
  palette: ThemePalette;
  styles: ReturnType<typeof createStyles>;
}) {
  const leadingEmptySamples = LEVEL_HISTORY_SIZE - history.length;
  return (
    <View accessibilityLabel="Recent room level samples" style={styles.levelHistory}>
      {Array.from({ length: LEVEL_HISTORY_SIZE }, (_, index) => {
        const historyIndex = index - leadingEmptySamples;
        const sample = historyIndex >= 0 ? history[historyIndex] : null;
        const height = sample === null ? 2 : 4 + (levelToPercent(sample) / 100) * 34;
        return (
          <View
            key={index}
            style={[
              styles.levelBar,
              {
                backgroundColor: sample === null ? palette.line : palette.signal,
                height,
                opacity: sample === null ? 0.5 : 0.95,
              },
            ]}
          />
        );
      })}
    </View>
  );
}

function StatusPill({
  active,
  capturing,
  label,
  palette,
  styles,
}: {
  active: boolean;
  capturing: boolean;
  label: string;
  palette: ThemePalette;
  styles: ReturnType<typeof createStyles>;
}) {
  const accent = capturing ? palette.capturing : active ? palette.signal : palette.muted;
  return (
    <View style={[styles.statusPill, active && styles.statusPillActive]}>
      <View style={[styles.statusDot, { backgroundColor: accent }]} />
      <Text style={[styles.statusText, { color: accent }]}>{label}</Text>
    </View>
  );
}

function PrimaryButton({
  disabled,
  icon,
  label,
  loading,
  onPress,
  outline,
  palette,
  styles,
}: {
  disabled: boolean;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  label: string;
  loading: boolean;
  onPress: () => void;
  outline: boolean;
  palette: ThemePalette;
  styles: ReturnType<typeof createStyles>;
}) {
  const foreground = outline ? palette.ink : palette.buttonText;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.primaryButton,
        outline && styles.primaryButtonOutline,
        (disabled || loading) && styles.buttonDisabled,
        pressed && styles.pressed,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={foreground} />
      ) : (
        <>
          <MaterialCommunityIcons color={foreground} name={icon} size={19} />
          <Text style={[styles.primaryButtonText, { color: foreground }]}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

function SecondaryButton({
  icon,
  label,
  loading,
  onPress,
  palette,
  styles,
}: {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  label: string;
  loading: boolean;
  onPress: () => void;
  palette: ThemePalette;
  styles: ReturnType<typeof createStyles>;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={loading}
      onPress={onPress}
      style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}
    >
      {loading ? (
        <ActivityIndicator color={palette.signal} />
      ) : (
        <>
          <MaterialCommunityIcons color={palette.signal} name={icon} size={21} />
          <Text style={styles.secondaryButtonText}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

function InfoRow({
  icon,
  text,
  palette,
  styles,
}: {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  text: string;
  palette: ThemePalette;
  styles: ReturnType<typeof createStyles>;
}) {
  return (
    <View style={styles.infoRow}>
      <MaterialCommunityIcons color={palette.warning} name={icon} size={18} />
      <Text style={styles.infoText}>{text}</Text>
    </View>
  );
}

const nativeStateLabel = (state: "stopped" | "monitoring" | "capturing" | "encoding") => {
  if (state === "capturing") return "Capturing";
  if (state === "encoding") return "Preparing clip";
  return state === "monitoring" ? "Listening" : "Stopped";
};

const createStyles = (palette: ThemePalette) => StyleSheet.create({
  alertIcon: {
    alignItems: "center",
    backgroundColor: palette.surfaceMuted,
    borderRadius: radii.full,
    height: 38,
    justifyContent: "center",
    width: 38,
  },
  alertIconActive: {
    backgroundColor: palette.signalSoft,
  },
  alertRow: {
    alignItems: "center",
    borderColor: palette.line,
    borderRadius: radii.md,
    borderWidth: 1,
    flexDirection: "row",
    gap: spacing.md,
    padding: spacing.md,
  },
  alertTitle: {
    color: palette.ink,
    fontFamily: typography.bodyMedium,
    fontSize: 14,
    fontWeight: "800",
  },
  buttonDisabled: {
    opacity: 0.45,
  },
  cardEyebrow: {
    color: palette.softText,
    fontFamily: typography.bodyMedium,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.3,
  },
  contourRing: {
    borderColor: palette.line,
    borderRadius: radii.full,
    borderWidth: 1,
    opacity: palette.isDark ? 0.45 : 0.7,
    position: "absolute",
  },
  contourRingLarge: {
    height: 220,
    top: -28,
    width: 220,
  },
  contourRingMedium: {
    height: 164,
    top: 0,
    width: 164,
  },
  contourRingSmall: {
    height: 112,
    top: 26,
    width: 112,
  },
  controlDivider: {
    backgroundColor: palette.line,
    height: 1,
  },
  controlLabel: {
    color: palette.ink,
    fontFamily: typography.bodyMedium,
    fontSize: 13,
    fontWeight: "800",
  },
  controlsPanel: {
    backgroundColor: palette.surfaceMuted,
    borderColor: palette.line,
    borderRadius: radii.md,
    borderWidth: 1,
    gap: 10,
    padding: spacing.md,
  },
  eyebrow: {
    color: palette.signal,
    fontFamily: typography.bodyMedium,
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 1.5,
    textTransform: "uppercase",
  },
  enableAlertButton: {
    alignItems: "center",
    backgroundColor: palette.signalSoft,
    borderRadius: radii.full,
    justifyContent: "center",
    minHeight: 44,
    paddingHorizontal: 13,
  },
  enableAlertText: {
    color: palette.signal,
    fontFamily: typography.bodyMedium,
    fontSize: 12,
    fontWeight: "900",
  },
  flexCopy: {
    flex: 1,
  },
  header: {
    alignItems: "flex-start",
    flexDirection: "row",
    gap: spacing.md,
  },
  headerCopy: {
    flex: 1,
    gap: 4,
  },
  householdCard: {
    backgroundColor: palette.surface,
    borderColor: palette.line,
    borderRadius: radii.lg,
    borderWidth: 1,
    gap: spacing.md,
    padding: spacing.lg,
    ...shadowFor(palette),
  },
  householdHeader: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.md,
  },
  householdSignal: {
    alignItems: "center",
    backgroundColor: palette.surfaceMuted,
    borderRadius: radii.full,
    height: 43,
    justifyContent: "center",
    width: 43,
  },
  householdSignalActive: {
    backgroundColor: palette.signalSoft,
  },
  householdTitle: {
    color: palette.ink,
    fontFamily: typography.display,
    fontSize: 20,
    lineHeight: 26,
    marginTop: 3,
  },
  infoRow: {
    alignItems: "flex-start",
    backgroundColor: palette.noteSoft,
    borderRadius: radii.sm,
    flexDirection: "row",
    gap: 9,
    padding: spacing.md,
  },
  infoText: {
    color: palette.muted,
    flex: 1,
    fontFamily: typography.bodyMedium,
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 19,
  },
  keepOpenNotice: {
    alignItems: "flex-start",
    backgroundColor: palette.noteSoft,
    borderRadius: radii.sm,
    flexDirection: "row",
    gap: 9,
    padding: spacing.md,
  },
  keepOpenText: {
    color: palette.muted,
    flex: 1,
    fontFamily: typography.body,
    fontSize: 12,
    lineHeight: 18,
  },
  lastSound: {
    color: palette.ink,
    fontFamily: typography.bodyMedium,
    fontSize: 15,
    fontWeight: "900",
  },
  lastSoundBox: {
    alignItems: "center",
    backgroundColor: palette.surfaceMuted,
    borderRadius: radii.md,
    flexDirection: "row",
    gap: spacing.md,
    padding: spacing.md,
  },
  levelBar: {
    borderRadius: radii.full,
    flex: 1,
    maxWidth: 5,
    minWidth: 2,
  },
  levelHero: {
    alignItems: "center",
    backgroundColor: palette.surfaceMuted,
    borderColor: palette.line,
    borderRadius: radii.lg,
    borderWidth: 1,
    minHeight: 270,
    overflow: "hidden",
    paddingBottom: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    position: "relative",
  },
  levelHistory: {
    alignItems: "center",
    flexDirection: "row",
    gap: 3,
    height: 42,
    justifyContent: "center",
    marginBottom: spacing.md,
    marginTop: spacing.md,
    width: "100%",
  },
  levelUnit: {
    color: palette.signal,
    fontFamily: typography.bodyMedium,
    fontSize: 16,
    fontWeight: "800",
    marginBottom: 9,
  },
  levelValue: {
    color: palette.signal,
    fontFamily: typography.display,
    fontSize: 52,
    letterSpacing: -1.5,
    lineHeight: 60,
  },
  levelValueCapturing: {
    color: palette.capturing,
  },
  levelValueRow: {
    alignItems: "flex-end",
    flexDirection: "row",
    gap: 6,
  },
  liveLabel: {
    color: palette.softText,
    fontFamily: typography.bodyMedium,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.2,
  },
  lockedSettingsNote: {
    alignItems: "center",
    flexDirection: "row",
    gap: 6,
    justifyContent: "center",
  },
  lockedSettingsText: {
    color: palette.softText,
    fontFamily: typography.body,
    fontSize: 11,
  },
  messageBox: {
    alignItems: "flex-start",
    backgroundColor: palette.noteSoft,
    borderColor: palette.warning,
    borderRadius: radii.md,
    borderWidth: 1,
    flexDirection: "row",
    gap: spacing.sm,
    padding: spacing.md,
  },
  messageText: {
    color: palette.warning,
    flex: 1,
    fontFamily: typography.bodyMedium,
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 19,
  },
  meterFill: {
    backgroundColor: palette.signal,
    borderRadius: radii.full,
    height: "100%",
  },
  meterFillCapturing: {
    backgroundColor: palette.capturing,
  },
  meterLabels: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 5,
    width: "100%",
  },
  meterShell: {
    backgroundColor: palette.line,
    borderRadius: radii.full,
    height: 8,
    overflow: "visible",
    position: "relative",
    width: "100%",
  },
  onBadge: {
    alignItems: "center",
    backgroundColor: palette.signalSoft,
    borderRadius: radii.full,
    flexDirection: "row",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  onBadgeDot: {
    backgroundColor: palette.signal,
    borderRadius: radii.full,
    height: 6,
    width: 6,
  },
  onBadgeText: {
    color: palette.signal,
    fontFamily: typography.bodyMedium,
    fontSize: 11,
    fontWeight: "900",
  },
  pressed: {
    opacity: 0.72,
  },
  primaryButton: {
    alignItems: "center",
    backgroundColor: palette.button,
    borderColor: palette.button,
    borderRadius: radii.md,
    borderWidth: 1,
    flexDirection: "row",
    gap: spacing.sm,
    justifyContent: "center",
    minHeight: 52,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  primaryButtonOutline: {
    backgroundColor: palette.surface,
    borderColor: palette.lineStrong,
  },
  primaryButtonText: {
    fontFamily: typography.bodyMedium,
    fontSize: 15,
    fontWeight: "900",
  },
  privacyNote: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.sm,
    justifyContent: "center",
    paddingTop: 2,
  },
  privacyText: {
    color: palette.softText,
    fontFamily: typography.body,
    fontSize: 12,
  },
  safetyNote: {
    alignItems: "flex-start",
    flexDirection: "row",
    gap: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  safetyText: {
    color: palette.muted,
    flex: 1,
    fontFamily: typography.body,
    fontSize: 12,
    lineHeight: 18,
  },
  scaleText: {
    color: palette.softText,
    fontFamily: typography.mono,
    fontSize: 9,
  },
  secondaryButton: {
    alignItems: "center",
    backgroundColor: palette.surface,
    borderColor: palette.lineStrong,
    borderRadius: radii.md,
    borderWidth: 1,
    flexDirection: "row",
    gap: spacing.sm,
    justifyContent: "center",
    minHeight: 48,
    padding: spacing.md,
  },
  secondaryButtonText: {
    color: palette.signal,
    fontFamily: typography.bodyMedium,
    fontSize: 14,
    fontWeight: "900",
  },
  segment: {
    alignItems: "center",
    backgroundColor: palette.surface,
    borderColor: palette.line,
    borderRadius: radii.sm,
    borderWidth: 1,
    flex: 1,
    justifyContent: "center",
    minHeight: 44,
    paddingHorizontal: 6,
  },
  segmentMuted: {
    opacity: 0.58,
  },
  segmentRow: {
    flexDirection: "row",
    gap: 5,
    width: "100%",
  },
  segmentSelected: {
    backgroundColor: palette.button,
    borderColor: palette.button,
  },
  segmentText: {
    color: palette.ink,
    fontFamily: typography.bodyMedium,
    fontSize: 11,
    fontWeight: "800",
  },
  selectorRow: {
    alignItems: "stretch",
    gap: 6,
  },
  soundIcon: {
    alignItems: "center",
    backgroundColor: palette.signalSoft,
    borderRadius: radii.full,
    height: 42,
    justifyContent: "center",
    width: 42,
  },
  stationCard: {
    backgroundColor: palette.surface,
    borderColor: palette.line,
    borderRadius: radii.lg,
    borderWidth: 1,
    gap: spacing.md,
    padding: spacing.lg,
    ...shadowFor(palette, true),
  },
  stationHeader: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.md,
  },
  stationIcon: {
    alignItems: "center",
    backgroundColor: palette.surfaceMuted,
    borderRadius: radii.full,
    height: 43,
    justifyContent: "center",
    width: 43,
  },
  stationIconActive: {
    backgroundColor: palette.signalSoft,
  },
  stationTitle: {
    color: palette.ink,
    fontFamily: typography.display,
    fontSize: 21,
    lineHeight: 27,
    marginTop: 2,
  },
  statusDot: {
    borderRadius: radii.full,
    height: 7,
    width: 7,
  },
  statusPill: {
    alignItems: "center",
    backgroundColor: palette.surfaceMuted,
    borderRadius: radii.full,
    flexDirection: "row",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  statusPillActive: {
    backgroundColor: palette.signalSoft,
  },
  statusText: {
    fontFamily: typography.bodyMedium,
    fontSize: 10,
    fontWeight: "900",
  },
  subtitle: {
    color: palette.muted,
    fontFamily: typography.body,
    fontSize: 13,
    lineHeight: 19,
    maxWidth: 430,
  },
  supportingText: {
    color: palette.muted,
    fontFamily: typography.body,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 2,
  },
  themeButton: {
    alignItems: "center",
    backgroundColor: palette.surface,
    borderColor: palette.line,
    borderRadius: radii.full,
    borderWidth: 1,
    flexDirection: "row",
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 11,
    ...shadowFor(palette),
  },
  themeButtonText: {
    color: palette.signal,
    fontFamily: typography.bodyMedium,
    fontSize: 11,
    fontWeight: "900",
  },
  thresholdLegend: {
    alignItems: "center",
    flexDirection: "row",
    gap: 5,
    marginTop: 6,
  },
  thresholdLegendLine: {
    backgroundColor: palette.capturing,
    height: 8,
    width: 2,
  },
  thresholdLegendText: {
    color: palette.softText,
    fontFamily: typography.body,
    fontSize: 9,
  },
  thresholdMarker: {
    backgroundColor: palette.capturing,
    borderRadius: radii.full,
    height: 14,
    marginLeft: -1,
    position: "absolute",
    top: -3,
    width: 2,
  },
  title: {
    color: palette.ink,
    fontFamily: typography.display,
    fontSize: 30,
    letterSpacing: -0.5,
    lineHeight: 36,
  },
});
