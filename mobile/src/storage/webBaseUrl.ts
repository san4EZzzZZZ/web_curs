import AsyncStorage from "@react-native-async-storage/async-storage";

const STORAGE_KEY = "tms_web_base_url";

export async function getWebBaseUrlOverride(): Promise<string> {
  try {
    return (await AsyncStorage.getItem(STORAGE_KEY)) || "";
  } catch {
    return "";
  }
}

export async function setWebBaseUrlOverride(url: string): Promise<void> {
  const value = String(url || "").trim();
  if (!value) {
    await AsyncStorage.removeItem(STORAGE_KEY);
    return;
  }
  await AsyncStorage.setItem(STORAGE_KEY, value);
}

