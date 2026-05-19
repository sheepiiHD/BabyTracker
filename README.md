# Baby Console

Baby Console is an Android-first Expo app for shared household baby care tracking.

Current implemented slice:

- Google/Firebase-ready sign-in shell.
- Household creation and invite-code joining.
- Baby profile setup.
- Shared Firestore event timeline.
- Quick logging for bottle, breastfeeding placeholder, diapers, notes, contractions, and sleep.
- Active sleep timer start/end.
- Today dashboard with latest feed, diaper, sleep, daily totals, and smart sleep-window copy.
- Local notification permission request.

## Setup

Install dependencies:

```powershell
npm install
```

Configure Firebase:

1. Create a Firebase project.
2. Enable Authentication with Google.
3. Enable Firestore.
4. Copy `.env.example` to `.env`.
5. Fill `.env` with your Firebase Web app config and Google Web Client ID.
6. Copy `.firebaserc.example` to `.firebaserc` and set your Firebase project ID.
7. Put Android `google-services.json` at `android/app/google-services.json` for native builds.
8. For Android Google sign-in, add the Android app/package and SHA fingerprints in Firebase.

`.env`, `.firebaserc`, native Firebase files, signing reports, service account keys, and keystores are intentionally ignored so they do not go to GitHub.

Run checks:

```powershell
npm run typecheck
```

Start Expo:

```powershell
npm start
```

## Firestore Shape

```text
users/{userId}
households/{householdId}
households/{householdId}/babies/{babyId}
households/{householdId}/events/{eventId}
inviteCodes/{code}
```

See [docs/baby-tracker-implementation-plan.md](docs/baby-tracker-implementation-plan.md) for the full product and engineering plan.
