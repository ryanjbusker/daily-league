import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { api } from "../lib/client";
import type { ShareOutcome } from "../lib/types";
import { colors, radii } from "../theme/colors";

type Props = {
  onSubmitted?: (outcome: ShareOutcome) => void;
};

export function QuickPaste({ onSubmitted }: Props) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<ShareOutcome | null>(null);

  async function submit() {
    if (!text.trim() || busy) return;
    setBusy(true);
    setOutcome(null);
    try {
      const result = await api.submitShare({ text });
      setOutcome(result);
      onSubmitted?.(result);
      if (result.kind === "submitted") {
        setText("");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>Quick paste</Text>
      <Text style={styles.hint}>
        Fallback when Share Extension is unavailable — paste a game share and
        submit.
      </Text>
      <TextInput
        style={styles.input}
        multiline
        placeholder="Paste Krillion / Noillirk / … share text"
        placeholderTextColor={colors.mutedForeground}
        value={text}
        onChangeText={setText}
        autoCapitalize="none"
        autoCorrect={false}
        editable={!busy}
      />
      <Pressable
        style={[styles.button, (!text.trim() || busy) && styles.buttonDisabled]}
        onPress={submit}
        disabled={!text.trim() || busy}
      >
        {busy ? (
          <ActivityIndicator color={colors.primaryForeground} />
        ) : (
          <Text style={styles.buttonText}>Submit score</Text>
        )}
      </Pressable>
      {outcome ? (
        <Text
          style={[
            styles.outcome,
            outcome.kind === "submitted"
              ? styles.ok
              : outcome.kind === "already_submitted"
                ? styles.warn
                : styles.bad,
          ]}
        >
          {outcome.title}
          {outcome.detail ? ` — ${outcome.detail}` : ""}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  label: {
    color: colors.foreground,
    fontFamily: "DMSans_700Bold",
    fontSize: 16,
  },
  hint: {
    color: colors.mutedForeground,
    fontFamily: "DMSans_400Regular",
    fontSize: 13,
    lineHeight: 18,
  },
  input: {
    minHeight: 96,
    borderWidth: 1,
    borderColor: colors.input,
    borderRadius: radii.lg,
    padding: 12,
    color: colors.foreground,
    fontFamily: "DMSans_400Regular",
    fontSize: 14,
    textAlignVertical: "top",
    backgroundColor: colors.card,
  },
  button: {
    backgroundColor: colors.primary,
    borderRadius: radii.lg,
    paddingVertical: 12,
    alignItems: "center",
  },
  buttonDisabled: { opacity: 0.45 },
  buttonText: {
    color: colors.primaryForeground,
    fontFamily: "DMSans_700Bold",
    fontSize: 15,
  },
  outcome: {
    fontFamily: "DMSans_500Medium",
    fontSize: 13,
  },
  ok: { color: colors.success },
  warn: { color: colors.warning },
  bad: { color: colors.destructive },
});
