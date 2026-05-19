# Baby Tracker Android App Implementation Plan

## Product Vision

Build a shared household baby-care app for pregnancy, birth, and the first years after birth. The app should make the next useful action obvious, let tired caregivers log events in one tap, keep both parents or caregivers synced, and turn raw logs into helpful patterns without pretending to be a doctor.

The best version of this app is not just "many trackers." It is a calm command center:

- What happened recently?
- What should happen next?
- Is anything unusual?
- What can I show a pediatrician, midwife, or partner?
- What can the app predict well enough to reduce mental load?

## Existing Reference App

The `easyhard-task` app in `C:\Users\sheep\workspace\easyhard-task` is a strong technical base:

- Expo SDK 54 and React Native.
- Android-first project with native Android code already present.
- Firebase Auth, Firestore, and Google sign-in.
- Household creation and invite-code joining.
- Shared household state through `households/{householdId}`.
- User profiles in `users/{userId}`.
- Notification preferences and local/push notification plumbing.
- A simple route switch in `App.tsx` rather than a full navigation framework.
- Android widgets implemented in native Kotlin.
- Existing docs for Firebase setup and Firestore schema.

For the baby app, reuse the architectural ideas, not the chore/game domain:

- Keep Google sign-in.
- Keep households and invite codes.
- Keep Firestore as the shared real-time database.
- Keep notification permission handling.
- Keep Android widget capability.
- Replace task/quest/gem data with baby, care event, reminder, graph, and prediction data.

## App Name And Positioning

Working name: `Baby Console`.

Other possible names:

- `Little Ledger`
- `Cradle Log`
- `Baby Daybook`
- `Nest Notes`

Positioning:

> A private household baby tracker for feeds, diapers, sleep, growth, teething, contractions, notes, reminders, and useful trend graphs.

Avoid promising medical diagnosis. Use careful wording:

- "Patterns"
- "Trends"
- "Possible next nap window"
- "Worth asking your clinician"
- "Export for appointment"

## Core Users

Primary users:

- Pregnant parent tracking contractions and hospital-readiness signals.
- New parents or caregivers logging feeds, diapers, sleep, medication, growth, and notes.
- Multiple household members coordinating care.

Secondary users:

- Grandparents, babysitters, night nurses, or daycare helpers with limited access.
- Pediatrician or midwife indirectly through exports.

## Core Principles

1. Fast logging wins.
   The home screen should support one-handed, sleepy, dark-room logging.

2. Shared truth.
   Every caregiver should see the same recent feed, diaper, nap, medicine, and note history.

3. Gentle intelligence.
   Predictions should explain themselves and avoid sounding authoritative.

4. Privacy first.
   This app contains sensitive family and child health data. Access, export, deletion, and permissions matter.

5. Offline-friendly.
   Care events must be loggable when connectivity is bad, then sync later.

6. Timeline plus insights.
   The timeline records reality. Graphs and predictions summarize it.

## MVP Feature Set

### Authentication And Households

Use the existing `easyhard-task` pattern:

- Google sign-in.
- User profile creation.
- Create household.
- Join household with invite code.
- Household member list.
- Role-based access.
- Sign out.

Required roles:

- `owner`: can manage household, babies, members, exports, deletion.
- `caregiver`: can log and edit baby events.
- `viewer`: can view history and graphs, cannot edit.
- `temporary`: can log during a limited time window.

### Baby Profiles

A household can have one or more babies.

Each baby profile includes:

- Name.
- Photo.
- Date of birth or due date.
- Sex, optional.
- Birth weight, optional.
- Birth length, optional.
- Birth head circumference, optional.
- Time zone.
- Pediatrician notes, optional.
- Medical flags, optional free text.

Support pregnancy mode before birth:

- Due date.
- Hospital bag checklist.
- Contraction tracker.
- Prenatal notes.

After birth, the same baby profile becomes newborn mode.

### Home Dashboard

The first screen should answer:

- Last feed.
- Last diaper.
- Current sleep status or last nap.
- Next predicted nap or wake window.
- Today's totals.
- Active reminders.
- One-tap log actions.

Primary quick actions:

- Start feeding.
- Log bottle.
- Log diaper.
- Start sleep.
- End sleep.
- Add note.
- Start contraction timer, if pregnancy mode is active.

The dashboard should be dense and practical, not a marketing home page.

### Care Timeline

A chronological event feed across all caregivers:

- Feed events.
- Diaper events.
- Sleep events.
- Pumping events.
- Growth events.
- Teething events.
- Medication events.
- Temperature or symptom events.
- Notes.
- Contractions.

Timeline features:

- Filter by event type.
- Edit own events.
- Owners can edit all events.
- Undo recent log.
- Attach note to any event.
- Show who logged the event.
- Show synced/offline status.

### Feeding Tracker

Breastfeeding:

- Start left side.
- Start right side.
- Pause/resume.
- Switch side.
- End session.
- Track duration per side.
- Mark quality: normal, sleepy, fussy, refused.
- Optional note.

Bottle feeding:

- Amount.
- Unit: ml or oz.
- Formula, breast milk, mixed.
- Start/end time or instant log.
- Optional note.

Pumping:

- Left amount.
- Right amount.
- Total amount.
- Duration.
- Storage location.
- Optional expiration/reminder.

Graphs:

- Feeds per day.
- Average interval between feeds.
- Bottle volume per day.
- Breastfeeding minutes by side.
- Pumped volume over time.

### Diaper Tracker

Log:

- Wet.
- Dirty.
- Mixed.
- Dry.
- Color.
- Consistency.
- Amount.
- Rash present.
- Optional note/photo later.

Graphs:

- Wet diapers per day.
- Dirty diapers per day.
- Time since last wet diaper.
- Stool color/consistency trend.
- Daily total by type.

Alerts:

- Configurable "no wet diaper in X hours."
- Configurable "no dirty diaper in X days."
- Newborn defaults should be conservative and editable.

### Sleep Tracker

Log:

- Start sleep.
- End sleep.
- Nap vs night sleep.
- Location: crib, bassinet, contact nap, stroller, car, other.
- Quality: settled, restless, interrupted.
- Optional note.

Dashboard:

- Currently asleep timer.
- Last wake time.
- Predicted next nap window.
- Today's total sleep.
- Wake window age guidance, shown carefully as guidance, not law.

Graphs:

- Total sleep per day.
- Night sleep vs naps.
- Nap count.
- Average nap length.
- Wake windows.
- Sleep start/end heatmap.

Smart sleep prediction:

