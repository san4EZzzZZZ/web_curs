import "react-native-gesture-handler";

import { NavigationContainer, createNavigationContainerRef } from "@react-navigation/native";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, SafeAreaView, StyleSheet, View } from "react-native";
import { useFonts } from "expo-font";
import { Accelerometer } from "expo-sensors";
import {
  Manrope_400Regular,
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
} from "@expo-google-fonts/manrope";
import { SpaceGrotesk_700Bold, SpaceGrotesk_600SemiBold } from "@expo-google-fonts/space-grotesk";

import { AppNavigator, type RootStackParamList } from "./src/navigation/AppNavigator";
import { getToken, setToken } from "./src/storage/token";

const navigationRef = createNavigationContainerRef<RootStackParamList>();

export default function App() {
  const [booting, setBooting] = useState(true);
  const [token, setTokenState] = useState<string>("");

  const [fontsLoaded] = useFonts({
    Manrope_400Regular,
    Manrope_600SemiBold,
    Manrope_700Bold,
    Manrope_800ExtraBold,
    SpaceGrotesk_600SemiBold,
    SpaceGrotesk_700Bold,
  });

  useEffect(() => {
    let alive = true;
    (async () => {
      const stored = await getToken();
      if (!alive) return;
      setTokenState(stored || "");
      setBooting(false);
    })();
    return () => {
      alive = false;
    };
  }, []);

  const auth = useMemo(
    () => ({
      token,
      async signIn(nextToken: string) {
        await setToken(nextToken);
        setTokenState(nextToken);
      },
      async signOut() {
        await setToken("");
        setTokenState("");
      },
    }),
    [token]
  );

  useEffect(() => {
    if (!token) return;
    let lastShakeAt = 0;
    let unitMode: "g" | "ms2" | null = null;

    Accelerometer.setUpdateInterval(120);
    const sub = Accelerometer.addListener(({ x, y, z }) => {
      const mag = Math.sqrt((x || 0) ** 2 + (y || 0) ** 2 + (z || 0) ** 2);
      if (!unitMode) unitMode = mag > 3 ? "ms2" : "g";
      const threshold = unitMode === "ms2" ? 18 : 2.2;
      if (mag < threshold) return;

      const now = Date.now();
      if (now - lastShakeAt < 1200) return;
      lastShakeAt = now;

      if (!navigationRef.isReady()) return;
      const current = navigationRef.getCurrentRoute()?.name;
      if (current === "Register" || current === "Login") return;

      try {
        // Jump to Boards tab (kanban-style boards)
        (navigationRef as any).navigate("App", { screen: "Tabs", params: { screen: "Boards" } });
      } catch {
        // ignore
      }
    });

    return () => {
      sub.remove();
    };
  }, [token]);

  if (booting || !fontsLoaded) {
    return (
      <SafeAreaView style={styles.boot}>
        <ActivityIndicator size="large" color="#E7EEF8" />
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <NavigationContainer ref={navigationRef}>
        <AppNavigator auth={auth} />
      </NavigationContainer>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#0B0F14",
  },
  boot: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#0B0F14",
  },
});
