import { ReactNode } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { fonts } from "./typography";

type Props = {
  icon: ReactNode;
  value: string;
  onChangeText?: (value: string) => void;
  placeholder?: string;
  secureTextEntry?: boolean;
  keyboardType?: "default" | "email-address";
  disabled?: boolean;
  error?: boolean;
  right?: ReactNode;
  onClear?: () => void;
};

export function IconInput({
  icon,
  value,
  onChangeText,
  placeholder,
  secureTextEntry,
  keyboardType,
  disabled,
  error,
  right,
  onClear,
}: Props) {
  return (
    <View style={[styles.wrap, disabled && styles.disabled, error && styles.error]}>
      <View style={styles.icon}>{typeof icon === "string" ? <Text style={styles.iconText}>{icon}</Text> : icon}</View>
      <TextInput
        style={[styles.input, disabled && styles.inputDisabled]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#5F584D"
        secureTextEntry={secureTextEntry}
        keyboardType={keyboardType}
        autoCapitalize="none"
        editable={!disabled}
      />
      {right}
      {!!onClear && !!value && !disabled && (
        <Pressable onPress={onClear} style={styles.clear} accessibilityRole="button" accessibilityLabel="Очистить">
          <Text style={styles.clearText}>×</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: "relative",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderColor: "#D7CDBB",
    borderRadius: 12,
    backgroundColor: "#FFFAF2",
    paddingHorizontal: 14,
  },
  disabled: {
    backgroundColor: "#F0ECE4",
  },
  error: {
    borderColor: "#FF3B57",
  },
  icon: {
    width: 18,
    height: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  iconText: {
    color: "#5F584D",
    fontSize: 16,
    fontFamily: fonts.body.bold,
  },
  input: {
    flex: 1,
    color: "#191510",
    paddingVertical: 12,
    paddingRight: 26,
    fontSize: 15,
    fontFamily: fonts.body.black,
  },
  inputDisabled: {
    color: "#5F584D",
    fontFamily: fonts.body.bold,
  },
  clear: {
    position: "absolute",
    right: 10,
    top: "50%",
    marginTop: -14,
    width: 28,
    height: 28,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  clearText: {
    color: "#5F584D",
    fontSize: 26,
    lineHeight: 26,
    fontFamily: fonts.body.black,
  },
});
