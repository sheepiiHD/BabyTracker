import { useEffect, useMemo, useState } from "react";
import { GoogleSignin } from "@react-native-google-signin/google-signin";
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithCredential,
  signOut as firebaseSignOut,
  type User,
} from "firebase/auth";

import { googleWebClientId, isFirebaseConfigured, isGoogleSignInConfigured } from "../config/firebaseConfig";
import { firebaseServices } from "../lib/firebase";
import { requestNotificationPermissions } from "../lib/notifications";
import { createBaby, subscribeToBabies } from "../services/babies";
import {
  createHousehold,
  defaultNotificationPrefs,
  ensureUserProfile,
  joinHouseholdWithCode,
  normalizeInviteCode,
  subscribeToHousehold,
  subscribeToUserProfile,
  updateActiveBaby,
  updateCareStage,
  updateFeedingDefaults,
  updateHospitalChecklistItem,
} from "../services/households";
import {
  activeSleepEvent,
  createBabyEvent,
  latestEventOfTypes,
  softDeleteBabyEvent,
  subscribeToBabyEvents,
  updateBabyEvent,
} from "../services/events";
import { predictNextSleep } from "../services/predictions";
import { summarizeEventsForDate } from "../services/summaries";
import type { Baby, BabyEvent, Household, NewBabyEvent, UserProfile } from "../types/baby";

const { auth, db } = firebaseServices;

if (isGoogleSignInConfigured) {
  GoogleSignin.configure({ webClientId: googleWebClientId, offlineAccess: false });
}

