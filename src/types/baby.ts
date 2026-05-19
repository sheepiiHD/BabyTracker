export type HouseholdRole = "owner" | "caregiver" | "viewer" | "temporary";

export type UserProfile = {
  id: string;
  displayName: string;
  email: string;
  photoURL?: string;
  householdIds: string[];
  activeHouseholdId?: string;
  activeBabyId?: string;
  notificationPrefs?: NotificationPrefs;
  createdAt?: unknown;
  updatedAt?: unknown;
};

export type NotificationPrefs = {
  feedReminders: boolean;
  diaperReminders: boolean;
  sleepPredictions: boolean;
  medicationReminders: boolean;
  householdActivity: boolean;
};

export type Household = {
  id: string;
  name: string;
  inviteCode: string;
  memberIds: string[];
  memberNames: Record<string, string>;
  memberRoles: Record<string, HouseholdRole>;
  babyIds: string[];
  activeBabyId?: string;
  createdBy: string;
  settings?: HouseholdSettings;
};

export type HouseholdSettings = {
  careStage?: "prebirth" | "postbirth";
  units?: {
    weight?: "kg" | "lb";
    volume?: "ml" | "oz";
    temperature?: "c" | "f";
  };
  feeding?: {
    defaultBottleAmount?: number;
    defaultBottleUnit?: "ml" | "oz";
  };
  quietHours?: {
    enabled: boolean;
    startHour: number;
    endHour: number;
  };
  contractionRule?: {
    frequencyMinutes: number;
    durationSeconds: number;
    observationMinutes: number;
  };
  hospitalChecklist?: Record<string, boolean>;
};

export type Baby = {
  id: string;
  name: string;
  dueDate?: string;
  birthDate?: string;
  birthTime?: string;
  photoURL?: string;
  timeZone: string;
  archived?: boolean;
  createdAt: number;
  updatedAt: number;
};

export type BabyEventType =
  | "feed_breast"
  | "feed_bottle"
  | "pump"
  | "diaper"
  | "sleep"
  | "growth"
  | "teething"
  | "medication"
  | "temperature"
  | "symptom"
  | "note"
  | "milestone"
  | "contraction"
  | "appointment";

export type BabyEvent = {
  id: string;
  babyId: string;
  type: BabyEventType;
  startedAt: number;
  endedAt?: number | null;
  createdAt: number;
  updatedAt: number;
  createdBy: string;
  updatedBy?: string;
  note?: string;
  details: Record<string, unknown>;
  source: "manual" | "timer" | "widget" | "notification" | "import";
  isDeleted: boolean;
  deletedAt?: number;
  schemaVersion: number;
};

export type NewBabyEvent = Omit<BabyEvent, "id" | "createdAt" | "updatedAt" | "isDeleted" | "schemaVersion">;

export type Reminder = {
  id: string;
  babyId: string;
  type: "feed_gap" | "diaper_gap" | "sleep_window" | "medication" | "custom";
  title: string;
  enabled: boolean;
  minutesAfter?: number;
  fixedHour?: number;
  fixedMinute?: number;
  snoozedUntil?: number;
  lastFiredAt?: number;
  createdBy: string;
  createdAt: number;
  updatedAt: number;
};

export type DailySummary = {
  babyId: string;
  dateKey: string;
  feedCount: number;
  breastMinutes: number;
  bottleMl: number;
  wetDiapers: number;
  dirtyDiapers: number;
  sleepMinutes: number;
  napCount: number;
  contractionCount: number;
};

export type SleepPrediction = {
  earliestAt: number;
  latestAt: number;
  confidence: "low" | "medium" | "high";
  reason: string;
};

export type CareForecastKind = "feed" | "sleep" | "clean";

export type CareTimelineItem = {
  id: string;
  kind: CareForecastKind;
  label: string;
  startedAt: number;
  endedAt?: number | null;
  source: "history" | "forecast";
  confidence?: "low" | "medium" | "high";
  reason?: string;
};

export type CareTimelineAnalysis = {
  generatedAt: number;
  pastStartAt: number;
  futureEndAt: number;
  history: CareTimelineItem[];
  forecast: CareTimelineItem[];
  stats: {
    averageFeedIntervalMinutes: number | null;
    averageCleanIntervalMinutes: number | null;
    averageWakeWindowMinutes: number | null;
    feedCount24h: number;
    cleanCount24h: number;
    sleepMinutes24h: number;
  };
};
