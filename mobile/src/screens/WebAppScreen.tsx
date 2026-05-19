import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import WebView, { WebViewMessageEvent } from "react-native-webview";

import { getToken, setToken } from "../storage/token";
import { getWebBaseUrlOverride, setWebBaseUrlOverride } from "../storage/webBaseUrl";
import { getWebBaseUrl } from "../web/config";

type BridgeMessage =
  | { type: "token"; value: string }
  | { type: "log"; value: string };

function buildInjectedJavaScript(token: string) {
  const escapedToken = JSON.stringify(token || "");
  return `
  (function() {
    try {
      var KEY = "tms_token";
      var token = ${escapedToken};
      if (token) {
        try { localStorage.setItem(KEY, token); } catch (e) {}
      }

      function send(obj) {
        try { window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify(obj)); } catch (e) {}
      }

      var origSetItem = localStorage.setItem.bind(localStorage);
      var origRemoveItem = localStorage.removeItem.bind(localStorage);
      localStorage.setItem = function(k, v) {
        origSetItem(k, v);
        if (String(k) === KEY) send({ type: "token", value: String(v || "") });
      };
      localStorage.removeItem = function(k) {
        origRemoveItem(k);
        if (String(k) === KEY) send({ type: "token", value: "" });
      };

      window.addEventListener("storage", function(ev) {
        if (!ev || String(ev.key) !== KEY) return;
        send({ type: "token", value: String(ev.newValue || "") });
      });
    } catch (e) {}
  })();
  true;
  `;
}

