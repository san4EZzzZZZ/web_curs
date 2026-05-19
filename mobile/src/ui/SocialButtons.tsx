import { SvgXml } from "react-native-svg";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { mailruSvg, vkSvg, yandexSvg } from "../assets/socialSvgs";
import { fonts } from "./typography";

function SocialButton({ label, svg, svgSize }: { label: string; svg: string; svgSize: number }) {
  return (
    <Pressable style={[styles.btn, styles.disabled]} accessibilityRole="button">
      <View style={styles.icon}>
        <SvgXml xml={svg} width={svgSize} height={svgSize} />
      </View>
      <Text style={styles.text}>{label}</Text>
    </Pressable>
  );
}

export function SocialButtons() {
  return (
    <View style={styles.grid}>
      <SocialButton label="Продолжить с Mail.ru" svg={mailruSvg} svgSize={22} />
      <SocialButton label="Продолжить с Яндекс" svg={yandexSvg} svgSize={24} />
      <SocialButton label="Продолжить с VK" svg={vkSvg} svgSize={22} />
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    gap: 10,
  },
  btn: {
    minHeight: 42,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#D7CDBB",
    backgroundColor: "#FFFFFF",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingHorizontal: 14,
  },
  disabled: {
    opacity: 0.55,
  },
  icon: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  text: {
    color: "#191510",
    fontFamily: fonts.body.bold,
  },
});