export function useBabySession() {
  const [isBooting, setIsBooting] = useState(true);
  const [isBusy, setIsBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [household, setHousehold] = useState<Household | null>(null);
  const [householdLoaded, setHouseholdLoaded] = useState(false);
  const [babies, setBabies] = useState<Baby[]>([]);
  const [events, setEvents] = useState<BabyEvent[]>([]);
  const [inviteCode, setInviteCode] = useState("");

  const setupReady = Boolean(isFirebaseConfigured && isGoogleSignInConfigured && auth && db);
  const activeBaby = useMemo(() => {
    const activeId = profile?.activeBabyId ?? household?.activeBabyId ?? babies[0]?.id;
    return babies.find((baby) => baby.id === activeId) ?? babies[0] ?? null;
  }, [babies, household?.activeBabyId, profile?.activeBabyId]);

  const latestFeed = useMemo(() => latestEventOfTypes(events, ["feed_breast", "feed_bottle"]), [events]);
  const latestDiaper = useMemo(() => latestEventOfTypes(events, ["diaper"]), [events]);
  const currentSleep = useMemo(() => activeSleepEvent(events), [events]);
  const latestSleep = useMemo(() => latestEventOfTypes(events, ["sleep"]), [events]);
  const todaySummary = useMemo(
    () => (activeBaby ? summarizeEventsForDate(events, activeBaby.id) : null),
    [activeBaby, events],
  );
  const sleepPrediction = useMemo(
    () => (currentSleep ? null : predictNextSleep(activeBaby, events)),
    [activeBaby, currentSleep, events],
  );

  useEffect(() => {
    if (!auth) {
      setIsBooting(false);
      return undefined;
    }
    return onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setIsBooting(false);
      if (nextUser && db) ensureUserProfile(db, nextUser).catch((error) => setMessage(String(error)));
    });
  }, []);

  useEffect(() => {
    if (!db || !user) {
      setProfile(null);
      setProfileLoaded(false);
      return undefined;
    }
    setProfileLoaded(false);
    return subscribeToUserProfile(db, user.uid, (nextProfile) => {
      setProfile(nextProfile);
      setProfileLoaded(true);
    });
  }, [user]);

  useEffect(() => {
    if (!db || !profile?.activeHouseholdId) {
      setHousehold(null);
      setHouseholdLoaded(false);
      return undefined;
    }
    setHouseholdLoaded(false);
    return subscribeToHousehold(db, profile.activeHouseholdId, (nextHousehold) => {
      setHousehold(nextHousehold);
      setHouseholdLoaded(true);
    });
  }, [profile?.activeHouseholdId]);

  useEffect(() => {
    if (!db || !profile?.activeHouseholdId) {
      setBabies([]);
      return undefined;
    }
    return subscribeToBabies(db, profile.activeHouseholdId, setBabies);
  }, [profile?.activeHouseholdId]);

  useEffect(() => {
    if (!db || !profile?.activeHouseholdId || !activeBaby) {
      setEvents([]);
      return undefined;
    }
    return subscribeToBabyEvents(db, profile.activeHouseholdId, activeBaby.id, setEvents);
  }, [activeBaby?.id, profile?.activeHouseholdId]);

  const signInWithGoogle = async () => {
    if (!auth || !db || !setupReady) {
      setMessage("Add Firebase config and Google web client ID first.");
      return;
    }
    setIsBusy(true);
    setMessage(null);
    try {
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      const result = await GoogleSignin.signIn();
      if (result.type !== "success") {
        setMessage("Google sign-in was cancelled.");
        return;
      }
      if (!result.data.idToken) throw new Error("Google did not return an ID token.");
      await signInWithCredential(auth, GoogleAuthProvider.credential(result.data.idToken));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Google sign-in failed.");
    } finally {
      setIsBusy(false);
    }
  };

  const signOut = async () => {
    if (!auth) return;
    setIsBusy(true);
    try {
      await GoogleSignin.signOut().catch(() => undefined);
      await firebaseSignOut(auth);
      setProfile(null);
      setHousehold(null);
      setBabies([]);
      setEvents([]);
    } finally {
      setIsBusy(false);
    }
  };

  const createHouseholdWithName = async (name: string) => {
    if (!db || !user) return;
    setIsBusy(true);
    setMessage(null);
    try {
      await createHousehold(db, user, name);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not create household.");
    } finally {
      setIsBusy(false);
    }
  };

  const joinWithInvite = async () => {
    if (!db || !user) return;
    setIsBusy(true);
    setMessage(null);
    try {
      await joinHouseholdWithCode(db, user, inviteCode);
      setInviteCode("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not join household.");
    } finally {
      setIsBusy(false);
    }
  };

  const addBaby = async (input: { name: string; dueDate?: string; birthDate?: string }) => {
    if (!db || !user || !profile?.activeHouseholdId) return;
    setIsBusy(true);
    setMessage(null);
    try {
      const babyId = await createBaby(db, profile.activeHouseholdId, input);
      await updateActiveBaby(db, user.uid, profile.activeHouseholdId, babyId);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not add baby.");
    } finally {
      setIsBusy(false);
    }
  };

  const switchBaby = async (babyId: string) => {
    if (!db || !user || !profile?.activeHouseholdId) return;
    await updateActiveBaby(db, user.uid, profile.activeHouseholdId, babyId);
  };

  const logEvent = async (event: Omit<NewBabyEvent, "babyId" | "createdBy">) => {
    if (!db || !user || !profile?.activeHouseholdId || !activeBaby) return;
    await createBabyEvent(db, profile.activeHouseholdId, {
      ...event,
      babyId: activeBaby.id,
      createdBy: user.uid,
    });
  };

  const startSleep = async () => {
    await logEvent({
      type: "sleep",
      startedAt: Date.now(),
      endedAt: null,
      details: { sleepType: "unknown" },
      source: "timer",
      note: "",
    });
  };

  const endSleep = async () => {
    if (!db || !user || !profile?.activeHouseholdId || !currentSleep) return;
    await updateBabyEvent(db, profile.activeHouseholdId, currentSleep.id, {
      endedAt: Date.now(),
      updatedBy: user.uid,
    });
  };

  const deleteEvent = async (eventId: string) => {
    if (!db || !user || !profile?.activeHouseholdId) return;
    await softDeleteBabyEvent(db, profile.activeHouseholdId, eventId, user.uid);
  };

  const requestNotifications = async () => {
    const granted = await requestNotificationPermissions();
    setMessage(granted ? "Notifications enabled." : "Notifications were not enabled.");
  };

  const saveFeedingDefaults = async (input: { defaultBottleAmount: number; defaultBottleUnit: "ml" | "oz" }) => {
    if (!db || !profile?.activeHouseholdId) return;
    await updateFeedingDefaults(db, profile.activeHouseholdId, input);
    setMessage("Feeding defaults saved.");
  };

  const saveCareStage = async (careStage: "prebirth" | "postbirth") => {
    if (!db || !profile?.activeHouseholdId) return;
    await updateCareStage(db, profile.activeHouseholdId, careStage);
    setMessage(careStage === "prebirth" ? "Prebirth mode enabled." : "Postbirth mode enabled.");
  };

  const saveHospitalChecklistItem = async (itemId: string, isComplete: boolean) => {
    if (!db || !profile?.activeHouseholdId) return;
    await updateHospitalChecklistItem(db, profile.activeHouseholdId, itemId, isComplete);
  };

  return {
    activeBaby,
    babies,
    currentSleep,
    deleteEvent,
    events,
    household,
    householdLoaded,
    inviteCode,
    isBooting,
    isBusy,
    latestDiaper,
    latestFeed,
    latestSleep,
    logEvent,
    message,
    normalizedInviteCode: normalizeInviteCode(inviteCode),
    notificationPrefs: profile?.notificationPrefs ?? defaultNotificationPrefs(),
    profile,
    profileLoaded,
    requestNotifications,
    saveCareStage,
    saveFeedingDefaults,
    saveHospitalChecklistItem,
    setupReady,
    signInWithGoogle,
    signOut,
    sleepPrediction,
    startSleep,
    endSleep,
    switchBaby,
    todaySummary,
    user,
    addBaby,
    createHouseholdWithName,
    joinWithInvite,
    setInviteCode,
  };
}
