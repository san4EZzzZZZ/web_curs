import { StyleSheet, Text, View } from "react-native";

import { fonts } from "./typography";
import { theme } from "./theme";

type Kind = "status" | "priority";
type Value = "todo" | "in_progress" | "done" | "low" | "medium" | "high";

function palette(kind: Kind, value: Value): { bg: string; fg: string } {
  if (kind === "status") {
    if (value === "todo") return { bg: "#F2F4FA", fg: "#40507A" };
    if (value === "in_progress") return { bg: "#E5F4FF", fg: "#165B80" };
    return { bg: "#E9F7EE", fg: theme.ok };
  }
  // priority
  if (value === "low") return { bg: "#EEF4FF", fg: "#2851A3" };
  if (value === "medium") return { bg: "#FFF0D8", fg: "#925B00" };
  return { bg: "#FFE8E8", fg: "#9E2C2C" };
}

export function Badge({ kind, value, label }: { kind: Kind; value: Value; label: string }) {
  const p = palette(kind, value);
  return (
    <View style={[styles.badge, { backgroundColor: p.bg }]}>
      <Text style={[styles.text, { color: p.fg }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: "flex-start",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  text: {
    fontSize: 11,
    textTransform: "uppercase",
    fontFamily: fonts.body.black,
    letterSpacing: 0.4,
  },
});

