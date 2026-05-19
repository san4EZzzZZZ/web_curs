import Constants from "expo-constants";
import { Platform } from "react-native";

function normalizeBaseUrl(value: string): string {
  const trimmed = String(value || "").trim();
  if (!trimmed) return "";
  // Ignore Expo template placeholders like ${EXPO_PUBLIC_WEB_BASE_URL}
  if (trimmed.includes("${") && trimmed.includes("}")) return "";
  return trimmed.replace(/\/+$/, "");
}

function ensureHttp(url: string): string {
  const trimmed = normalizeBaseUrl(url);
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `http://${trimmed}`;
}

export function getWebBaseUrl(): string {
  const envUrl = ensureHttp(process.env.EXPO_PUBLIC_WEB_BASE_URL || "");
  if (envUrl) return envUrl;

  const extraUrl = ensureHttp((Constants.expoConfig?.extra as any)?.webBaseUrl || "");
  if (extraUrl) return extraUrl;

  // Обычно backend уже раздаёт SPA на /
  const apiBaseUrl = ensureHttp(process.env.EXPO_PUBLIC_API_BASE_URL || "");
  if (apiBaseUrl) return apiBaseUrl;

  // Sensible emulator defaults.
  if (Platform.OS === "android") return "http://10.0.2.2:8000";
  return "http://localhost:8000";
}
