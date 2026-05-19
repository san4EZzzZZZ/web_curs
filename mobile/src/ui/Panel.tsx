import { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { theme } from "./theme";

export function Panel({ children, padding = 20 }: { children: ReactNode; padding?: number }) {
  return <View style={[styles.panel, { padding }]}>{children}</View>;
}

const styles = StyleSheet.create({
  panel: {
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: theme.radius,
    shadowColor: "#0E1528",
    shadowOpacity: 0.12,
    shadowRadius: 50,
    shadowOffset: { width: 0, height: 20 },
    elevation: 4,
  },
});