- MVP: rule-based prediction using age, last wake time, recent wake windows, and sleep debt.
- V2: personal adaptive model using last 7-14 days.
- V3: richer prediction with confidence ranges and schedule shift detection.

Prediction output:

- "Likely sleepy around 10:20-10:50."
- "Based on 2h 05m average wake window this week."
- Confidence: low, medium, high.

### Growth Tracker

Measurements:

- Weight.
- Length/height.
- Head circumference.
- Optional note.
- Measurement source: home, clinic, estimate.

Graphs:

- Weight over time.
- Length over time.
- Head circumference over time.
- Daily/weekly gain.

Percentiles:

- Should be planned, but not mandatory in MVP.
- If added, use official WHO/CDC LMS datasets and cite the source in-app.
- Store raw measurements; calculate percentiles separately so formulas can be updated.

### Teething Tracker

Track:

- Tooth eruption by tooth position.
- Gum swelling.
- Drooling.
- Fussiness.
- Chewing.
- Fever note, with medical caution copy.
- Medication or comfort measure note.

UI:

- Simple mouth/tooth map.
- Timeline of symptoms.
- Notes per tooth.

Graphs:

- Teething symptom days.
- Medication or comfort measures associated with symptoms.

### Notes And Journal

Notes should be first-class, not an afterthought.

Types:

- General note.
- Medical note.
- Appointment note.
- Milestone.
- Symptom.
- Question for doctor.
- Caregiver handoff.

Features:

- Pin important notes.
- Tag notes.
- Attach note to an event.
- Search notes.
- Export notes by date range.

### Contraction Tracker And Hospital Mode

This should be available before birth and optionally hidden after birth.

Core flow:

- Big "Start contraction" button.
- Big "End contraction" button.
- Automatic duration.
- Automatic frequency from start-to-start interval.
- Intensity: mild, moderate, strong.
- Optional note.
- Reset or archive session.

Hospital readiness screen:

- Last 1 hour contraction count.
- Average duration.
- Average frequency.
- Pattern regularity.
- Water broke toggle/time.
- Bleeding concern toggle/time.
- Baby movement concern note.
- Hospital contact card.
- Directions/call shortcut.
- Bag checklist.

Important safety copy:

- The app should never say "you must go" or "you are safe."
- It should say "Your configured rule was met" and "Call your clinician or hospital if unsure."

Configurable contraction rule:

- Default: 5-1-1 style rule, but editable.
- Frequency threshold.
- Duration threshold.
- Observation window.

### Reminders And Notifications

Reminder types:

- Feed reminder.
- Diaper check reminder.
- Sleep window reminder.
- Medication reminder.
- Pumping reminder.
- Appointment reminder.
- Growth measurement reminder.
- Custom reminder.
- Contraction pattern notification.

Notification system:

- Local notifications for device-specific reminders.
- Push notifications for household events if useful.
- Per-user preferences.
- Quiet hours.
- Baby-specific notification preferences.
- Snooze.
- Complete from notification where possible.

Reuse from `easyhard-task`:

- `expo-notifications`.
- Notification permission prompts.
- Existing preference-panel pattern.
- Existing reminder rescheduling idea.
- Existing push token storage.

### Graphs And Insights

Graph tabs:

- Overview.
- Feeding.
- Diapers.
- Sleep.
- Growth.
- Health/notes.
- Contractions.

MVP graph library:

- Use a React Native charting library only after testing Expo compatibility.
- Good candidates: `victory-native`, `react-native-svg-charts`, or `react-native-gifted-charts`.
- Keep raw aggregation functions library-independent so charts can be swapped.

Essential charts:

- 24-hour event timeline.
- Daily totals.
- Interval distribution.
- Sleep heatmap.
- Growth line chart.
- Feeding volume/minutes line chart.
- Diaper stacked bars.
- Contraction session chart.

Insights:

- Time since last event.
- Daily total compared to 7-day average.
- Unusual gap detection.
- Trend summaries.
- Exportable appointment summary.

## Firestore Data Model

Use top-level `users` and `households` like `easyhard-task`, but introduce babies and events.

### `users/{userId}`

Fields:

- `displayName: string`
- `email: string`
- `photoURL: string`
- `householdIds: string[]`
- `activeHouseholdId: string`
- `activeBabyId: string`
- `notificationPrefs: map`
- `createdAt: timestamp`
- `updatedAt: timestamp`

Using `householdIds` instead of one `householdId` makes future multi-household support easier.

### `households/{householdId}`

Fields:

- `name: string`
- `inviteCode: string`
- `memberIds: string[]`
- `memberNames: map<userId, displayName>`
- `memberRoles: map<userId, role>`
- `babyIds: string[]`
- `activeBabyId: string`
- `createdBy: userId`
- `createdAt: timestamp`
- `updatedAt: timestamp`
- `settings: map`

Settings:

- `units.weight: "kg" | "lb"`
- `units.volume: "ml" | "oz"`
- `quietHours`
- `defaultWakeWindowProfile`
- `contractionRule`
- `medicalDisclaimerAcceptedAt`

### `households/{householdId}/babies/{babyId}`

Fields:

- `name: string`
- `photoURL: string`
- `dueDate: "YYYY-MM-DD"`
- `birthDate: "YYYY-MM-DD"`
- `birthTime: string`
- `sex: string`
- `timeZone: string`
- `archived: boolean`
- `createdAt: timestamp`
- `updatedAt: timestamp`

### `households/{householdId}/events/{eventId}`

Every care log is one event document.

Shared fields:

- `babyId: string`
- `type: EventType`
- `startedAt: number`
- `endedAt: number | null`
- `createdAt: number`
- `updatedAt: number`
- `createdBy: userId`
- `updatedBy: userId`
- `note: string`
- `source: "manual" | "timer" | "import" | "widget" | "notification"`
- `deletedAt?: number`
- `schemaVersion: number`

Event-specific payload lives in `details`.

Event types:

- `feed_breast`
- `feed_bottle`
- `pump`
- `diaper`
- `sleep`
- `growth`
- `teething`
- `medication`
- `temperature`
- `symptom`
- `note`
- `milestone`
- `contraction`
- `appointment`

Examples:

```ts
type BabyEvent = {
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
  schemaVersion: number;
};
```

### `households/{householdId}/reminders/{reminderId}`

Fields:

- `babyId: string`
- `type: ReminderType`
- `title: string`
- `enabled: boolean`
- `schedule: map`
- `lastFiredAt: number`
- `snoozedUntil: number`
- `createdBy: userId`
- `createdAt: timestamp`
- `updatedAt: timestamp`

Schedule forms:

