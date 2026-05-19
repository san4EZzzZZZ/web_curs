import { StyleSheet } from "react-native";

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
    fontWeight: "800",
  },
  disabled: {
    opacity: 0.55,
  },
});

