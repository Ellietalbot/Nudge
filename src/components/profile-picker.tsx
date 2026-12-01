import { Screen } from "@/components/screen";
import {
  BackLink,
  Illustration,
  Text,
  focusRing,
  palette,
  radius,
  shadow,
  space,
  steps,
} from "@/design-system";
import type { Profile } from "@/db/profiles";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

/**
 * "Who's exploring?": one big card per child. Shown at launch when the device
 * has more than one child, and from Home's name badge to switch. Children
 * can't add or remove anyone here; that's in Grown-ups → Settings.
 */
export default function ProfilePicker({
  profiles,
  currentId,
  onChoose,
  onBack,
}: {
  profiles: Profile[];
  currentId: number;
  onChoose: (id: number) => void;
  /** Only when opened from Home: go back without switching. */
  onBack?: () => void;
}) {
  return (
    <Screen>
      {onBack && <BackLink label="Home" onPress={onBack} />}
      <View
        style={styles.robot}
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
      >
        <Illustration name="robotPointing" size={120} />
      </View>
      <Text variant="heading" align="center" accessibilityRole="header">
        Who’s exploring?
      </Text>
      <Text variant="body" align="center" color={palette.navyMuted}>
        Tap your name.
      </Text>
      <View style={styles.grid}>
        {profiles.map((p, i) => (
          <ProfileCard
            key={p.id}
            profile={p}
            colour={profileColour(i)}
            current={p.id === currentId}
            onPress={() => onChoose(p.id)}
          />
        ))}
      </View>
    </Screen>
  );
}

/** Each child keeps the same badge colour: the step colours, in turn. */
export function profileColour(index: number): string {
  return steps[index % steps.length].bg;
}

function ProfileCard({
  profile,
  colour,
  current,
  onPress,
}: {
  profile: Profile;
  colour: string;
  current: boolean;
  onPress: () => void;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      accessibilityRole="button"
      accessibilityLabel={profile.name}
      accessibilityState={{ selected: current }}
      style={({ pressed }) => [
        styles.card,
        current && styles.cardCurrent,
        {
          boxShadow: pressed ? undefined : shadow.press(palette.skyPress, 5),
          transform: [{ translateY: pressed ? 5 : 0 }],
        },
        focused && focusRing,
      ]}
    >
      <View style={[styles.avatar, { backgroundColor: colour }]}>
        <Text variant="display" color={palette.navy}>
          {profile.name.charAt(0).toUpperCase()}
        </Text>
      </View>
      <Text variant="title" align="center" numberOfLines={1}>
        {profile.name}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  robot: { alignItems: "center", marginTop: space[4] },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: space[4],
    marginTop: space[5],
  },
  // Well over the 75px touch target for ages 6–8.
  card: {
    width: 148,
    minHeight: 164,
    alignItems: "center",
    justifyContent: "center",
    gap: space[3],
    padding: space[4],
    borderRadius: radius.xl,
    backgroundColor: palette.white,
    borderWidth: 1.5,
    borderColor: palette.skyPress,
  },
  cardCurrent: { borderWidth: 3, borderColor: palette.navy },
  avatar: {
    width: 84,
    height: 84,
    borderRadius: radius.pill,
    borderWidth: 3,
    borderColor: palette.white,
    alignItems: "center",
    justifyContent: "center",
  },
});
