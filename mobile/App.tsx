import { NavigationContainer } from "@react-navigation/native";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, SafeAreaView, StyleSheet, View } from "react-native";

import { AppNavigator } from "./src/navigation/AppNavigator";
import { getToken, setToken } from "./src/storage/token";

export default function App() {
  const [booting, setBooting] = useState(true);
  const [token, setTokenState] = useState<string>("");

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

  if (booting) {
    return (
      <SafeAreaView style={styles.boot}>
        <ActivityIndicator size="large" color="#E7EEF8" />
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <NavigationContainer>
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
