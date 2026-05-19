import { StyleSheet } from "react-native";
import { fonts } from "./typography";

export const buttonStyles = StyleSheet.create({
  btn: {
    borderRadius: 8,
    minHeight: 42,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  primary: {
    backgroundColor: "#1057FF",
  },
  textPrimary: {
    color: "#FFFFFF",
    fontFamily: fonts.body.bold,
  },
  disabled: {
    opacity: 0.55,
  },
});
