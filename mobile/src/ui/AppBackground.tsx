import { LinearGradient } from "expo-linear-gradient";
import { StyleSheet, View } from "react-native";

import { theme } from "./theme";

export function AppBackground() {
  return (
    <View pointerEvents="none" style={styles.root}>
      <View style={styles.base} />
      <LinearGradient colors={["#FFE5D9", "rgba(255,229,217,0)"]} style={styles.radialA} />
      <LinearGradient colors={["#DFE8FF", "rgba(223,232,255,0)"]} style={styles.radialB} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFillObject,
    overflow: "hidden",
  },
  base: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: theme.bg,
  },
  radialA: {
    position: "absolute",
    width: 680,
    height: 680,
    borderRadius: 680,
    left: -420,
    top: -420,
    opacity: 0.95,
  },
  radialB: {
    position: "absolute",
    width: 640,
    height: 640,
    borderRadius: 640,
    right: -420,
    top: -260,
    opacity: 0.95,
  },
});