- Interval after event: "remind if no feed for 3 hours."
- Fixed time: "vitamin D at 9:00."
- Prediction-based: "next nap window."
- One-off: appointment.

### `households/{householdId}/dailySummaries/{babyId_YYYY-MM-DD}`

Use summary docs for fast dashboards and charts.

Fields:

- `babyId`
- `dateKey`
- `feedCount`
- `breastMinutesLeft`
- `breastMinutesRight`
- `bottleMl`
- `pumpMl`
- `wetDiapers`
- `dirtyDiapers`
- `sleepMinutes`
- `napCount`
- `nightSleepMinutes`
- `contractionCount`
- `updatedAt`

Summaries can be computed client-side initially and Cloud Functions later.

### `households/{householdId}/notes/{noteId}`

Optional separate collection if notes need richer search/pinning than events.

For MVP, notes can be event type `note`. Add separate collection only when needed.

## Security Rules

Rules must enforce:

- Signed-in users only.
- User can read/write their own user profile.
- Household members can read household, babies, events, reminders, and summaries.
- Only owners can change roles, remove members, delete household, or export all data.
- Caregivers can create events.
- Viewers cannot create or edit events.
- Temporary caregivers can only write while their access window is active.
- Deleted events should be soft-deleted unless owner permanently deletes.

Reuse and simplify the existing `firestore.rules` structure from `easyhard-task`.

## App Architecture

Recommended source layout:

```text
src/
  components/
    baby/
    charts/
    forms/
    timeline/
  hooks/
    useBabySession.ts
    useActiveBaby.ts
    useBabyEvents.ts
    useReminders.ts
    useSleepPrediction.ts
  lib/
    firebase.ts
    notifications.ts
    date.ts
    units.ts
    charts.ts
  screens/
    SignInScreen.tsx
    HouseholdSetupScreen.tsx
    BabySetupScreen.tsx
    DashboardScreen.tsx
    TimelineScreen.tsx
    LogEventScreen.tsx
    InsightsScreen.tsx
    ContractionsScreen.tsx
    SettingsScreen.tsx
  services/
    households.ts
    babies.ts
    events.ts
    reminders.ts
    summaries.ts
    predictions.ts
  types/
    baby.ts
    events.ts
```

The `easyhard-task` app currently keeps a lot of domain logic in `src/services/households.ts`. For the baby app, split by domain earlier:

- `households.ts` for members and permissions.
- `babies.ts` for baby profile CRUD.
- `events.ts` for care logs.
- `summaries.ts` for aggregations.
- `predictions.ts` for sleep and reminder logic.

## Navigation

MVP can use simple local route state like `easyhard-task`.

Recommended main tabs:

- `Today`
- `Timeline`
- `Insights`
- `More`

Pregnancy mode adds:

- `Hospital`

If the app grows, add React Navigation later.

## Screen Plan

### Sign In

Reuse concept from `SignInScreen.tsx`, but rewrite copy:

- App name.
- Calm, private baby tracking.
- Continue with Google.
- Setup notice if Firebase config is missing.

### Household Setup

Reuse:

- Create household.
- Join with invite code.
- Sign out.

Add:

- Household name.
- Member role defaults.

### Baby Setup

First run after household creation:

- Add baby name.
- Due date or birth date.
- Pregnancy mode vs baby born.
- Units.

### Today Dashboard

Sections:

- Baby selector if multiple babies.
- Quick actions.
- Current status cards.
- Recent timeline strip.
- Smart sleep suggestion.
- Active reminders.
- Today totals.

### Timeline

Sections:

- Date selector.
- Filter chips.
- Event cards.
- Edit/delete event modal.

### Log Event

Can be modal-based:

- Feed modal.
- Diaper modal.
- Sleep modal.
- Growth modal.
- Note modal.
- Medication modal.

Keep the common event writer in `events.ts`.

### Insights

Sections:

- Date range selector.
- Graph cards.
- Summary text.
- Export button.

### Hospital

Sections:

- Contraction timer.
- Current session stats.
- Configured rule status.
- Call/directions.
- Hospital checklist.
- Birth notes export.

### Settings

Sections:

- Household.
- Babies.
- Members and roles.
- Units.
- Notifications.
- Reminders.
- Data export/delete.
- Medical disclaimer.

## Smart Sleep Prediction Design

### MVP Algorithm

Inputs:

- Baby age in weeks.
- Last wake time.
- Last 7 days of sleep events.
- Last 3 wake windows.
- Today's total sleep.
- Nap count today.

Derived values:

- Average recent wake window.
- Median recent wake window.
- Age-based fallback wake window.
- Sleep debt estimate.

Rule:

1. If fewer than 3 sleep events exist, use age-based fallback.
2. Otherwise, blend age fallback with household-specific median.
3. Shorten predicted wake window if last nap was short.
4. Lengthen slightly after long restorative sleep.
5. Return a range, not a single timestamp.

Example:

```ts
type SleepPrediction = {
  earliestAt: number;
  latestAt: number;
  confidence: "low" | "medium" | "high";
  reason: string;
};
```

### V2 Algorithm

Add:

- Per-baby wake-window profile.
- Nap number detection.
- Weekday/weekend schedule awareness.
- Rolling percentile windows.
- Confidence based on consistency.

### V3 Algorithm

Only after lots of real data:

- On-device lightweight regression.
- Personalized schedule clustering.
- Optional cloud model later, but avoid sending sensitive data unless truly needed.

## Notification Design

Notification categories:

- Event gap reminders.
- Scheduled reminders.
- Prediction reminders.
- Household activity notifications.
- Urgent configured alerts.

Examples:

- "It has been 2h 45m since the last feed."
- "Likely nap window soon: 10:20-10:50."
- "Medication reminder: Vitamin D."
- "No wet diaper logged in 6h."
- "Contraction pattern matched your configured rule."

Implementation:

- Store reminder definitions in Firestore.
- Schedule local notifications on each device after event changes.
- Store Expo push token for household activity notifications.
- Keep notification preferences per user and per baby.

Avoid notification spam:

- Cooldowns.
- Quiet hours.
- Snooze.
- "Only notify me if I did not log the event myself."

## Android Widgets

The existing `easyhard-task` native widget structure can inspire:

MVP widget:

- Baby name.
- Last feed.
- Last diaper.
- Sleep status.
- One tap opens app.

V2 widget:

- Quick log buttons for feed/diaper/sleep.
- Requires native bridge or notification/deep link actions.

V3 widget:

- Current timer display for active sleep/feed/contractions.

## Offline And Sync

Firestore supports offline persistence on native SDKs, but React Native Firebase web SDK behavior should be validated. Requirements:

