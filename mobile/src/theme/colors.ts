/**
 * Dark palette aligned with the web app's `.dark` tokens in globals.css
 * (oklch → approximate hex for React Native).
 */
export const colors = {
  background: "#1a1a1a",
  foreground: "#fafafa",
  card: "#2a2a2a",
  cardForeground: "#fafafa",
  primary: "#e8e8e8",
  primaryForeground: "#1a1a1a",
  secondary: "#3a3a3a",
  secondaryForeground: "#fafafa",
  muted: "#3a3a3a",
  mutedForeground: "#a3a3a3",
  accent: "#3a3a3a",
  accentForeground: "#fafafa",
  destructive: "#e05a5a",
  border: "rgba(255,255,255,0.10)",
  input: "rgba(255,255,255,0.15)",
  success: "#6fbf73",
  warning: "#d4a017",
} as const;

export const radii = {
  sm: 6,
  md: 8,
  lg: 10,
  xl: 14,
} as const;
