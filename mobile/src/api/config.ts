import Constants from "expo-constants";
import { Platform } from "react-native";

function normalizeBaseUrl(value: string): string {
  const trimmed = String(value || "").trim();
  if (!trimmed) return "";
  // Ignore template placeholders from app.json like "${EXPO_PUBLIC_API_BASE_URL}" / "{EXPO_PUBLIC_API_BASE_URL}"
  if ((trimmed.includes("${") && trimmed.includes("}")) || (trimmed.startsWith("{") && trimmed.endsWith("}"))) {
    return "";
  }
  return trimmed.replace(/\/+$/, "");
}

function inferHostFromExpo(): string {
  const hostUri =
    (Constants.expoConfig as any)?.hostUri ||
    (Constants as any)?.manifest2?.extra?.expoClient?.hostUri ||
    (Constants as any)?.manifest?.hostUri ||
    "";
  const raw = String(hostUri || "");
  if (!raw) return "";
  // hostUri обычно вида "192.168.0.10:19000" или "192.168.0.10:19000/--/..."
  const cleaned = raw.replace(/^https?:\/\//i, "");
  const host = cleaned.split("/")[0]?.split(":")[0] || "";
  // простая проверка, чтобы не схватить мусор
  if (!host || host.includes("localhost") || host.includes("127.0.0.1")) return "";
  return host;
}

export function getApiBaseUrl(): string {
  const envUrl = normalizeBaseUrl(process.env.EXPO_PUBLIC_API_BASE_URL || "");
  if (envUrl) return envUrl;

  const extraUrl = normalizeBaseUrl((Constants.expoConfig?.extra as any)?.apiBaseUrl || "");
  if (extraUrl) return extraUrl;

  // Android Emulator (в т.ч. запуск из Android Studio): всегда ходим на ПК через 10.0.2.2.
  if (Platform.OS === "android" && !(Constants as any).isDevice) {
    return "http://10.0.2.2:8000";
  }

  // Expo Go / dev на реальном устройстве: берем IP dev-сервера и меняем порт на backend.
  const inferredHost = inferHostFromExpo();
  if (inferredHost) return `http://${inferredHost}:8000`;

  // Last resort.
  if (Platform.OS === "android") return "http://10.0.2.2:8000";
  return "http://localhost:8000";
}
