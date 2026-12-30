import { Component, type ErrorInfo, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, radii } from "../../theme/colors";
import { closeShareExtension } from "./native";

type Props = { children: ReactNode };
type State = { error: Error | null };

/**
 * Last-resort UI when the share extension throws during render or effects.
 * Without this, iOS often shows a completely blank extension sheet.
 * Uses react-native Text (with allowFontScaling={false}) — not the
 * expo-share-extension Text wrapper — to avoid early expo-modules-core loads.
 */
export class ShareExtensionErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.warn("ShareExtension error", error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <View style={styles.root}>
        <Text style={styles.brand} allowFontScaling={false}>
          Daily League
        </Text>
        <Text style={styles.title} allowFontScaling={false}>
          Something went wrong
        </Text>
        <Text style={styles.detail} allowFontScaling={false}>
          {this.state.error.message ||
            "The share extension crashed while opening."}
        </Text>
        <Text style={styles.detail} allowFontScaling={false}>
          Try again, or open the Daily League app and use Submit.
        </Text>
        <Pressable style={styles.btn} onPress={() => closeShareExtension()}>
          <Text style={styles.btnText} allowFontScaling={false}>
            Done
          </Text>
        </Pressable>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 24,
    gap: 10,
  },
  brand: {
    color: colors.foreground,
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 8,
  },
  title: {
    color: colors.foreground,
    fontSize: 20,
    fontWeight: "700",
  },
  detail: {
    color: colors.mutedForeground,
    fontSize: 13,
    lineHeight: 18,
  },
  btn: {
    alignSelf: "flex-end",
    marginTop: 16,
    backgroundColor: colors.primary,
    borderRadius: radii.lg,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  btnText: {
    color: colors.primaryForeground,
    fontWeight: "700",
    fontSize: 14,
  },
});
