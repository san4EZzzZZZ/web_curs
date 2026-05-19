import { useMemo, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";

import { apiRequest } from "../api/client";
import { AuthLayout } from "../ui/AuthLayout";
import { IconInput } from "../ui/IconInput";
import { buttonStyles } from "../ui/buttons";
import { EyeIcon, EyeOffIcon, LockIcon, MailIcon, UserIcon } from "../ui/icons";
import { fonts } from "../ui/typography";
import { removeCyrillic } from "../utils/validators";

type TokenResponse = {
  access_token: string;
  token_type: string;
  user: { id: number; email: string; full_name: string; marketing_consent: boolean };
};

export function RegisterScreen({
  onAuthed,
  onGoLogin,
  initialEmail,
}: {
  onAuthed: (token: string) => Promise<void>;
  onGoLogin: () => void;
  initialEmail?: string;
}) {
  const [email, setEmail] = useState(initialEmail || "");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [consent, setConsent] = useState(true);
  const [error, setError] = useState("");
  const [nameError, setNameError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const emailDisabled = useMemo(() => !!initialEmail, [initialEmail]);

  async function onSubmit() {
    setError("");
    setNameError("");
    setPasswordError("");

    if (fullName.trim().length < 2) {
      setNameError("Длина имени не может быть меньше 2 символов");
      return;
    }
    if (password.trim().length < 8) {
      setPasswordError("Пароль должен содержать не менее 8 символов");
      return;
    }
    if (!email.trim()) {
      setError("Введите email");
      return;
    }

    setBusy(true);
    try {
      const data = await apiRequest<TokenResponse>("/auth/register", {
        method: "POST",
        body: { email: email.trim(), full_name: fullName.trim(), password, marketing_consent: consent },
      });
      await onAuthed(data.access_token);
    } catch (e: any) {
      setError(e?.message || "Не удалось зарегистрироваться");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      title="Добро пожаловать!"
      subtitle="Заполните простую форму и откройте все возможности приложения."
      showSocial={false}
      showBack
      onBack={onGoLogin}
    >
      <IconInput
        icon={<MailIcon />}
        value={email}
        onChangeText={(v) => setEmail(removeCyrillic(v))}
        placeholder="Адрес электронной почты"
        keyboardType="email-address"
        disabled={emailDisabled}
      />
      <IconInput icon={<UserIcon />} value={fullName} onChangeText={(v) => { setFullName(v); if (nameError) setNameError(""); }} placeholder="Полное имя*" error={!!nameError} />
      {!!nameError && <Text style={[styles.authError, styles.nameError]}>{nameError}</Text>}
      <IconInput
        icon={<LockIcon />}
        value={password}
        onChangeText={(v) => {
          setPassword(removeCyrillic(v));
          if (passwordError) setPasswordError("");
        }}
        placeholder="Пароль*"
        secureTextEntry={!showPassword}
        error={!!passwordError}
        right={
          <Pressable onPress={() => setShowPassword((v) => !v)} style={styles.eyeBtn}>
            {showPassword ? <EyeIcon /> : <EyeOffIcon />}
          </Pressable>
        }
      />
      {!!passwordError && <Text style={styles.authError}>{passwordError}</Text>}

      <Pressable style={styles.consentRow} onPress={() => setConsent((v) => !v)}>
        <View style={[styles.checkbox, consent && styles.checkboxOn]}>
          {consent && <Text style={styles.checkboxTick}>✓</Text>}
        </View>
        <Text style={styles.consentText}>
          Я соглашаюсь получать информационные рассылки и уведомления о продукте.
        </Text>
      </Pressable>

      {!!error && <Text style={styles.authError}>{error}</Text>}

      <Pressable style={[buttonStyles.btn, buttonStyles.primary, (busy || !fullName.trim() || !password.trim()) && buttonStyles.disabled]} onPress={onSubmit} disabled={busy || !fullName.trim() || !password.trim()}>
        <Text style={buttonStyles.textPrimary}>{busy ? "..." : "Создать аккаунт"}</Text>
      </Pressable>

      <Pressable onPress={onGoLogin} disabled={busy}>
        <Text style={styles.link}>Уже есть аккаунт? Войти</Text>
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
  nameError: {
    marginTop: -10,
  },
  eyeBtn: {
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  consentRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    marginTop: 2,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: "#D7CDBB",
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  checkboxOn: {
    borderColor: "#FF7B2F",
    backgroundColor: "rgba(255, 123, 47, 0.12)",
  },
  checkboxTick: {
    color: "#FF7B2F",
    fontFamily: fonts.body.black,
    fontSize: 12,
    marginTop: -1,
  },
  consentText: {
    flex: 1,
    color: "#5F584D",
    fontFamily: fonts.body.semibold,
    fontSize: 12,
    lineHeight: 16,
  },
  link: {
    color: "#5F584D",
    textAlign: "center",
    marginTop: 16,
    fontFamily: fonts.body.bold,
  },
});
