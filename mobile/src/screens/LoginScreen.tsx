import { useEffect, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";

import { apiRequest } from "../api/client";
import { AuthLayout } from "../ui/AuthLayout";
import { IconInput } from "../ui/IconInput";
import { buttonStyles } from "../ui/buttons";
import { EyeIcon, EyeOffIcon, LockIcon, MailIcon } from "../ui/icons";
import { fonts } from "../ui/typography";
import { isValidEmail, removeCyrillic } from "../utils/validators";

type TokenResponse = {
  access_token: string;
  token_type: string;
  user: { id: number; email: string; full_name: string; marketing_consent: boolean };
};

export function LoginScreen({
  onAuthed,
  onGoRegister,
}: {
  onAuthed: (token: string) => Promise<void>;
  onGoRegister: (email?: string) => void;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [step, setStep] = useState<"email" | "password">("email");
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (error) setError("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [email, password]);

  async function onSubmit() {
    setBusy(true);
    try {
      if (step === "email") {
        if (!email.trim()) {
          setError("Введите email");
          return;
        }
        if (!isValidEmail(email)) {
          setError("Некорректный email");
          return;
        }
        const check = await apiRequest<{ exists: boolean }>("/auth/check-email", {
          method: "POST",
          body: { email: email.trim() },
        });
        if (check?.exists === true) {
          setStep("password");
        } else {
          onGoRegister(email.trim());
        }
        return;
      }

      if (!password.trim()) {
        setError("Введите пароль");
        return;
      }
      const data = await apiRequest<TokenResponse>("/auth/login", {
        method: "POST",
        body: { email: email.trim(), password },
      });
      await onAuthed(data.access_token);
    } catch (e: any) {
      setError(e?.message || "Не удалось войти");
    } finally {
      setBusy(false);
    }
  }

  if (step === "email") {
    return (
      <AuthLayout
        title="Введите адрес электронной почты"
        subtitle="Вы будете перенаправлены на экран входа, если у вас уже есть аккаунт, или на экран регистрации, если вы новый пользователь."
      >
        <IconInput
          icon={<MailIcon />}
          value={email}
          onChangeText={(v) => setEmail(removeCyrillic(v))}
          placeholder="Адрес электронной почты"
          keyboardType="email-address"
          onClear={() => setEmail("")}
          error={!!error}
        />
        {!!error && <Text style={styles.authError}>{error}</Text>}
        <Pressable style={[buttonStyles.btn, buttonStyles.primary, busy && buttonStyles.disabled]} onPress={onSubmit} disabled={busy}>
          <Text style={buttonStyles.textPrimary}>Продолжить</Text>
        </Pressable>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="С возвращением!"
      subtitle="Введите пароль для входа в аккаунт."
      showSocial={false}
      showBack
      onBack={() => setStep("email")}
    >
      <IconInput icon={<MailIcon />} value={email} disabled />
      <IconInput
        icon={<LockIcon />}
        value={password}
        onChangeText={(v) => setPassword(removeCyrillic(v))}
        placeholder="Пароль*"
        secureTextEntry={!showPassword}
        error={!!error}
        right={
          <Pressable onPress={() => setShowPassword((v) => !v)} style={styles.eyeBtn}>
            {showPassword ? <EyeIcon /> : <EyeOffIcon />}
          </Pressable>
        }
      />
      {!!error && <Text style={styles.authError}>{error}</Text>}
      <Pressable style={[buttonStyles.btn, buttonStyles.primary, (!password.trim() || busy) && buttonStyles.disabled]} onPress={onSubmit} disabled={!password.trim() || busy}>
        <Text style={buttonStyles.textPrimary}>Войти</Text>
      </Pressable>
      <Pressable onPress={() => Alert.alert("Сброс пароля", "Экран восстановления пароля будет добавлен следующим шагом.")}>
        <Text style={styles.forgot}>Забыли пароль?</Text>
      </Pressable>
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  authError: {
    marginTop: -8,
    color: "#FF3B57",
    fontSize: 12,
    fontFamily: fonts.body.bold,
  },
  eyeBtn: {
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  forgot: {
    textAlign: "center",
    marginTop: 18,
    color: "#5F584D",
    fontSize: 13,
    fontFamily: fonts.body.bold,
  },
});
