import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import {
  SafeAreaProvider,
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

import { Card } from "./src/components/Card";
import { Screen } from "./src/components/Screen";
import { MonitorScreen } from "./src/features/monitor/MonitorScreen";
import { useBabySession } from "./src/hooks/useBabySession";
import { firebaseServices } from "./src/lib/firebase";
import { BabySetupScreen } from "./src/screens/BabySetupScreen";
import { DashboardScreen } from "./src/screens/DashboardScreen";
import { HouseholdSetupScreen } from "./src/screens/HouseholdSetupScreen";
import { SignInScreen } from "./src/screens/SignInScreen";
import {
  radii,
  shadowFor,
  typography,
  type ThemePalette,
} from "./src/styles/theme";
import { AppThemeProvider, useAppTheme } from "./src/styles/ThemeProvider";

export type AppTab =
  | "overview"
  | "monitor"
  | "sleep"
  | "feeding"
  | "cleaning"
  | "notes"
  | "contractions"
  | "checklist"
  | "settings";

type NavItem = {
  key: AppTab | "more";
  label: string;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
};

const POSTBIRTH_NAV: NavItem[] = [
  { key: "overview", label: "Overview", icon: "home-variant-outline" },
  { key: "monitor", label: "Monitor", icon: "access-point" },
  { key: "sleep", label: "Sleep", icon: "moon-waning-crescent" },
  { key: "more", label: "More", icon: "dots-horizontal" },
];

const POSTBIRTH_MORE: Array<NavItem & { key: AppTab }> = [
  { key: "feeding", label: "Feeding", icon: "baby-bottle-outline" },
  { key: "cleaning", label: "Diapers", icon: "water-outline" },
  { key: "notes", label: "Notes", icon: "notebook-outline" },
  { key: "settings", label: "Settings", icon: "cog-outline" },
];

const PREBIRTH_NAV: Array<NavItem & { key: AppTab }> = [
  { key: "contractions", label: "Contractions", icon: "timer-outline" },
  { key: "checklist", label: "Hospital", icon: "clipboard-check-outline" },
  { key: "settings", label: "Settings", icon: "cog-outline" },
];

const POSTBIRTH_ROUTES: AppTab[] = [
  "overview",
  "monitor",
  "sleep",
  "feeding",
  "cleaning",
  "notes",
  "settings",
];
const PREBIRTH_ROUTES: AppTab[] = ["contractions", "checklist", "settings"];

export default function App() {
  return (
    <SafeAreaProvider>
      <AppThemeProvider>
        <AppContent />
      </AppThemeProvider>
    </SafeAreaProvider>
  );
}

function AppContent() {
  const session = useBabySession();
  const { palette, setMode } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const [route, setRoute] = useState<AppTab>("overview");
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const careStage = session.household?.settings?.careStage ?? "postbirth";
  const isPrebirth = careStage === "prebirth";
  const availableRoutes = isPrebirth ? PREBIRTH_ROUTES : POSTBIRTH_ROUTES;
  const navItems = isPrebirth ? PREBIRTH_NAV : POSTBIRTH_NAV;

  const changeRoute = (nextRoute: AppTab) => {
    setIsMoreOpen(false);
    if (nextRoute !== "monitor") setMode("atlas");
    setRoute(nextRoute);
  };

  useEffect(() => {
    if (!availableRoutes.includes(route)) {
      changeRoute(availableRoutes[0]);
    }
  }, [availableRoutes, route]);

  useEffect(() => {
    const canRenderMonitor = Boolean(
      route === "monitor" &&
        !session.isBooting &&
        session.user &&
        session.profileLoaded &&
        session.profile?.activeHouseholdId &&
        session.householdLoaded &&
        session.activeBaby,
    );
    if (!canRenderMonitor) setMode("atlas");
  }, [
    route,
    session.activeBaby,
    session.householdLoaded,
    session.isBooting,
    session.profile?.activeHouseholdId,
    session.profileLoaded,
    session.user,
    setMode,
  ]);

  const statusBar = (
    <StatusBar
      backgroundColor={palette.background}
      style={palette.isDark ? "light" : "dark"}
    />
  );

  if (session.isBooting) {
    return (
      <Screen>
        {statusBar}
        <Loading label="Checking your session" />
      </Screen>
    );
  }

  if (!session.user) {
    return (
      <Screen>
        {statusBar}
        <SignInScreen
          isBusy={session.isBusy}
          message={session.message}
          onGoogleSignIn={session.signInWithGoogle}
          setupReady={session.setupReady}
        />
      </Screen>
    );
  }

  if (!session.profileLoaded) {
    return (
      <Screen>
        {statusBar}
        <Loading label="Loading your profile" />
      </Screen>
    );
  }

  if (!session.profile?.activeHouseholdId) {
    return (
      <Screen>
        {statusBar}
        <HouseholdSetupScreen
          inviteCode={session.inviteCode}
          isBusy={session.isBusy}
          message={session.message}
          normalizedInviteCode={session.normalizedInviteCode}
          onCreateHousehold={session.createHouseholdWithName}
          onInviteCodeChange={session.setInviteCode}
          onJoinInvite={session.joinWithInvite}
          onSignOut={session.signOut}
        />
      </Screen>
    );
  }

  if (!session.householdLoaded) {
    return (
      <Screen>
        {statusBar}
        <Loading label="Loading household" />
      </Screen>
    );
  }

  if (!session.activeBaby) {
    return (
      <Screen>
        {statusBar}
        <BabySetupScreen
          isBusy={session.isBusy}
          message={session.message}
          onAddBaby={session.addBaby}
          onSignOut={session.signOut}
        />
      </Screen>
    );
  }

  return (
    <View style={styles.app}>
      {statusBar}
      <Screen>
        {route === "monitor" ? (
          firebaseServices.db ? (
            <MonitorScreen
              activeBaby={session.activeBaby}
              canRunStation={["owner", "caregiver"].includes(
                session.household?.memberRoles[session.user.uid] ?? "viewer",
              )}
              db={firebaseServices.db}
              householdId={session.profile.activeHouseholdId}
              key={`${session.user.uid}:${session.profile.activeHouseholdId}:${session.activeBaby.id}`}
              userId={session.user.uid}
            />
          ) : (
            <Card>
              <Text style={styles.loadingText}>
                Firebase must be configured before the sound monitor can connect.
              </Text>
            </Card>
          )
        ) : (
          <DashboardScreen
            activeBaby={session.activeBaby}
            activeTab={route}
            currentSleep={session.currentSleep}
            events={session.events}
            household={session.household}
            latestDiaper={session.latestDiaper}
            latestFeed={session.latestFeed}
            message={session.message}
            onDeleteEvent={session.deleteEvent}
            onEndSleep={session.endSleep}
            onLogEvent={session.logEvent}
            onRequestNotifications={session.requestNotifications}
            onSaveCareStage={session.saveCareStage}
            onSaveFeedingDefaults={session.saveFeedingDefaults}
            onSaveHospitalChecklistItem={session.saveHospitalChecklistItem}
            onSignOut={session.signOut}
            onStartSleep={session.startSleep}
            sleepPrediction={session.sleepPrediction}
            summary={session.todaySummary}
          />
        )}
      </Screen>
      <BottomTabs
        active={route}
        onChange={changeRoute}
        onMore={() => setIsMoreOpen(true)}
        tabs={navItems}
      />
      <MoreMenu
        active={route}
        isOpen={isMoreOpen}
        onChange={changeRoute}
        onClose={() => setIsMoreOpen(false)}
      />
    </View>
  );
}

function Loading({ label }: { label: string }) {
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  return (
    <Card>
      <ActivityIndicator color={palette.signal} />
      <Text style={styles.loadingText}>{label}</Text>
    </Card>
  );
}

function BottomTabs({
  active,
  onChange,
  onMore,
  tabs,
}: {
  active: AppTab;
  onChange: (tab: AppTab) => void;
  onMore: () => void;
  tabs: NavItem[];
}) {
  const insets = useSafeAreaInsets();
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const isMoreRoute = POSTBIRTH_MORE.some((item) => item.key === active);

  return (
    <SafeAreaView edges={["bottom", "left", "right"]} style={styles.navSafe}>
      <View style={[styles.bottomNav, { paddingBottom: Math.max(8, insets.bottom ? 0 : 8) }]}>
        {tabs.map((tab) => {
          const isActive = tab.key === "more" ? isMoreRoute : active === tab.key;
          return (
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              key={tab.key}
              onPress={() => (tab.key === "more" ? onMore() : onChange(tab.key))}
              style={({ pressed }) => [styles.navItem, pressed && styles.navItemPressed]}
            >
              <View style={[styles.iconShell, isActive && styles.iconShellActive]}>
                <MaterialCommunityIcons
                  name={tab.icon}
                  size={21}
                  color={isActive ? palette.buttonText : palette.muted}
                />
              </View>
              <Text numberOfLines={1} style={[styles.navLabel, isActive && styles.navLabelActive]}>
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

function MoreMenu({
  active,
  isOpen,
  onChange,
  onClose,
}: {
  active: AppTab;
  isOpen: boolean;
  onChange: (tab: AppTab) => void;
  onClose: () => void;
}) {
  const { palette } = useAppTheme();
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => createStyles(palette), [palette]);

  return (
    <Modal animationType="fade" onRequestClose={onClose} transparent visible={isOpen}>
      <View style={styles.modalRoot}>
        <Pressable accessibilityLabel="Close menu" onPress={onClose} style={StyleSheet.absoluteFill} />
        <View style={[styles.moreSheet, { paddingBottom: 18 + insets.bottom }]}>
            <View style={styles.sheetHandle} />
            <Text style={styles.moreEyebrow}>TINY DAYS</Text>
            <Text style={styles.moreTitle}>More care tools</Text>
            <View style={styles.moreGrid}>
              {POSTBIRTH_MORE.map((item) => {
                const isActive = item.key === active;
                return (
                  <Pressable
                    key={item.key}
                    onPress={() => onChange(item.key)}
                    style={({ pressed }) => [
                      styles.moreItem,
                      isActive && styles.moreItemActive,
                      pressed && styles.navItemPressed,
                    ]}
                  >
                    <View style={[styles.moreIcon, isActive && styles.moreIconActive]}>
                      <MaterialCommunityIcons
                        color={isActive ? palette.buttonText : palette.ink}
                        name={item.icon}
                        size={23}
                      />
                    </View>
                    <Text style={styles.moreLabel}>{item.label}</Text>
                  </Pressable>
                );
              })}
            </View>
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (palette: ThemePalette) =>
  StyleSheet.create({
    app: {
      backgroundColor: palette.background,
      flex: 1,
    },
    loadingText: {
      color: palette.muted,
      fontFamily: typography.bodyMedium,
      fontSize: 15,
      lineHeight: 22,
      textAlign: "center",
    },
    navSafe: {
      backgroundColor: palette.background,
    },
    bottomNav: {
      ...shadowFor(palette),
      backgroundColor: palette.surfaceRaised,
      borderColor: palette.line,
      borderRadius: radii.xl,
      borderWidth: 1,
      flexDirection: "row",
      marginHorizontal: 14,
      marginTop: 6,
      paddingHorizontal: 8,
      paddingTop: 8,
    },
    navItem: {
      alignItems: "center",
      flex: 1,
      gap: 3,
      minHeight: 56,
      paddingHorizontal: 4,
      paddingVertical: 4,
    },
    navItemPressed: {
      opacity: 0.7,
    },
    iconShell: {
      alignItems: "center",
      borderRadius: radii.full,
      height: 32,
      justifyContent: "center",
      width: 48,
    },
    iconShellActive: {
      backgroundColor: palette.button,
    },
    navLabel: {
      color: palette.muted,
      fontFamily: typography.bodyMedium,
      fontSize: 11,
    },
    navLabelActive: {
      color: palette.ink,
    },
    modalRoot: {
      backgroundColor: palette.overlay,
      flex: 1,
      justifyContent: "flex-end",
    },
    moreSheet: {
      backgroundColor: palette.surfaceRaised,
      borderColor: palette.line,
      borderTopLeftRadius: 30,
      borderTopRightRadius: 30,
      borderWidth: 1,
      gap: 8,
      paddingHorizontal: 20,
      paddingTop: 10,
    },
    sheetHandle: {
      alignSelf: "center",
      backgroundColor: palette.lineStrong,
      borderRadius: radii.full,
      height: 4,
      marginBottom: 8,
      width: 42,
    },
    moreEyebrow: {
      color: palette.signal,
      fontFamily: typography.bodyMedium,
      fontSize: 11,
      letterSpacing: 1.4,
    },
    moreTitle: {
      color: palette.ink,
      fontFamily: typography.display,
      fontSize: 28,
      lineHeight: 34,
    },
    moreGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 10,
      marginTop: 8,
    },
    moreItem: {
      alignItems: "center",
      backgroundColor: palette.surfaceMuted,
      borderColor: palette.line,
      borderRadius: radii.lg,
      borderWidth: 1,
      flexBasis: "47%",
      flexGrow: 1,
      gap: 8,
      padding: 16,
    },
    moreItemActive: {
      borderColor: palette.signal,
    },
    moreIcon: {
      alignItems: "center",
      backgroundColor: palette.surfaceRaised,
      borderRadius: radii.full,
      height: 44,
      justifyContent: "center",
      width: 44,
    },
    moreIconActive: {
      backgroundColor: palette.button,
    },
    moreLabel: {
      color: palette.ink,
      fontFamily: typography.bodyMedium,
      fontSize: 14,
    },
  });
