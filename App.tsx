import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { Card } from "./src/components/Card";
import { Screen } from "./src/components/Screen";
import { useBabySession } from "./src/hooks/useBabySession";
import { BabySetupScreen } from "./src/screens/BabySetupScreen";
import { DashboardScreen } from "./src/screens/DashboardScreen";
import { HouseholdSetupScreen } from "./src/screens/HouseholdSetupScreen";
import { SignInScreen } from "./src/screens/SignInScreen";
import { colors, radii, shadow } from "./src/styles/theme";

export type AppTab = "overview" | "sleep" | "feeding" | "cleaning" | "notes" | "contractions" | "checklist" | "settings";

const POSTBIRTH_TABS: Array<{ key: AppTab; label: string; icon: keyof typeof MaterialCommunityIcons.glyphMap }> = [
  { key: "overview", label: "Overview", icon: "view-dashboard-outline" },
  { key: "sleep", label: "Sleep", icon: "moon-waning-crescent" },
  { key: "feeding", label: "Feeding", icon: "baby-bottle-outline" },
  { key: "cleaning", label: "Cleaning", icon: "water-outline" },
  { key: "notes", label: "Notes", icon: "notebook-outline" },
  { key: "settings", label: "Settings", icon: "cog-outline" },
];

const PREBIRTH_TABS: Array<{ key: AppTab; label: string; icon: keyof typeof MaterialCommunityIcons.glyphMap }> = [
  { key: "contractions", label: "Contractions", icon: "timer-outline" },
  { key: "checklist", label: "Hospital", icon: "clipboard-check-outline" },
  { key: "settings", label: "Settings", icon: "cog-outline" },
];

export default function App() {
  return (
    <SafeAreaProvider>
      <AppContent />
    </SafeAreaProvider>
  );
}

function AppContent() {
  const session = useBabySession();
  const [route, setRoute] = useState<AppTab>("overview");
  const careStage = session.household?.settings?.careStage ?? "postbirth";
  const tabs = useMemo(() => (careStage === "prebirth" ? PREBIRTH_TABS : POSTBIRTH_TABS), [careStage]);

  useEffect(() => {
    if (!tabs.some((tab) => tab.key === route)) {
      setRoute(tabs[0].key);
    }
  }, [route, tabs]);

  if (session.isBooting) {
    return (
      <Screen>
        <Loading label="Checking your session" />
      </Screen>
    );
  }

  if (!session.user) {
    return (
      <Screen>
        <StatusBar style="dark" />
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
        <Loading label="Loading your profile" />
      </Screen>
    );
  }

  if (!session.profile?.activeHouseholdId) {
    return (
      <Screen>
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
        <Loading label="Loading household" />
      </Screen>
    );
  }

  if (!session.activeBaby) {
    return (
      <Screen>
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
      <StatusBar style="dark" />
      <Screen>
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
      </Screen>
      <BottomTabs active={route} onChange={setRoute} tabs={tabs} />
    </View>
  );
}

function Loading({ label }: { label: string }) {
  return (
    <Card>
      <ActivityIndicator color={colors.ink} />
      <Text style={styles.loadingText}>{label}</Text>
    </Card>
  );
}

function BottomTabs({
  active,
  onChange,
  tabs,
}: {
  active: AppTab;
  onChange: (tab: AppTab) => void;
  tabs: Array<{ key: AppTab; label: string; icon: keyof typeof MaterialCommunityIcons.glyphMap }>;
}) {
  const insets = useSafeAreaInsets();
  return (
    <SafeAreaView edges={["bottom", "left", "right"]} style={styles.navSafe}>
      <View style={[styles.bottomNav, { paddingBottom: Math.max(8, insets.bottom ? 0 : 8) }]}>
        {tabs.map((tab) => {
          const isActive = active === tab.key;
          return (
            <Pressable
              key={tab.key}
              onPress={() => onChange(tab.key)}
              style={({ pressed }) => [styles.navItem, isActive && styles.navItemActive, pressed && styles.navItemPressed]}
            >
              <View style={[styles.iconShell, isActive && styles.iconShellActive]}>
                <MaterialCommunityIcons
                  name={tab.icon}
                  size={21}
                  color={isActive ? colors.paper : colors.muted}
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

const styles = StyleSheet.create({
  app: {
    backgroundColor: colors.background,
    flex: 1,
  },
  loadingText: {
    color: colors.muted,
    fontSize: 16,
    fontWeight: "800",
    textAlign: "center",
  },
  navSafe: {
    backgroundColor: colors.background,
  },
  bottomNav: {
    backgroundColor: colors.paper,
    borderColor: colors.line,
    borderRadius: radii.xl,
    borderWidth: 1,
    flexDirection: "row",
    gap: 3,
    marginHorizontal: 12,
    marginTop: 6,
    paddingHorizontal: 6,
    paddingTop: 8,
    ...shadow,
  },
  navItem: {
    alignItems: "center",
    flex: 1,
    gap: 3,
    minHeight: 56,
    paddingHorizontal: 2,
    paddingVertical: 4,
  },
  navItemActive: {},
  navItemPressed: {
    opacity: 0.75,
  },
  iconShell: {
    alignItems: "center",
    borderRadius: 999,
    height: 32,
    justifyContent: "center",
    width: 42,
  },
  iconShellActive: {
    backgroundColor: colors.ink,
  },
  navLabel: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: "900",
  },
  navLabelActive: {
    color: colors.ink,
  },
});
