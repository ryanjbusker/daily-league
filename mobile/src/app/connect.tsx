import * as Linking from "expo-linking";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { clearApiToken, getApiToken, saveApiToken } from "../lib/auth-token";
import { API_BASE_URL, getRuntimeConfig } from "../lib/config";
import { useLeague } from "../lib/league-context";
import { extractTokenFromInput } from "../lib/share-payload";
import { colors, radii } from "../theme/colors";

WebBrowser.maybeCompleteAuthSession();

const APP_REDIRECT = "dailyleague://auth";

function codeFromUrl(url: string): string | null {
  try {
    const parsed = Linking.parse(url);
    const fromQuery = parsed.queryParams?.code;
    if (typeof fromQuery === "string" && fromQuery) return fromQuery;
  } catch {
    // fall through
  }
  const match = /[?&#]code=([^&#]+)/.exec(url);
  return match ? decodeURIComponent(match[1]!) : null;
}

export default function ConnectScreen() {
  const router = useRouter();
  const { refresh } = useLeague();
  const params = useLocalSearchParams<{ token?: string; code?: string }>();
  const [input, setInput] = useState("");
  const [existing, setExisting] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [advancedOpen, setAdvancedOpen] = useState(false);

  useEffect(() => {
    void (async () => {
      const token = await getApiToken();
      setExisting(token);
    })();
  }, []);

  useEffect(() => {
    const fromParam =
      typeof params.code === "string"
        ? params.code
        : typeof params.token === "string"
          ? params.token
          : undefined;
    if (fromParam?.startsWith("dlc_") || fromParam?.startsWith("dl_")) {
      if (fromParam.startsWith("dlc_")) {
        void exchangeCode(fromParam);
      } else {
        setInput(fromParam);
        void saveToken(fromParam);
      }
    }
  }, [params.code, params.token]);

  useEffect(() => {
    const sub = Linking.addEventListener("url", ({ url }) => {
      const code = codeFromUrl(url);
      if (code) {
        void exchangeCode(code);
        return;
      }
      const token = extractTokenFromInput(url);
      if (token) {
        setInput(token);
        void saveToken(token);
      }
    });
    return () => sub.remove();
  }, []);

  async function exchangeCode(code: string) {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const base = getRuntimeConfig().apiBaseUrl || API_BASE_URL;
      const res = await fetch(`${base.replace(/\/$/, "")}/api/connect/exchange`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ code }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        token?: string;
        error?: string;
      };
      if (!res.ok || !body.token) {
        throw new Error(body.error || `Exchange failed (${res.status})`);
      }
      await saveToken(body.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not finish sign-in");
      setBusy(false);
    }
  }

  async function saveToken(raw?: string) {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const token = extractTokenFromInput(raw ?? input);
      if (!token) {
        throw new Error("Paste a personal API token (Advanced).");
      }
      await saveApiToken(token);
      setExisting(token);
      await refresh();
      setMessage("Connected.");
      setInput("");
      router.replace("/(tabs)");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save token");
    } finally {
      setBusy(false);
    }
  }

  async function signInWithGoogle() {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const base = getRuntimeConfig().apiBaseUrl || API_BASE_URL;
      const authUrl = `${base.replace(/\/$/, "")}/connect/app?redirect=${encodeURIComponent(APP_REDIRECT)}`;
      const result = await WebBrowser.openAuthSessionAsync(
        authUrl,
        APP_REDIRECT,
        { preferEphemeralSession: false },
      );
      if (result.type !== "success" || !result.url) {
        if (result.type === "cancel" || result.type === "dismiss") {
          setMessage("Sign-in canceled.");
        } else {
          setError("Sign-in did not complete.");
        }
        setBusy(false);
        return;
      }
      const code = codeFromUrl(result.url);
      if (!code) {
        throw new Error("No connect code returned from the site.");
      }
      await exchangeCode(code);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed");
      setBusy(false);
    }
  }

  async function disconnect() {
    setBusy(true);
    setError(null);
    try {
      await clearApiToken();
      setExisting(null);
      await refresh();
      setMessage("Disconnected.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not disconnect");
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.screen}>
      <Text style={styles.title}>Connect</Text>
      <Text style={styles.muted}>
        Sign in with Google using your Daily League website account. No token
        paste required.
      </Text>

      <Pressable
        style={[styles.btn, busy && styles.disabled]}
        onPress={() => void signInWithGoogle()}
        disabled={busy}
      >
        {busy ? (
          <ActivityIndicator color={colors.primaryForeground} />
        ) : (
          <Text style={styles.btnText}>Sign in with Google</Text>
        )}
      </Pressable>

      {existing ? (
        <Text style={styles.ok}>
          Connected (token {existing.slice(0, 11)}…). Share Extension can submit.
        </Text>
      ) : null}

      {existing ? (
        <Pressable
          style={styles.danger}
          onPress={() => void disconnect()}
          disabled={busy}
        >
          <Text style={styles.dangerText}>Disconnect</Text>
        </Pressable>
      ) : null}

      <Pressable onPress={() => setAdvancedOpen((open) => !open)}>
        <Text style={styles.advancedToggle}>
          {advancedOpen ? "Hide advanced" : "Advanced: paste token"}
        </Text>
      </Pressable>

      {advancedOpen ? (
        <View style={styles.advanced}>
          <Text style={styles.muted}>
            Fallback only. Prefer Sign in with Google above.
          </Text>
          <TextInput
            style={styles.input}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="dl_…"
            placeholderTextColor={colors.mutedForeground}
            value={input}
            onChangeText={setInput}
            editable={!busy}
          />
          <Pressable
            style={[styles.btnGhost, (!input.trim() || busy) && styles.disabled]}
            onPress={() => void saveToken()}
            disabled={!input.trim() || busy}
          >
            <Text style={styles.btnGhostText}>Save token</Text>
          </Pressable>
        </View>
      ) : null}

      {message ? <Text style={styles.ok}>{message}</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
    padding: 20,
    gap: 14,
  },
  title: {
    fontFamily: "DMSans_700Bold",
    fontSize: 24,
    color: colors.foreground,
  },
  muted: {
    fontFamily: "DMSans_400Regular",
    fontSize: 14,
    color: colors.mutedForeground,
    lineHeight: 20,
  },
  btn: {
    backgroundColor: colors.primary,
    borderRadius: radii.lg,
    paddingVertical: 14,
    alignItems: "center",
  },
  btnText: {
    fontFamily: "DMSans_700Bold",
    color: colors.primaryForeground,
    fontSize: 16,
  },
  btnGhost: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    paddingVertical: 12,
    alignItems: "center",
  },
  btnGhostText: {
    fontFamily: "DMSans_500Medium",
    color: colors.foreground,
  },
  disabled: { opacity: 0.45 },
  ok: { color: colors.success, fontFamily: "DMSans_500Medium" },
  error: { color: colors.destructive, fontFamily: "DMSans_400Regular" },
  danger: {
    alignSelf: "flex-start",
    borderWidth: 1,
    borderColor: colors.destructive,
    borderRadius: radii.lg,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  dangerText: {
    fontFamily: "DMSans_500Medium",
    color: colors.destructive,
  },
  advancedToggle: {
    fontFamily: "DMSans_500Medium",
    color: colors.mutedForeground,
    textDecorationLine: "underline",
    marginTop: 8,
  },
  advanced: { gap: 10 },
  input: {
    borderWidth: 1,
    borderColor: colors.input,
    borderRadius: radii.lg,
    padding: 12,
    color: colors.foreground,
    fontFamily: "DMSans_400Regular",
    backgroundColor: colors.card,
  },
});