- Allow event creation while offline.
- Mark event as pending sync in UI if possible.
- Use client timestamps for event times.
- Use server timestamps for audit fields.
- Make event IDs client-generated to avoid duplicate writes.
- Resolve edits by `updatedAt` and show conflicts only if necessary.

## Data Export

Export formats:

- CSV for events.
- PDF appointment summary.
- JSON household backup.

Appointment summary:

- Baby profile.
- Date range.
- Feeding totals.
- Diaper totals.
- Sleep totals.
- Growth chart.
- Pinned notes.
- Medication/symptom logs.
- Questions for doctor.

## Privacy And Safety

Must-have:

- Explicit privacy note.
- Export all data.
- Delete baby data.
- Leave household.
- Remove member.
- Role permissions.
- No medical diagnosis claims.
- Configurable data retention later.

Sensitive areas:

- Photos.
- Medical notes.
- Medication.
- Symptoms.
- Contractions and birth timeline.

## Recommended Build Phases

### Phase 0: Project Foundation

Goal: Create the baby app shell.

Tasks:

- Initialize Expo app or fork `easyhard-task`.
- Rename app, package, icons, splash.
- Keep Firebase config pattern.
- Keep Google sign-in.
- Keep household create/join flow.
- Remove chore, quest, gem, and task-specific code.
- Create baby-specific docs: Firebase setup and schema.

Deliverable:

- User can sign in, create/join household, and create a baby profile.

### Phase 1: Core Event Logging

Goal: Log the essential events quickly.

Tasks:

- Add `babies` subcollection.
- Add `events` subcollection.
- Build event types and event service.
- Build Today dashboard quick actions.
- Implement feed, diaper, sleep, and note logging.
- Build timeline.
- Add edit/delete for events.

Deliverable:

- Household members can share feed, diaper, sleep, and notes in real time.

### Phase 2: Timers

Goal: Support active sessions.

Tasks:

- Breastfeeding timer with left/right switching.
- Sleep start/end timer.
- Contraction start/end timer.
- Active timer state persistence.
- Recover active timer after app restart.

Deliverable:

- Timed events work reliably even if the app backgrounds.

### Phase 3: Reminders

Goal: Reduce mental load.

Tasks:

- Add reminder definitions.
- Add notification preferences.
- Schedule local event-gap reminders.
- Add fixed-time medication/custom reminders.
- Add quiet hours and snooze.

Deliverable:

- User can configure reminders and receive local Android notifications.

### Phase 4: Graphs And Summaries

Goal: Make patterns visible.

Tasks:

- Add daily summary aggregation.
- Add chart components.
- Build overview graphs.
- Build feed, diaper, sleep graphs.
- Add date range selector.

Deliverable:

- Insights tab shows useful graphs without slow timeline scans.

### Phase 5: Growth And Teething

Goal: Cover longer-term baby development.

Tasks:

- Add growth event logging.
- Add growth graphs.
- Add teething map.
- Add symptom notes.
- Add optional percentile calculation later.

Deliverable:

- Growth and teething are tracked cleanly alongside daily care.

### Phase 6: Smart Sleep Prediction

Goal: Provide helpful next-nap suggestions.

Tasks:

- Implement sleep aggregation helpers.
- Implement MVP rule-based predictor.
- Show prediction on Today dashboard.
- Add prediction notification option.
- Track prediction quality internally.

Deliverable:

- App gives explainable nap-window suggestions.

### Phase 7: Hospital Mode

Goal: Support late pregnancy and labor.

Tasks:

- Add pregnancy mode to baby profile.
- Build contraction timer.
- Build contraction session stats.
- Add configurable hospital rule.
- Add hospital contact and checklist.
- Add export/share birth timeline.

Deliverable:

- User can track contractions and see when their configured rule is met.

### Phase 8: Widgets And Polish

Goal: Make the app feel native and fast.

Tasks:

- Add Android dashboard widget.
- Add quick action deep links.
- Improve haptics.
- Add dark-room friendly theme.
- Add loading/error/empty states.
- Add onboarding tips.

Deliverable:

- Android app is comfortable for daily use.

### Phase 9: Exports, Hardening, Release

Goal: Make it trustworthy.

Tasks:

- Add CSV export.
- Add appointment PDF summary.
- Add stronger Firestore rules.
- Add tests for aggregation and prediction logic.
- Add crash/error reporting if desired.
- Configure release signing.
- Build release APK.

Deliverable:

- App is ready for private family use or controlled beta.

## Testing Plan

Unit tests:

- Event normalization.
- Unit conversion.
- Daily summary aggregation.
- Sleep prediction.
- Contraction stats.
- Reminder scheduling rules.
- Permission checks where possible.

Manual QA:

- Google sign-in.
- Create household.
- Join household from second account.
- Create baby.
- Log feed/diaper/sleep/note.
- Edit/delete event.
- Offline logging.
- App restart during active timer.
- Notification permission denied/granted.
- Reminder fires.
- Role restrictions.
- Export.

Android QA:

- Debug APK install.
- Release APK install.
- Background timer behavior.
- Notification channels.
- Widget rendering.
- Deep links from notifications/widget.

## Technical Risks

1. Expo notifications can be subtle on Android.
   Mitigation: test notification channels early.

2. Timers can drift when app is backgrounded.
   Mitigation: store timestamps, never trust interval counters as source of truth.

3. Graph libraries can be painful in Expo.
   Mitigation: isolate chart data transforms and test one library before building all graphs.

4. Firestore costs can grow with event volume.
   Mitigation: use date-bounded queries and daily summary docs.

5. Medical-adjacent features create trust risk.
   Mitigation: use cautious wording, configurable thresholds, and export-focused design.

6. Existing `easyhard-task` domain is large.
   Mitigation: fork selectively or start clean and copy only auth/household/notification patterns.

## Recommended First Implementation Slice

Build this first:

1. Google sign-in.
2. Household create/join.
3. Baby profile creation.
4. Today dashboard.
5. Feed, diaper, sleep, and note events.
6. Timeline.
7. Basic local reminders.

This gives a usable app before graphs, predictions, teething, and hospital mode. Once logging feels good, everything else has data to build on.

## First Data Types To Implement

```ts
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
  deletedAt?: number;
  schemaVersion: number;
};
```

## Minimal Firestore Query Strategy

Dashboard:

- Query recent events for active baby ordered by `startedAt desc`, limit 50.
- Derive latest feed, diaper, and sleep locally.

Timeline:

- Query active baby events by date range.
- Order by `startedAt desc`.
- Paginate.

Graphs:

- Query daily summaries by date range.
- Fall back to event aggregation if summaries missing.

