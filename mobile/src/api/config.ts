import Constants from "expo-constants";
import { Platform } from "react-native";

function normalizeBaseUrl(value: string): string {
  const trimmed = String(value || "").trim();
  if (!trimmed) return "";
  return trimmed.replace(/\/+$/, "");
}

export function getApiBaseUrl(): string {
  const envUrl = normalizeBaseUrl(process.env.EXPO_PUBLIC_API_BASE_URL || "");
  if (envUrl) return envUrl;

  const extraUrl = normalizeBaseUrl((Constants.expoConfig?.extra as any)?.apiBaseUrl || "");
  if (extraUrl) return extraUrl;

  // Fallback for simulators/emulators only.
  if (Platform.OS === "android") return "http://10.0.2.2:8000";
  return "http://localhost:8000";
}
