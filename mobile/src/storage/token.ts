import AsyncStorage from "@react-native-async-storage/async-storage";

const STORAGE_KEY = "tms_token";

export async function getToken(): Promise<string> {
  try {
    return (await AsyncStorage.getItem(STORAGE_KEY)) || "";
  } catch {
    return "";
  }
}

export async function setToken(token: string): Promise<void> {
  if (!token) {
    await AsyncStorage.removeItem(STORAGE_KEY);
    return;
  }
  await AsyncStorage.setItem(STORAGE_KEY, token);
}