Reminders:

- Subscribe to active baby's reminders.
- Reschedule local notifications when reminders or recent events change.

## Detailed Event Payloads

Keep all events in one collection, but make `details` strongly typed in TypeScript. This gives one timeline, one query model, and event-specific UI without creating too many Firestore subcollections.

### Breastfeeding Event

```ts
type BreastFeedDetails = {
  sideStarted?: "left" | "right";
  leftStartAt?: number;
  leftEndAt?: number;
  rightStartAt?: number;
  rightEndAt?: number;
  leftDurationSeconds: number;
  rightDurationSeconds: number;
  switches: Array<{ side: "left" | "right"; at: number }>;
  quality?: "normal" | "sleepy" | "fussy" | "refused" | "cluster";
  spitUp?: boolean;
};
```

Rules:

- `startedAt` is first latch/start.
- `endedAt` is final end.
- Side durations are calculated from timestamps, not from live counters.
- Editing a feed recalculates durations.

### Bottle Event

```ts
type BottleFeedDetails = {
  amount: number;
  unit: "ml" | "oz";
  milkType: "formula" | "breast_milk" | "mixed" | "water" | "other";
  preparedAt?: number;
  finishedAmount?: number;
  refusedAmount?: number;
  fortifier?: string;
  quality?: "normal" | "sleepy" | "fussy" | "refused";
  spitUp?: boolean;
};
```

Rules:

- Store the entered unit and a normalized `amountMl` in summaries.
- If the baby does not finish, keep both offered and finished amounts.

### Pump Event

```ts
type PumpDetails = {
  leftAmount?: number;
  rightAmount?: number;
  totalAmount: number;
  unit: "ml" | "oz";
  durationSeconds?: number;
  storage?: "fridge" | "freezer" | "discarded" | "fed" | "other";
  expiresAt?: number;
};
```

Rules:

- Pumping can be a timer or instant log.
- Later inventory tracking can build on this without changing event history.

### Diaper Event

```ts
type DiaperDetails = {
  wet: boolean;
  dirty: boolean;
  dry?: boolean;
  color?: "black" | "green" | "yellow" | "brown" | "red" | "white" | "other";
  consistency?: "meconium" | "seedy" | "loose" | "normal" | "hard" | "mucus" | "other";
  amount?: "small" | "medium" | "large" | "blowout";
  rash?: boolean;
};
```

Rules:

- Wet and dirty can both be true.
- Red/white/black stool colors should display a gentle "ask a clinician if concerned" note, not a diagnosis.

### Sleep Event

```ts
type SleepDetails = {
  sleepType: "nap" | "night" | "unknown";
  location?: "crib" | "bassinet" | "contact" | "stroller" | "car" | "carrier" | "other";
  quality?: "settled" | "restless" | "interrupted";
  interruptions?: number;
  assistedToSleep?: boolean;
};
```

Rules:

- Sleep can be active with `endedAt: null`.
- Dashboard derives "currently sleeping" from the latest unended sleep event.
- Night sleep can cross midnight; summaries must split duration across date keys.

### Growth Event

```ts
type GrowthDetails = {
  weight?: { value: number; unit: "kg" | "g" | "lb" | "oz" };
  length?: { value: number; unit: "cm" | "in" };
  headCircumference?: { value: number; unit: "cm" | "in" };
  source: "home" | "clinic" | "hospital" | "estimate";
};
```

Rules:

- A single growth event can include one or many measurements.
- Store normalized values in summary/index helper fields if graph queries need them.

### Teething Event

```ts
type TeethingDetails = {
  toothId?: string;
  status?: "suspected" | "erupting" | "visible" | "fully_in";
  symptoms?: Array<"drooling" | "chewing" | "fussy" | "gum_swelling" | "sleep_disruption" | "fever_note">;
  comfortMeasures?: Array<"teether" | "cold_cloth" | "massage" | "medicine" | "other">;
};
```

Rules:

- Tooth map state can be derived from latest status by `toothId`.
- Symptom-only teething days do not require a specific tooth.

### Medication Event

```ts
type MedicationDetails = {
  name: string;
  dose: string;
  route?: "oral" | "topical" | "drops" | "inhaled" | "other";
  reason?: string;
  prescribed?: boolean;
  nextDoseAfterMinutes?: number;
};
```

Rules:

- Medication should be logged plainly and exported clearly.
- No dosage advice in-app.

### Temperature And Symptom Events

```ts
type TemperatureDetails = {
  value: number;
  unit: "c" | "f";
  method?: "rectal" | "forehead" | "ear" | "oral" | "armpit" | "other";
};

type SymptomDetails = {
  symptoms: string[];
  severity?: "mild" | "moderate" | "severe";
  onsetAt?: number;
  resolvedAt?: number;
};
```

Rules:

- Temperature charts should show measurement method.
- Symptom lists should allow custom values.

### Contraction Event

```ts
type ContractionDetails = {
  durationSeconds: number;
  intensity?: "mild" | "moderate" | "strong";
  sessionId: string;
};
```

Rules:

- Frequency is derived from consecutive contraction start times.
- Session stats should ignore deleted contractions.

### Appointment Event

```ts
type AppointmentDetails = {
  providerName?: string;
  location?: string;
  reason?: string;
  questions?: string[];
  followUps?: string[];
};
```

Rules:

- Appointment summaries can pull pinned notes and date-range stats.

## Domain Services

### `services/households.ts`

Responsibilities:

- Create household.
- Join with invite code.
- Update household name/settings.
- Manage member roles.
- Remove members.
- Rotate invite code.
- Subscribe to household.

Do not put baby event logic here.

### `services/babies.ts`

Responsibilities:

- Create baby profile.
- Update baby profile.
- Archive baby.
- Subscribe to active baby.
- Switch active baby.
- Calculate baby age and mode.

### `services/events.ts`

Responsibilities:

- Create event.
- Update event.
- Soft delete event.
- Subscribe to recent events.
- Query events by date range.
- Find active timer events.
- Normalize event details.

### `services/summaries.ts`

Responsibilities:

- Aggregate raw events into daily summaries.
- Split cross-midnight sleep.
- Normalize units.
- Backfill missing summaries.
- Provide chart-ready series.

### `services/reminders.ts`

Responsibilities:

- Create/update reminders.
- Determine next fire time.
- Determine whether a gap reminder is due.
- Reschedule local notifications.
- Apply quiet hours and snooze.

### `services/predictions.ts`

Responsibilities:

- Sleep prediction.
- Feed interval prediction later.
- Confidence scoring.
- Explanation copy.

### `services/exports.ts`

