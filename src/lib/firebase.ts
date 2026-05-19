import AsyncStorage from "@react-native-async-storage/async-storage";
import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, getReactNativePersistence, initializeAuth, type Auth } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";

import { firebaseConfig, isFirebaseConfigured } from "../config/firebaseConfig";

type FirebaseServices = {
  app: FirebaseApp | null;
  auth: Auth | null;
  db: Firestore | null;
};

const createAuth = (app: FirebaseApp): Auth => {
  try {
    return initializeAuth(app, {
      persistence: getReactNativePersistence(AsyncStorage),
    });
  } catch (error) {
    if ((error as { code?: string }).code === "auth/already-initialized") return getAuth(app);
    throw error;
  }
};

const createFirebaseServices = (): FirebaseServices => {
  if (!isFirebaseConfigured) return { app: null, auth: null, db: null };
  const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  return { app, auth: createAuth(app), db: getFirestore(app) };
};

export const firebaseServices = createFirebaseServices();