export function WebAppScreen() {
  const [webBaseUrl, setWebBaseUrl] = useState<string>("");
  const [booting, setBooting] = useState(true);
  const [token, setTokenState] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string>("");
  const [reloadKey, setReloadKey] = useState(0);
  const webRef = useRef<WebView>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const stored = await getToken();
      const overrideUrl = await getWebBaseUrlOverride();
      const base = overrideUrl.trim() || getWebBaseUrl();
      if (!alive) return;
      setTokenState(stored || "");
      setWebBaseUrl(base);
      setBooting(false);
    })();
    return () => {
      alive = false;
    };
  }, []);

  const injected = useMemo(() => buildInjectedJavaScript(token), [token]);

  const onMessage = useCallback(async (event: WebViewMessageEvent) => {
    const raw = String(event.nativeEvent.data || "");
    let msg: BridgeMessage | null = null;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }
    if (!msg) return;
    if (msg.type === "token") {
      const next = String(msg.value || "");
      await setToken(next);
      setTokenState(next);
    }
  }, []);

  const url = `${String(webBaseUrl || "").replace(/\/+$/, "")}/`;
  const isValidUrl = /^https?:\/\/.+/i.test(url);

  if (booting) {
    return (
      <SafeAreaView style={styles.boot}>
        <ActivityIndicator size="large" color="#E7EEF8" />
      </SafeAreaView>
    );
  }

  if (!isValidUrl) {
    return (
      <SafeAreaView style={styles.settingsRoot}>
        <Text style={styles.settingsTitle}>Нужно указать адрес сервера</Text>
        <Text style={styles.settingsHint}>
          Введи адрес, где доступен backend (он же раздаёт веб‑интерфейс).
          {"\n"}Android эмулятор: http://10.0.2.2:8000
          {"\n"}iOS симулятор: http://localhost:8000
          {"\n"}Телефон: http://IP_ТВОЕГО_ПК:8000
        </Text>
        <TextInput
          style={styles.settingsInput}
          value={webBaseUrl}
          onChangeText={setWebBaseUrl}
          placeholder="http://10.0.2.2:8000"
          placeholderTextColor="#7A8798"
          autoCapitalize="none"
          autoCorrect={false}
        />
        <Pressable
          style={styles.settingsBtn}
          onPress={async () => {
            await setWebBaseUrlOverride(webBaseUrl);
            setReloadKey((v) => v + 1);
          }}
        >
          <Text style={styles.settingsBtnText}>Сохранить</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.root}>
      <WebView
        key={reloadKey}
        ref={webRef}
        source={{ uri: url }}
        onLoadStart={() => setLoading(true)}
        onLoadEnd={() => setLoading(false)}
        onError={(e) => {
          const desc = e?.nativeEvent?.description || "Ошибка загрузки";
          setLoadError(String(desc));
        }}
        onHttpError={(e) => {
          const status = e?.nativeEvent?.statusCode;
          setLoadError(`HTTP ${status || "error"}`);
        }}
        onMessage={onMessage}
        injectedJavaScript={injected}
        javaScriptEnabled
        domStorageEnabled
        allowsBackForwardNavigationGestures
        originWhitelist={["*"]}
        // Android часто требует явного mixedContentMode при http
        mixedContentMode="always"
        // iOS: localhost ok; на реальном устройстве нужен IP
      />

      {loading && (
        <View style={styles.loading}>
          <ActivityIndicator size="small" color="#E7EEF8" />
          <Text style={styles.loadingText}>Загрузка…</Text>
        </View>
      )}

      {!!loadError && (
        <View style={styles.error}>
          <Text style={styles.errorTitle}>Не удалось открыть {webBaseUrl}</Text>
          <Text style={styles.errorText}>{loadError}</Text>
          <View style={styles.errorActions}>
            <Pressable
              style={[styles.errorBtn, styles.errorBtnPrimary]}
              onPress={() => setReloadKey((v) => v + 1)}
            >
              <Text style={styles.errorBtnTextPrimary}>Повторить</Text>
            </Pressable>
            <Pressable
              style={styles.errorBtn}
              onPress={() => {
                Alert.alert("Сменить адрес", "Введи новый адрес сервера", [
                  { text: "Отмена", style: "cancel" },
                  {
                    text: "Сбросить",
                    style: "destructive",
                    onPress: async () => {
                      await setWebBaseUrlOverride("");
                      setWebBaseUrl(getWebBaseUrl());
                      setLoadError("");
                      setReloadKey((v) => v + 1);
                    },
                  },
                ]);
              }}
            >
              <Text style={styles.errorBtnText}>Сбросить URL</Text>
            </Pressable>
          </View>
        </View>
      )}

      <SafeAreaView pointerEvents="box-none" style={styles.fabWrap}>
        <Pressable
          style={styles.fab}
          onPress={() => {
            setLoadError("");
            setReloadKey((v) => v + 1);
          }}
        >
          <Text style={styles.fabText}>↻</Text>
        </Pressable>
      </SafeAreaView>

      {Platform.OS !== "web" && !/^https?:\/\//.test(webBaseUrl) && (
        <View style={styles.warn} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#0B0F14",
  },
  boot: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#0B0F14",
  },
  loading: {
    position: "absolute",
    top: 14,
    left: 14,
    right: 14,
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    backgroundColor: "rgba(17, 24, 36, 0.92)",
    borderWidth: 1,
    borderColor: "#1E2A3A",
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  loadingText: {
    color: "#A7B4C4",
    fontWeight: "600",
  },
  fabWrap: {
    position: "absolute",
    right: 16,
    bottom: 16,
  },
  fab: {
    width: 46,
    height: 46,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(76, 125, 255, 0.95)",
    borderWidth: 1,
    borderColor: "rgba(231, 238, 248, 0.14)",
  },
  fabText: {
    color: "#07101F",
    fontWeight: "900",
    fontSize: 18,
    marginTop: -1,
  },
  warn: {
    // reserved
  },
  settingsRoot: {
    flex: 1,
    backgroundColor: "#0B0F14",
    padding: 16,
    justifyContent: "center",
    gap: 12,
  },
  settingsTitle: {
    color: "#E7EEF8",
    fontSize: 18,
    fontWeight: "800",
  },
  settingsHint: {
    color: "#A7B4C4",
    lineHeight: 20,
  },
  settingsInput: {
    backgroundColor: "#111824",
    color: "#E7EEF8",
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#1E2A3A",
  },
  settingsBtn: {
    backgroundColor: "#4C7DFF",
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
  },
  settingsBtnText: {
    color: "#07101F",
    fontWeight: "800",
  },
  error: {
    position: "absolute",
    left: 14,
    right: 14,
    top: 70,
    backgroundColor: "rgba(17, 24, 36, 0.96)",
    borderWidth: 1,
    borderColor: "#3A1E28",
    borderRadius: 16,
    padding: 12,
    gap: 8,
  },
  errorTitle: {
    color: "#E7EEF8",
    fontWeight: "800",
  },
  errorText: {
    color: "#A7B4C4",
  },
  errorActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
  },
  errorBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#1E2A3A",
    backgroundColor: "#0E141E",
  },
  errorBtnPrimary: {
    backgroundColor: "#4C7DFF",
    borderColor: "rgba(231, 238, 248, 0.14)",
  },
  errorBtnText: {
    color: "#A7B4C4",
    fontWeight: "700",
  },
  errorBtnTextPrimary: {
    color: "#07101F",
    fontWeight: "900",
  },
});