Responsibilities:

- CSV export.
- JSON backup.
- Appointment summary payload.
- Later PDF generation.

## TypeScript Module Boundaries

Keep data contracts in `src/types`:

```text
src/types/
  baby.ts
  events.ts
  reminders.ts
  summaries.ts
  permissions.ts
  predictions.ts
```

Keep pure functions in services or lib files with no React imports:

- Unit conversion.
- Date splitting.
- Summary aggregation.
- Prediction.
- Reminder scheduling.
- Contraction stats.

This makes the most important logic testable with `node --test` or Jest later.

## Firestore Indexes

Likely composite indexes:

```text
households/{householdId}/events
  babyId ASC, deletedAt ASC, startedAt DESC

households/{householdId}/events
  babyId ASC, type ASC, deletedAt ASC, startedAt DESC

households/{householdId}/events
  babyId ASC, startedAt ASC

households/{householdId}/dailySummaries
  babyId ASC, dateKey ASC

households/{householdId}/reminders
  babyId ASC, enabled ASC
```

If soft delete uses missing `deletedAt`, queries can be awkward. Prefer:

- `isDeleted: boolean`
- `deletedAt?: number`

Then query `isDeleted == false`.

## Cloud Functions Plan

The MVP can run mostly client-side, but Cloud Functions become useful once shared reminders, summaries, and push notifications matter.

### Function: `onEventWrite`

Trigger:

- Firestore write to `households/{householdId}/events/{eventId}`.

Responsibilities:

- Update affected daily summaries.
- Handle cross-midnight sleep summaries.
- Recalculate latest event pointers if needed.
- Queue push notification to other caregivers if allowed.

### Function: `onReminderDue`

Trigger:

- Scheduled every 5 or 15 minutes.

Responsibilities:

- Find due server-side reminders.
- Send Expo push notifications.
- Update `lastFiredAt`.

Note:

- Local notifications are still better for personal device reminders.
- Server reminders help when caregivers need shared alerts.

### Function: `onHouseholdInviteRotate`

Optional.

Responsibilities:

- Clean up old invite codes.
- Prevent stale invite access.

### Function: `dailySummaryBackfill`

Manual/admin.

Responsibilities:

- Recompute summaries for a baby/date range.
- Useful after schema changes.

## Local State And Active Timers

Active timers need careful design because parents will background the app constantly.

Persist active timers in both:

- Firestore event with `endedAt: null`.
- Local AsyncStorage cache for instant UI recovery.

Timer display:

- UI interval updates every second while visible.
- Source of truth is `Date.now() - startedAt`.
- If app resumes, recalculate from timestamps.

Rules:

- Only one active sleep event per baby.
- Breastfeeding can have one active feed per baby.
- Contractions can have one active contraction per session.
- If a second caregiver tries to start a conflicting timer, show the active event and who started it.

## Conflict Handling

Expected conflicts:

- Two caregivers log the same diaper.
- Someone edits an event while another deletes it.
- Two devices try to end the same sleep timer.
- Offline events sync late.

Approach:

- Allow duplicate events initially; provide "merge/delete duplicate" later.
- Use soft delete.
- Use `updatedAt` and `updatedBy`.
- For ending active timers, transaction-check `endedAt` is still null.
- Show "Already ended by X" if conflict occurs.

## Permission Matrix

| Action | Owner | Caregiver | Viewer | Temporary |
| --- | --- | --- | --- | --- |
| View baby data | Yes | Yes | Yes | Limited |
| Log events | Yes | Yes | No | Yes |
| Edit own events | Yes | Yes | No | Yes |
| Edit others' events | Yes | Optional | No | No |
| Delete events | Yes | Own only | No | Own only |
| Manage reminders | Yes | Yes | No | Limited |
| Export data | Yes | Optional | No | No |
| Manage members | Yes | No | No | No |
| Change roles | Yes | No | No | No |
| Delete baby/household | Yes | No | No | No |

Temporary access fields:

- `temporaryAccessUntil`
- `allowedBabyIds`
- `canViewHistory: boolean`

## UX Flows

### First Launch Flow

1. App boots.
2. If Firebase config missing, show setup notice.
3. User signs in with Google.
4. If no household, show create/join.
5. If household has no baby, show baby setup.
6. If baby has due date but no birth date, show pregnancy dashboard.
7. If baby has birth date, show Today dashboard.

### Create Household Flow

Fields:

- Household name.
- Your display name defaults from Google.
- Units.

After create:

- Show invite code.
- Prompt to add baby.

### Join Household Flow

Fields:

- Invite code.

After join:

- Show household name and members.
- Owner may need to approve if approval mode is enabled later.

### Add Baby Flow

Fields:

- Baby name.
- Due date or birth date.
- Optional birth time.
- Units.
- Optional photo.

Edge cases:

- Twins/multiples: allow adding another baby immediately.
- Baby not born yet: enable hospital mode.

### Quick Log Diaper Flow

Fast path:

- Tap Diaper.
- Choose Wet, Dirty, Mixed.
- Save immediately.

Expanded path:

- Add color, consistency, amount, rash, note.

### Quick Log Feed Flow

Fast paths:

- Start breast timer.
- Log bottle amount.
- Repeat last bottle amount.

Expanded path:

- Milk type, quality, spit-up, note.

### Sleep Flow

Fast path:

- If awake: button says "Start sleep."
- If asleep: button says "End sleep."

Expanded path:

- Location, quality, note.

### Contraction Flow

Fast path:

- One big timer button.
- Running duration.
- End button.

Stats always visible:

- Last contraction duration.
- Average duration.
- Average frequency.
- Count in last hour.
- Configured rule status.

## Empty States And Error States

Empty states:

- No baby yet: create baby.
- No events today: show quick actions, not a blank timeline.
- No graphs yet: say charts appear after logging a few events.
- No reminders: suggest feed/diaper/sleep reminders.
- No household members: show invite code.

Error states:

- Firebase not configured.
- Permission denied.
- Offline.
- Event failed to save.
- Notification permission denied.
- Google sign-in failed.

Offline copy:

- "Saved on this device. It will sync when you're back online."

## Design System

Tone:

- Calm.
- Useful.
- Gentle.
- Not cutesy to the point of getting in the way.

Visual direction:

- Light theme by default.
- Dark-room mode for nighttime.
- High-contrast quick action buttons.
- Large touch targets.
- Dense but breathable dashboard.

Color roles:

- Feed: warm coral or rose.
- Diaper: fresh green.
- Sleep: deep blue or indigo.
- Growth: teal.
- Health/medicine: red used sparingly.
- Notes: neutral gray.
- Hospital/contractions: clear high-contrast accent.

