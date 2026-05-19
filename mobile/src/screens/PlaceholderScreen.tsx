import { StyleSheet, Text, View } from "react-native";

import { AppBackground } from "../ui/AppBackground";
import { Panel } from "../ui/Panel";
import { fonts } from "../ui/typography";
import { theme } from "../ui/theme";

export function PlaceholderScreen({ title }: { title: string }) {
  return (
    <View style={styles.safe}>
      <AppBackground />
      <View style={styles.root}>
        <Text style={styles.h1}>{title}</Text>
        <Panel>
          <Text style={styles.text}>Экран в процессе переноса 1:1.</Text>
        </Panel>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.bg },
  root: { flex: 1, padding: 16, gap: 12 },
  h1: { color: theme.ink, fontSize: 24, fontFamily: fonts.display.bold },
  text: { color: theme.muted, fontFamily: fonts.body.regular },
});

