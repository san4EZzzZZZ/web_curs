import { LinearGradient } from "expo-linear-gradient";
import { ReactNode } from "react";
import { Dimensions, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { SocialButtons } from "./SocialButtons";
import { fonts } from "./typography";

type Props = {
  title: string;
  subtitle: string;
  children: ReactNode;
  showSocial?: boolean;
  showBack?: boolean;
  onBack?: () => void;
};

export function AuthLayout({ title, subtitle, children, showSocial = true, showBack = false, onBack }: Props) {
  return (
    <View style={styles.root}>
      <View style={styles.bodyBg} />
      <View pointerEvents="none" style={styles.shapes}>
        <LinearGradient colors={["#FFE073", "#FF7A59"]} start={[0.1, 0.1]} end={[1, 1]} style={styles.shapeA} />
        <LinearGradient colors={["#5EC6FF", "#4D79FF"]} start={[0.1, 0.1]} end={[1, 1]} style={styles.shapeB} />
        <LinearGradient colors={["rgba(255,229,217,0.95)", "rgba(255,229,217,0)"]} style={styles.radialA} />
        <LinearGradient colors={["rgba(223,232,255,0.95)", "rgba(223,232,255,0)"]} style={styles.radialB} />
      </View>

      {showBack && (
        <View style={styles.backWrap}>
          <Pressable onPress={onBack} style={styles.backBtn} accessibilityRole="button" accessibilityLabel="Назад">
            <Text style={styles.backIcon}>‹</Text>
          </Pressable>
        </View>
      )}

      <View pointerEvents="none" style={styles.brand}>
        <LinearGradient colors={["#FF7B2F", "#FFB36B"]} start={[0.1, 0.1]} end={[1, 1]} style={styles.logo}>
          <Text style={styles.logoCheck}>✓</Text>
        </LinearGradient>
        <Text style={styles.brandText}>Ticklt</Text>
      </View>

      <ScrollView contentContainerStyle={styles.shell} keyboardShouldPersistTaps="handled">
        <View style={styles.frame}>
          <View style={styles.panel}>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.subtitle}>{subtitle}</Text>
            <View style={styles.form}>{children}</View>

            {showSocial && (
              <>
                <View style={styles.divider}>
                  <View style={styles.dividerLine} />
                  <Text style={styles.dividerText}>или</Text>
                  <View style={styles.dividerLine} />
                </View>
                <SocialButtons />
              </>
            )}
          </View>

          <Text style={styles.legal}>
            Продолжая, вы соглашаетесь с{" "}
            <Text style={styles.legalLink}>публичной офертой</Text> и{" "}
            <Text style={styles.legalLink}>политикой конфиденциальности</Text>.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const W = Dimensions.get("window").width;
const MAX = Math.min(640, W - 32);

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#F7F3EC",
  },
  bodyBg: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "#F7F3EC",
  },
  shapes: {
    ...StyleSheet.absoluteFillObject,
    overflow: "hidden",
  },
  radialA: {
    position: "absolute",
    width: 520,
    height: 520,
    borderRadius: 520,
    left: -220,
    top: -220,
    opacity: 0.9,
  },
  radialB: {
    position: "absolute",
    width: 520,
    height: 520,
    borderRadius: 520,
    right: -240,
    top: -140,
    opacity: 0.9,
  },
  shapeA: {
    position: "absolute",
    width: 320,
    height: 320,
    borderRadius: 999,
    top: -100,
    right: -60,
    opacity: 0.85,
  },
  shapeB: {
    position: "absolute",
    width: 280,
    height: 280,
    borderRadius: 999,
    bottom: -110,
    left: -70,
    opacity: 0.85,
  },
  shell: {
    minHeight: "100%",
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
  },
  frame: {
    width: MAX,
    gap: 20,
    paddingTop: 84,
    paddingBottom: 20,
  },
  brand: {
    position: "absolute",
    top: 54,
    left: 0,
    right: 0,
    zIndex: 5,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  logo: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#FF6F3C",
    shadowOpacity: 0.35,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  logoCheck: {
    color: "#FFFFFF",
    fontWeight: "900",
    fontSize: 20,
    marginTop: -1,
  },
  brandText: {
    color: "#191510",
    fontSize: 28,
    fontFamily: fonts.display.bold,
    letterSpacing: -0.2,
  },
  panel: {
    backgroundColor: "#FFFAF2",
    borderWidth: 1,
    borderColor: "#D7CDBB",
    borderRadius: 16,
    padding: 28,
    shadowColor: "#0E1528",
    shadowOpacity: 0.12,
    shadowRadius: 50,
    shadowOffset: { width: 0, height: 20 },
    elevation: 8,
  },
  title: {
    textAlign: "center",
    color: "#191510",
    fontSize: 22,
    fontFamily: fonts.display.bold,
    marginTop: 6,
  },
  subtitle: {
    textAlign: "center",
    color: "#5F584D",
    fontSize: 16,
    marginTop: 16,
    marginBottom: 20,
    lineHeight: 22,
    fontFamily: fonts.body.regular,
  },
  form: {
    gap: 12,
  },
  divider: {
    marginTop: 18,
    marginBottom: 18,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: "#D7CDBB",
  },
  dividerText: {
    color: "#5F584D",
    fontFamily: fonts.body.bold,
  },
  legal: {
    textAlign: "center",
    color: "#5F584D",
    lineHeight: 20,
    fontFamily: fonts.body.semibold,
  },
  legalLink: {
    color: "#1057FF",
    fontFamily: fonts.body.black,
  },
  backWrap: {
    position: "absolute",
    top: 54,
    left: 24,
    zIndex: 6,
  },
  backBtn: {
    width: 46,
    height: 46,
    borderWidth: 1,
    borderColor: "#CFC4B2",
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  backIcon: {
    color: "#191510",
    fontSize: 24,
    fontFamily: fonts.body.black,
    marginTop: -2,
  },
});
