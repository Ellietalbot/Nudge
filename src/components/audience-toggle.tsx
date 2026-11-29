import { Text, focusRing, hairline, hitSlopFor, palette, radius, space } from "@/design-system";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

type Side = "kids" | "grown-ups";

/**
 * The Kids / Grown-ups switch at the bottom of Home and the grown-ups dashboard.
 * The current side is navy; tapping the other side calls its handler.
 */
export function AudienceToggle({
  current,
  onKids,
  onGrownUps,
}: {
  current: Side;
  onKids?: () => void;
  onGrownUps?: () => void;
}) {
  return (
    <View style={styles.toggle} accessibilityRole="tablist">
      <ToggleSide label="Kids" on={current === "kids"} onPress={onKids} />
      <ToggleSide
        label="Grown-ups"
        on={current === "grown-ups"}
        onPress={onGrownUps}
        hint="Opens the grown-ups area. It needs the PIN."
      />
    </View>
  );
}

function ToggleSide({
  label,
  on,
  onPress,
  hint,
}: {
  label: string;
  on: boolean;
  onPress?: () => void;
  hint?: string;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      onPress={on ? undefined : onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      hitSlop={hitSlopFor(60)}
      accessibilityRole="tab"
      accessibilityState={{ selected: on }}
      accessibilityLabel={label}
      accessibilityHint={on ? undefined : hint}
      style={({ pressed }) => [
        styles.side,
        on && styles.on,
        !on && pressed && { opacity: 0.7 },
        focused && focusRing,
      ]}
    >
      <Text variant="button" color={on ? palette.white : palette.navy}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  toggle: {
    flexDirection: "row",
    backgroundColor: palette.paper,
    borderWidth: 2,
    borderColor: hairline,
    borderRadius: radius.pill,
    padding: space[1],
    marginTop: space[2],
  },
  side: {
    flex: 1,
    minHeight: 60,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  on: { backgroundColor: palette.navy },
});
