# Tiny Days Sound Monitor Architecture

## 1. First-release goal

Build a small, useful household sound monitor before attempting cry classification or live streaming.

1. One household device enters **Baby Station** mode.
2. It measures microphone sound locally.
3. Sound must remain above a configurable threshold for a minimum time.
4. The app captures a short audio clip around that sound.
5. It stores the encoded clip as Firestore bytes and updates the baby's shared monitor status.
6. Household devices with that baby's **Monitor screen open** receive the status change and make a local notification sound.
7. The screen shows when sound was last detected and offers **Listen to clip** so the caregiver decides whether it was crying.

The app must say **Sound detected**, not claim that the baby is crying. This feature is not a medical monitor and must not claim to detect breathing, medical distress, or sleep safety.

## 2. Included and deferred

### Included

- Android-first Baby Station.
- Sustained-sound threshold with configurable sensitivity and duration.
- Short pre-trigger and post-trigger audio clip.
- Shared `lastSoundAtMs` value.
- Firestore status listener while watcher Monitor screens are open.
- Local foreground notification with normal alert sound.
- Tap-to-play room clip.
- Bounded clip storage with no growing history.

### Deferred

- Deciding automatically whether the sound is crying.
- Alerts while watcher screens are closed.
- FCM or Expo Push notification fan-out.
- Live audio, video, WebRTC, TURN, and talk-back.
- Continuous cloud recording.
- Medical or breathing detection.
- iOS Baby Station mode.

## 3. Architecture

```mermaid
flowchart LR
    subgraph Baby["Baby Station"]
        UI["Tiny Days Monitor UI"]
        CAPTURE["Audio capture"]
        GATE["Sustained-sound gate"]
        BUFFER["In-memory rolling buffer"]
        ENCODE["Mono AAC encoder"]
        UI --> CAPTURE
        CAPTURE --> GATE
        CAPTURE --> BUFFER
        GATE --> ENCODE
        BUFFER --> ENCODE
    end

    subgraph Firestore["Cloud Firestore"]
        CLIP["Reusable monitorClips byte document"]
        STATUS["Small monitorStatus document"]
        CLIP --> STATUS
    end

    subgraph Watcher["Open household Monitor screen"]
        LISTEN["onSnapshot status listener"]
        LOCAL["Local alert sound"]
        VIEW["Last sound + Listen button"]
        LISTEN --> LOCAL
        LISTEN --> VIEW
    end

    ENCODE --> CLIP
    STATUS --> LISTEN
```

The complete clip and its status reference commit atomically. A watcher must never receive a `clipId` for partially written bytes.

## 4. First prototype versus locked-screen production

Tiny Days currently uses the Firebase JavaScript SDK. A background Kotlin service cannot reuse that JavaScript Firebase Auth session after React Native is suspended.

Therefore the first prototype has an explicit limitation:

- The Baby Station Monitor screen remains open and awake.
- Watcher Monitor screens also remain open to receive status changes.
- Native audio capture sends completed clip bytes to React Native, which writes Firestore using the existing authenticated JavaScript SDK.

This is enough to validate sound gating, clips, Firestore synchronization, and household UX.

Before claiming locked-screen Baby Station support, choose one production path:

1. Migrate authentication and Firestore access to native Firebase modules shared with the Android service; or
2. Enroll the Baby Station with a device key and let the native service submit authenticated events through a trusted HTTPS endpoint.

Do not pass a short-lived Firebase ID token into a long-running service and treat it as permanent authentication.

## 5. Audio capture and trigger

### Rolling buffer

Keep microphone PCM only in memory:

- Mono 16 kHz, 16-bit PCM.
- Four seconds of pre-trigger audio.
- Eight seconds of post-trigger audio.
- About twelve seconds total per clip.
- Approximately 384 KiB of uncompressed PCM before encoding.

The rolling buffer continuously overwrites its oldest samples. It is not written to disk.

### Sustained-sound gate

1. Calculate RMS across short frames, initially 20-40 ms.
2. Maintain a slowly moving background-noise floor.
3. Open the candidate gate when sound exceeds both an absolute minimum and a configurable margin above the noise floor.
4. Require the threshold to remain exceeded for an initial one second.
5. Freeze noise-floor adaptation while the gate is open.
6. Apply hysteresis so borderline sound does not flicker.
7. After a completed clip, enforce a cooldown before creating another.

A brief door slam should normally fail the one-second duration. Sustained speech, music, an appliance, or crying may create a clip; the caregiver decides what it was.

### Clip encoding

Encode the buffered audio as a complete mono AAC/M4A asset:

- Target bitrate: 24-32 Kbps.
- Target duration: 12 seconds.
- Expected size: roughly 36-48 KiB.
- Hard maximum: 256 KiB.
- MIME type: `audio/mp4`.

Base64 is not used. It would add about 33% size overhead. Firestore's native `Bytes` value stores the compressed file bytes directly.