Avoid:

- Overly playful gamification.
- Tiny controls.
- Important text inside low-contrast badges.
- Medical alarm colors for normal states.

Component rules:

- Cards only for actual repeated records and dashboard modules.
- Quick actions should be icon plus short label.
- Timer buttons should be large and thumb-friendly.
- Use consistent event icons.
- Graph cards should include a one-sentence plain-language takeaway.

## Accessibility

Requirements:

- All controls have accessible labels.
- Minimum 44x44 dp touch targets.
- Text supports system font scaling.
- Color is never the only status indicator.
- Important timers work with screen readers.
- Dark-room mode avoids full white flashes.
- Haptics are optional and can be disabled.

Screen reader examples:

- "Start sleep timer."
- "End sleep timer. Baby has been asleep for 42 minutes."
- "Wet diaper logged at 8:32 PM by Alex."

## Internationalization And Units

MVP language:

- English.

But design for:

- 24h/12h time formats.
- Local date formatting.
- Time zones.
- Metric/imperial weight.
- Milliliters/ounces.
- Celsius/Fahrenheit.

Do not store only localized strings. Store normalized values and format at display time.

## Data Retention And Audit

Retention:

- Default: keep all data until user deletes it.
- Later: allow automatic deletion after a configurable period.

Audit fields:

- `createdBy`
- `createdAt`
- `updatedBy`
- `updatedAt`
- `deletedBy`
- `deletedAt`
- `source`

Owners should be able to see who logged or edited an event.

## Analytics Without Creeping On Users

If analytics are added, keep them product-level and privacy-conscious.

Track:

- Feature usage counts.
- Crash/error rates.
- Notification opt-in rate.
- Reminder creation rate.
- Export usage.

Avoid tracking:

- Baby names.
- Notes content.
- Medical details.
- Exact event payloads.

For a private family app, analytics can be skipped entirely at first.

## Graph And Insight Definitions

### Dashboard Status Computations

Latest feed:

- Latest `feed_breast` or `feed_bottle` by `startedAt`.

Latest diaper:

- Latest `diaper` by `startedAt`.

Current sleep:

- Latest `sleep` with `endedAt == null`.

Today totals:

- From daily summary for local date.
- If missing, aggregate recent events.

### Feeding Insights

Metrics:

- Feed count per day.
- Average interval.
- Longest interval.
- Total bottle ml/oz.
- Total breast minutes.
- Left/right balance.
- Cluster feed windows.

Copy examples:

- "Feeds are averaging every 2h 35m over the last 3 days."
- "Bottle volume is up 12% compared with last week."

### Diaper Insights

Metrics:

- Wet diapers per day.
- Dirty diapers per day.
- Longest gap since wet diaper.
- Stool color distribution.

Copy examples:

- "6 wet diapers logged today."
- "No dirty diaper logged for 2 days."

### Sleep Insights

Metrics:

- Total sleep.
- Day sleep.
- Night sleep.
- Average nap length.
- Nap count.
- Longest night stretch.
- Wake window distribution.

Copy examples:

- "Longest stretch last night was 3h 20m."
- "Average wake window this week is 1h 48m."

### Growth Insights

Metrics:

- Weight trend.
- Length trend.
- Head circumference trend.
- Change since previous measurement.

Copy examples:

- "Weight increased 180g since the last measurement."

### Contraction Insights

Metrics:

- Count in last hour.
- Average duration.
- Average start-to-start frequency.
- Regularity.
- Rule status.

Copy examples:

- "Your configured 5-1-1 rule is close: average frequency is 6 minutes."

## Appointment Mode

This is a high-value feature after logs and graphs are stable.

User picks:

- Baby.
- Date range.
- Include feed summary.
- Include diaper summary.
- Include sleep summary.
- Include growth.
- Include symptoms/medication.
- Include pinned notes.
- Include questions.

Output:

- In-app preview.
- Shareable PDF later.
- CSV/JSON from day one.

Appointment summary sections:

- Baby info.
- Current age.
- Date range.
- Key totals.
- Notable patterns.
- Growth measurements.
- Symptoms/medication.
- Pinned notes.
- Questions for clinician.

## Import And Migration

Possible future imports:

- CSV from another baby tracker.
- Manual JSON backup.
- Existing notes from Google Docs/Sheets.

MVP:

- No import needed.

Design requirement:

- Event schema should include `source: "import"` so imports can be audited later.

## Monetization Or Distribution

For private use:

- Free personal APK.
- Firebase Spark/Blaze depending on usage.

If released publicly:

- Free tier: one baby, basic logs.
- Paid tier: multiple caregivers, exports, advanced graphs, widgets, multiple babies.
- Be extremely careful with medical/child data privacy obligations.

Public release adds:

- Privacy policy.
- Terms.
- Account deletion flow.
- Support email.
- Production signing.
- Crash reporting.
- Abuse handling for invite codes.

## Firebase Setup Checklist

Project setup:

- Create Firebase project.
- Enable Authentication.
- Enable Google provider.
- Add Android app with package name.
- Download `google-services.json`.
- Add Web app config for Firebase JS SDK.
- Enable Firestore.
- Deploy rules.
- Add required indexes.

Android setup:

- Configure SHA-1/SHA-256 for Google sign-in.
- Verify debug and release signing fingerprints.
- Configure notification icon/channel.

Expo setup:

- Update `app.json` name, slug, package, icons, splash.
- Add required plugins.
- Confirm `expo-notifications`.
- Confirm Google sign-in config.

## Environment Files

Expected ignored files:

```text
src/config/firebaseConfig.ts
android/app/google-services.json
android/local.properties
.env
.env.*
```

Template:

```ts
export const firebaseConfig = {
  apiKey: "",
  authDomain: "",
  projectId: "",
  storageBucket: "",
  messagingSenderId: "",
  appId: "",
};

export const isFirebaseConfigured = Boolean(firebaseConfig.apiKey);
```

## Package Recommendations

Already present in `easyhard-task`:

- `expo`
- `firebase`
- `expo-notifications`
- `@react-native-google-signin/google-signin`
- `@react-native-async-storage/async-storage`

Likely additions:

- Chart library after compatibility test.
- Date helper library only if needed; native `Intl` may be enough.
- PDF/export library later.
- Image picker for baby photo later.

Avoid early:

- Heavy state management libraries.
- Backend frameworks beyond Firebase.
- ML libraries before rule-based prediction proves value.

## Implementation Backlog

### Epic 1: App Shell

Tickets:

