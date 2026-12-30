import * as Linking from "expo-linking";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { extractTokenFromInput } from "../lib/share-payload";
import { clearApiToken, getApiToken, saveApiToken } from "../lib/auth-token";
import { colors, radii } from "../theme/colors";

export default function ConnectScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ token?: string }>();
  const [input, setInput] = useState("");
  const [existing, setExisting] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const token = await getApiToken();
      setExisting(token);
    })();
  }, []);

  useEffect(() => {
    const fromParam =
      typeof params.token === "string" ? params.token : undefined;
    if (fromParam) {
      setInput(fromParam);
      void save(fromParam);
    }
  }, [params.token]);

  useEffect(() => {
    const sub = Linking.addEventListener("url", ({ url }) => {
      const token = extractTokenFromInput(url);
      if (token) {
        setInput(token);
        void save(token);
      }
    });
    return () => sub.remove();
  }, []);

  async function save(raw?: string) {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const token = extractTokenFromInput(raw ?? input);
      if (!token) {
        throw new Error(
          "Paste a personal API token, or a dailyleague://connect?token=… link.",
        );
      }
      await saveApiToken(token);
      setExisting(token);
      setMessage("Token saved. The Share Extension can use it now.");
      setInput("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save token");
    } finally {
      setBusy(false);
    }
  }

  async function disconnect() {
    setBusy(true);
    setError(null);
    try {
      await clearApiToken();
      setExisting(null);
      setMessage("Disconnected.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not clear token");
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.screen}>
      <Text style={styles.title}>Connect</Text>
      <Text style={styles.body}>
        On the web profile page, create a personal API token under Connect, then
        paste it here — or open the deep link the site shows.
      </Text>

      {existing ? (
        <Text style={styles.status}>
          Token on device · …{existing.slice(-6)}
        </Text>
      ) : (
        <Text style={styles.statusMuted}>No token stored</Text>
      )}

      <TextInput
        style={styles.input}
        placeholder="dl_… or dailyleague://connect?token=…"
        placeholderTextColor={colors.mutedForeground}
        autoCapitalize="none"
        autoCorrect={false}
        value={input}
        onChangeText={setInput}
        editable={!busy}
      />

      <Pressable
        style={[styles.button, busy && styles.disabled]}
        onPress={() => void save()}
        disabled={busy}
      >
        {busy ? (
          <ActivityIndicator color={colors.primaryForeground} />
        ) : (
          <Text style={styles.buttonText}>Save token</Text>
        )}
      </Pressable>

      {existing ? (
        <Pressable
          style={[styles.dangerBtn, busy && styles.disabled]}
          onPress={() => void disconnect()}
          disabled={busy}
        >
          <Text style={styles.dangerText}>Remove token</Text>
        </Pressable>
      ) : null}

      {message ? <Text style={styles.ok}>{message}</Text> : null}
      {error ? <Text style={styles.err}>{error}</Text> : null}

      <Pressable onPress={() => router.back()}>
        <Text style={styles.link}>Back to home</Text>
      </Pressable>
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
    fontSize: 28,
    color: colors.foreground,
  },
  body: {
    fontFamily: "DMSans_400Regular",
    fontSize: 14,
    color: colors.mutedForeground,
    lineHeight: 20,
  },
  status: {
    fontFamily: "DMSans_500Medium",
    color: colors.success,
    fontSize: 14,
  },
  statusMuted: {
    fontFamily: "DMSans_400Regular",
    color: colors.mutedForeground,
    fontSize: 14,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.input,
    borderRadius: radii.lg,
    paddingHorizontal: 12,
    paddingVertical: 12,
    color: colors.foreground,
    fontFamily: "DMSans_400Regular",
    backgroundColor: colors.card,
  },
  button: {
    backgroundColor: colors.primary,
    borderRadius: radii.lg,
    paddingVertical: 12,
    alignItems: "center",
  },
  buttonText: {
    fontFamily: "DMSans_700Bold",
    color: colors.primaryForeground,
  },
  dangerBtn: {
    borderWidth: 1,
    borderColor: colors.destructive,
    borderRadius: radii.lg,
    paddingVertical: 12,
    alignItems: "center",
  },
  dangerText: {
    fontFamily: "DMSans_500Medium",
    color: colors.destructive,
  },
  disabled: { opacity: 0.5 },
  ok: { color: colors.success, fontFamily: "DMSans_400Regular" },
  err: { color: colors.destructive, fontFamily: "DMSans_400Regular" },
  link: {
    marginTop: 8,
    color: colors.foreground,
    fontFamily: "DMSans_500Medium",
    textDecorationLine: "underline",
  },
});