## 6. Firestore model

### Small status document

```text
households/{householdId}/monitorStatus/{babyId}
```

```ts
type MonitorStatus = {
  babyId: string;
  stationUid: string;
  stationDeviceId: string;
  stationSessionId: string;
  stationState: "monitoring" | "offline" | "error";
  soundState: "quiet" | "capturing";
  lastSoundAtMs: number | null;
  latestSoundEventId: string | null;
  latestClipSlot: "a" | "b" | null;
  latestClipDocumentId: string | null;
  latestClipDurationMs: number | null;
  latestClipByteLength: number | null;
  revision: number;
  changedAtMs: number;
  updatedAt: FirebaseFirestore.Timestamp;
};
```

This document contains no clip bytes. Snapshot listeners remain small and fast.

### Two reusable clip documents

```text
households/{householdId}/monitorClips/{babyId}_a
households/{householdId}/monitorClips/{babyId}_b
```

```ts
type MonitorClip = {
  babyId: string;
  stationUid: string;
  stationDeviceId: string;
  stationSessionId: string;
  soundEventId: string;
  slot: "a" | "b";
  audioBytes: Bytes;
  contentType: "audio/mp4";
  durationMs: number;
  byteLength: number;
  createdAtMs: number;
  createdAt: FirebaseFirestore.Timestamp;
};
```

Alternate between slot A and B. This bounds storage to two clips per baby and leaves the previous clip available while a new one uploads.

Exclude `audioBytes` from Firestore indexing. The field is never queried, and indexing binary content is unnecessary.

Firestore documents have a 1 MiB maximum, so the 256 KiB application ceiling leaves substantial room for metadata and future compatibility.

## 7. Atomic publish sequence

```mermaid
sequenceDiagram
    participant B as Baby Station
    participant C as Firestore clip slot
    participant S as Firestore status
    participant W as Open watcher

    B->>B: Sustained sound crosses threshold
    B->>B: Capture post-roll and encode AAC
    B->>C: Transaction: overwrite next slot with complete bytes
    B->>S: Same transaction: eventId, slot, lastSoundAtMs, revision + 1
    S-->>B: Atomic commit acknowledged
    S-->>W: onSnapshot update
    W->>W: Deduplicate eventId
    W->>W: Show local notification and sound
    W->>C: Fetch bytes only after Listen tap
    C-->>W: AAC bytes
    W->>W: Write temporary local file and play
```

If clip upload fails, update the UI error state but do not publish a new `latestSoundEventId`.

## 8. Watcher semantics

Subscribe only while the selected baby's Monitor screen is mounted.

```text
on first snapshot:
  lastSeenSoundEventId = status.latestSoundEventId
  render current state and lastSoundAtMs
  do not make a sound

on later snapshot:
  ignore revisions older than the latest rendered revision
  render current state and lastSoundAtMs

  if latestSoundEventId is new:
    remember latestSoundEventId
    show local notification with default sound
    show Listen to clip
```

Visible copy:

```text
soundState == capturing                  -> "Sound detected - recording clip"
monitoring and lastSoundAtMs exists      -> "Last sound 2 min ago"
monitoring and no lastSoundAtMs          -> "No sound detected yet"
stationState == offline                  -> "Baby Station offline"
stationState == error                    -> "Monitor needs attention"
```

Use `expo-notifications` for the local ping:

- Android channel: `monitor-alerts`.
- High importance with default notification sound.
- Foreground notification handler enabled.
- Generic system text: `Sound detected`.
- No baby name, room name, or clip content in the notification.

Never auto-play the room clip. The caregiver taps **Listen** so private audio is not unexpectedly broadcast from a phone.

## 9. Playback path

When the watcher taps **Listen**:

1. Read the referenced clip document.
2. Verify its `soundEventId`, `byteLength`, content type, and size ceiling.
3. Convert Firestore `Bytes` to `Uint8Array`.
4. Write a temporary `.m4a` file in app cache.
5. Play it through the normal audio player.
6. Delete the temporary file after playback or screen unmount.

The clip document should be fetched on demand. Embedding bytes inside `monitorStatus` would force every snapshot listener to download the whole clip even when nobody listens.

## 10. Delivery limitations

This is open-screen best-effort delivery.

A watcher may miss the ping when:

- The Monitor screen is closed.
- The app is suspended or terminated.
- The device remains offline while newer status replaces the event.

Opening the screen later shows `lastSoundAtMs` and the latest available clip, but the initial snapshot does not make an audible sound.

Those limitations are intentional. Closed-app notifications require FCM/Expo Push and a backend fan-out mechanism later.

## 11. Security Rules

Firestore Rules should enforce:

- Current household membership for all reads.
- Owner/caregiver role for monitor status and clip writes.
- `stationUid == request.auth.uid`.
- `babyId` matches the status document ID or clip prefix and belongs to the household.
- Allowed enum values and exact field sets.
- Increasing status revision.
- `audioBytes` is a bytes value no larger than 256 KiB.
- `contentType == "audio/mp4"`.
- Plausible duration and `byteLength` bounds.
- No client deletion of status; stopping writes `offline`.
- Only the two fixed clip document IDs are accepted for each baby.

Firestore Rules cannot prove the bytes contain legitimate audio. They limit access and abuse; they do not validate media semantics.

The app's current household invite code is a long-lived bearer credential. Before treating member removal as durable revocation, replace it with owner-controlled, expiring/revocable invites stored outside the household document. This is an app-wide onboarding limitation, not something monitor Rules alone can solve.

## 12. Privacy

- Microphone access begins only after explicit visible user action.
- The Baby Station always shows that monitoring is active.
- The first prototype keeps the screen awake; production background mode requires a persistent Android foreground-service notification and Stop action.
- Only the in-memory rolling buffer is continuous.
- Firestore retains only the latest two short encoded clips.
- No clip history, child name, room name, free text, or model inference is stored.
- Clips remain readable to authorized household members until overwritten.
- No analytics or crash log may include audio bytes.
- This feature must not be described as a medical or safety guarantee.

## 13. Reliability controls

- Create a random `soundEventId` before encoding.
- Make clip writes idempotent per event ID.
- Publish status only after the complete clip write succeeds.
- Deduplicate watcher pings by event ID, not timestamp.
- Suppress the initial snapshot.
- Ignore stale revisions.
- Lease the station status to one run-specific session; allow takeover only after stop, error, or staleness.
- Use cooldown and hysteresis to avoid clip storms.
- Stop capture cleanly on microphone interruption.
- Show stale/offline state when updates stop arriving.
- Keep clip encoding and Firestore writes off the UI thread.

## 14. Validation

Test with:

- Short bangs, doors, and dropped objects.
- Sustained baby crying at different distances.
- Adult and child speech.
- Television, music, and white-noise machines.
- Fans, vacuums, dogs, dishes, and footsteps.
- Quiet rooms and multiple phone models.

Measure:

- False clips per quiet hour.
- Missed sustained sounds.
- Trigger-to-status latency.
- Status-to-watcher-sound latency.
- Clip upload and playback success.
- Clip size and encoding time.
- Duplicate watcher notifications.
- Battery, CPU, memory, and thermal behavior.

## 15. Delivery plan

### Phase 0: audio spike

- Prove the in-memory ring buffer and sustained-sound gate.
- Encode a 12-second mono AAC clip below 256 KiB.
- Verify playback on representative Android devices.
- Tune threshold, duration, hysteresis, and cooldown.

### Phase 1: household prototype

- Add the two reusable Firestore clip documents.
- Add the small status document and Rules.
- Add the Baby Station screen and keep-awake behavior.
- Add the watcher snapshot listener and last-sound display.
- Add initial-snapshot suppression and event-ID deduplication.
- Add local notification sound and tap-to-play clip.

Exit: two open household devices produce one audible watcher ping and one playable short clip per sustained-sound event.

### Phase 2: hardening

- Add device enrollment and revocation.
- Replace permanent household invite codes with expiring, revocable owner-controlled invites.
- Test network loss, retries, app lifecycle, and microphone interruptions.
- Add stale/offline presentation.
- Add Firestore Emulator tests for status and clip Rules.
- Run a private beta device matrix.

### Later

- Locked-screen Baby Station with native Firebase access or device-authenticated backend.
- FCM delivery for closed watcher screens.
- Optional on-device cry classifier.
- Live WebRTC audio/video and talk-back.

## 16. Acceptance criteria

- A brief isolated noise below the duration threshold creates no clip.
- Sustained sound creates a complete clip under 256 KiB.
- Firestore stores native bytes, not Base64.
- `monitorStatus` never contains audio bytes.
- A watcher already on the Monitor screen gets one audible local notification for a new event ID.
- The initial snapshot and reconnect do not replay an old audible ping.
- The screen shows `lastSoundAtMs` in friendly relative time.
- Tapping Listen downloads and plays the correct clip.
- Temporary playback files are removed.
- Unauthorized users cannot read status or clips.
- Storage remains bounded to two clip documents per baby.

## 17. Open decisions

1. Confirm 4 seconds before + 8 seconds after the trigger.
2. Confirm a one-second sustained-sound default.
3. Choose a 30- or 60-second cooldown.
4. Decide whether caregivers receive monitor access by default.
5. Decide whether Phase 1 temporarily requires the Baby Station screen open or includes the native Firebase migration immediately.

## 18. References

- [Firestore supported data types](https://firebase.google.com/docs/firestore/manage-data/data-types)
- [Firestore usage and document-size limits](https://firebase.google.com/docs/firestore/quotas)
- [Firebase JavaScript Firestore `Bytes`](https://firebase.google.com/docs/reference/js/firestore_.bytes)