- Rename app from `easyhard-task` patterns to baby tracker naming.
- Create base theme.
- Create `Screen`, `ActionButton`, `Message`, and loading components.
- Add Firebase config template.
- Add TypeScript strictness if practical.

Acceptance:

- App launches on Android.
- Firebase missing state is readable.
- Typecheck passes.

### Epic 2: Auth And Household

Tickets:

- Implement Google sign-in.
- Create user profile.
- Create household.
- Join household by invite code.
- Add household member roles.
- Add sign out.

Acceptance:

- Two Google accounts can join the same household.
- Firestore rules prevent non-members from reading household data.

### Epic 3: Baby Profiles

Tickets:

- Create baby type.
- Add baby service.
- Add baby setup screen.
- Add baby selector.
- Add active baby persistence.
- Support due date and birth date.

Acceptance:

- Household can create one or more babies.
- Dashboard always knows active baby.

### Epic 4: Event Core

Tickets:

- Define `BabyEvent` types.
- Implement create/update/delete event service.
- Implement recent event subscription.
- Build timeline.
- Build event cards.
- Build edit/delete modal.

Acceptance:

- Events sync live between two devices/accounts.
- Soft-deleted events disappear from normal timeline.

### Epic 5: Feeding

Tickets:

- Build breastfeeding timer.
- Build side switch logic.
- Build bottle form.
- Build pump form.
- Add feed dashboard card.
- Add feed timeline cards.

Acceptance:

- User can log breast, bottle, and pump events.
- Durations survive app background/resume.

### Epic 6: Diapers

Tickets:

- Build quick diaper buttons.
- Build expanded diaper form.
- Add diaper dashboard card.
- Add diaper timeline card.
- Add no-diaper gap reminder logic.

Acceptance:

- Wet/dirty/mixed logging takes two taps or fewer.

### Epic 7: Sleep

Tickets:

- Build start/end sleep flow.
- Prevent duplicate active sleep timers.
- Add sleep dashboard card.
- Add sleep timeline card.
- Add sleep summary functions.

Acceptance:

- Active sleep timer recovers after app restart.
- Cross-midnight sleep summarizes correctly.

### Epic 8: Notes And Health

Tickets:

- Build note form.
- Add pinned notes.
- Build medication form.
- Build temperature form.
- Build symptom form.
- Add health timeline filters.

Acceptance:

- Appointment-relevant notes can be filtered/exported.

### Epic 9: Summaries And Graphs

Tickets:

- Implement daily summary aggregation.
- Add chart data functions.
- Add overview graph screen.
- Add feeding graphs.
- Add diaper graphs.
- Add sleep graphs.
- Add growth graphs.

Acceptance:

- Date range graphs load from summaries, not full raw event history.

### Epic 10: Reminders

Tickets:

- Define reminder model.
- Build reminder settings UI.
- Schedule local notifications.
- Add quiet hours.
- Add snooze.
- Add notification permission education.
- Add per-user notification prefs.

Acceptance:

- Feed/diaper/sleep/medication reminders fire reliably on Android.

### Epic 11: Sleep Prediction

Tickets:

- Implement wake-window calculations.
- Implement rule-based prediction.
- Add prediction card.
- Add prediction explanation.
- Add prediction reminder setting.
- Add tests.

Acceptance:

- Prediction returns a range and confidence.
- Prediction never appears authoritative or medical.

### Epic 12: Growth And Teething

Tickets:

- Build growth form.
- Build growth chart.
- Build teething map.
- Build teething symptom events.
- Add tooth status derivation.

Acceptance:

- Growth and teething history are visible and editable.

### Epic 13: Hospital Mode

Tickets:

- Add pregnancy dashboard state.
- Build contraction timer.
- Build contraction session stats.
- Add configurable rule.
- Add hospital contact card.
- Add checklist.
- Add birth timeline export.

Acceptance:

- Contraction tracker works under stress with large controls.
- Rule status is clear but not diagnostic.

### Epic 14: Android Widgets

Tickets:

- Create basic status widget.
- Add deep link to dashboard.
- Add deep link to quick log.
- Add native refresh after event writes.

Acceptance:

- Widget shows latest feed/diaper/sleep status.

### Epic 15: Export And Release

Tickets:

- Add CSV export.
- Add JSON backup.
- Add appointment summary preview.
- Add account deletion/data deletion.
- Harden Firestore rules.
- Configure release signing.
- Build release APK.

Acceptance:

- Owner can export and delete data.
- Release APK installs cleanly.

## Definition Of Done

For each feature:

- TypeScript compiles.
- Firestore rules support the data path.
- Empty/loading/error states exist.
- Works for at least two household members.
- Works after app restart.
- Handles offline or failed write gracefully.
- Has unit tests for pure logic if there is meaningful calculation.
- Has manual QA notes.

For release:

- Debug APK tested.
- Release APK tested.
- Google sign-in works with release SHA.
- Notifications work on a physical Android device.
- Firestore indexes deployed.
- Data export verified.
- Privacy/disclaimer screens present.

## Practical Build Strategy From `easyhard-task`

There are two viable routes.

### Route A: Fork `easyhard-task`

Pros:

- Fastest path to Google login, households, notifications, Android build, and widgets.
- Known to build on this machine.
- Existing Firebase setup docs and scripts.

Cons:

- Large chore/game domain to remove.
- Risk of leftover concepts like tasks, gems, quests, streaks.
- Big `households.ts` file would need surgery.

Best if:

- You want a working Android app quickly and do not mind a cleanup phase.

### Route B: Start Fresh And Copy Patterns

Pros:

- Cleaner baby-specific codebase.
- Better module boundaries from day one.
- Less accidental old-domain behavior.

Cons:

- More setup work.
- Need to re-create auth/household/build plumbing.

Best if:

- You want this to become a serious long-term app.

Recommendation:

- Start fresh if this is meant to live for years.
- Fork if this is a personal/family app you want working soon.
- A hybrid is ideal: create a clean app, then copy `firebase.ts`, auth flow ideas, household invite-code logic, notification patterns, setup docs, and Android widget lessons.

## Final Recommendation

Yes, include diaper changing, breastfeeding, naps, baby weight, teething, contractions, notes, graphs, sleep prediction, and notifications. But do not build them all at the same depth immediately.

The winning product shape is:

- MVP: shared household logging plus timeline.
- Next: reminders and graphs.
- Then: smart sleep prediction.
- Then: hospital mode and teething/growth polish.
- Finally: widgets, exports, and deep Android polish.

The `easyhard-task` project proves the household/auth/notification/widget foundation is already within reach. The baby tracker should keep that foundation and become a more serious, calmer, data-rich app around baby care events.
