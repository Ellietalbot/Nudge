import { profileColour } from "@/components/profile-picker";
import { bleed, Screen } from "@/components/screen";
import { listEntries } from "@/db/journal";
import {
  IconBookOpen,
  IconCamera,
  IconChevronRight,
  IconLock,
  IconSearch,
  Illustration,
  ReadAloudButton,
  Text,
  focusRing,
  hairline,
  hitSlopFor,
  palette,
  radius,
  shadow,
  space,
  step,
} from "@/design-system";
import { useProfiles } from "@/lib/profiles";
import { savedPhotoUri } from "@/lib/saved-photo";
import { router, useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useState } from "react";
import { Image, Pressable, StyleSheet, View } from "react-native";

// Look-closer challenges for kids who don't know what to explore. They're
// things to notice (Observe), not questions to answer, so the 5 steps still
// start from looking. One a day, the same all day.
const CURIOSITIES = [
  "Find a leaf. How many points does it have?",
  "Look at the clouds. What shapes can you see?",
  "Find something that floats in water.",
  "Look for a bug. Where is it going?",
  "Find a shadow. Is it long or short?",
  "Touch three things. Which is the coldest?",
  "Find a rock. What does it feel like?",
  "Look out a window. What is moving?",
  "Find something that changed since yesterday.",
  "Listen for one minute. What can you hear?",
  "Find a flower. What colour is the middle?",
  "Look at a puddle or a cup of water. What do you see in it?",
  "Find two things that look the same but aren't.",
  "Look at your shoes. What's stuck on the bottom?",
];

function curiosityOfTheDay(now = new Date()): string {
  const day = Math.floor((now.getTime() - new Date(now.getFullYear(), 0, 0).getTime()) / 86_400_000);
  return CURIOSITIES[day % CURIOSITIES.length];
}

// What Nudge says on Home. It names itself as a robot every time (FR13).
const GREETING = "What makes you curious today?";
const ROBOT_LINE = "I'm Nudge, your robot science helper.";

export default function Home() {
  const { profiles, active, openPicker } = useProfiles();
  const name = active?.name ?? "Explorer";
  const activeId = active?.id ?? null;
  // With more than one child, the name badge switches who's exploring.
  const canSwitch = profiles.length > 1;
  const badgeColour = profileColour(Math.max(0, profiles.findIndex((p) => p.id === activeId)));
  const db = useSQLiteContext();
  const [found, setFound] = useState<number | null>(null);
  // The newest discovery that has a photo: shown taped on the journal card.
  const [latestPhoto, setLatestPhoto] = useState<string | null>(null);
  const curiosity = curiosityOfTheDay();

  useFocusEffect(
    useCallback(() => {
      if (activeId === null) return;
      listEntries(db, activeId)
        .then((rows) => {
          setFound(rows.length);
          setLatestPhoto(rows.find((r) => r.photo_path)?.photo_path ?? null);
        })
        .catch((error) => console.warn("Couldn't count journal entries:", error));
    }, [db, activeId]),
  );

  return (
    <Screen topColor={palette.blue}>
      <View style={[bleed, styles.stage]}>
        <View style={styles.topRow}>
          <NameBadge name={name} colour={badgeColour} onPress={canSwitch ? openPicker : undefined} />
          <Text variant="heading" color={palette.white} style={styles.hello} numberOfLines={1}>
            Hi, {name}!
          </Text>
          <GrownUpsPill onPress={() => router.push("/grown-ups")} />
        </View>

        <View style={styles.robot} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          <View style={styles.blob} />
          {/* Wrapped so it paints above the blob on web too. */}
          <View>
            <Illustration name="robotPointing" size={136} />
          </View>
        </View>

        <View style={styles.greeting}>
          <Text variant="heading" color={palette.white} align="center" accessibilityRole="header">
            {GREETING}
          </Text>
          <Text variant="body" color={palette.white} align="center">
            {ROBOT_LINE}
          </Text>
          <View style={styles.readAloud}>
            <ReadAloudButton text={`${GREETING} ${ROBOT_LINE}`} />
          </View>
        </View>
      </View>

      <ExploreCard onPress={() => router.push("/explore")} />

      <BigCard
        label="My discoveries"
        sub={
          found === null
            ? "See what you found out"
            : found === 0
              ? "Your first discovery is waiting"
              : `${found} ${found === 1 ? "thing" : "things"} you found out`
        }
        tile={step("observe").bg}
        icon={(c) => <IconBookOpen size={30} color={c} />}
        photoUri={latestPhoto ? savedPhotoUri(latestPhoto) : undefined}
        onPress={() => router.push("/journal")}
      />

      <CuriosityCard text={curiosity} onPress={() => router.push("/explore")} />
    </Screen>
  );
}

/** The child's initial. With more than one child it's a button that opens "Who's exploring?". */
function NameBadge({ name, colour, onPress }: { name: string; colour: string; onPress?: () => void }) {
  const [focused, setFocused] = useState(false);
  const letter = (
    <Text variant="title" color={palette.navy}>
      {name.charAt(0).toUpperCase()}
    </Text>
  );
  if (!onPress) {
    return (
      <View style={[styles.avatar, { backgroundColor: colour }]} accessible accessibilityLabel={`${name}'s explorer badge`}>
        {letter}
      </View>
    );
  }
  return (
    <Pressable
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      hitSlop={hitSlopFor(60)}
      accessibilityRole="button"
      accessibilityLabel={`${name}. Switch explorer`}
      accessibilityHint="Shows who's exploring, so someone else can choose their name"
      style={({ pressed }) => [styles.avatar, { backgroundColor: colour }, pressed && { opacity: 0.8 }, focused && focusRing]}
    >
      {letter}
    </Pressable>
  );
}

/** Small and quiet on purpose: grown-ups find it, children aren't invited to tap it. */
function GrownUpsPill({ onPress }: { onPress: () => void }) {
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      hitSlop={hitSlopFor(36)}
      accessibilityRole="button"
      accessibilityLabel="Grown-ups"
      accessibilityHint="Opens the grown-ups area. It needs the PIN."
      style={({ pressed }) => [styles.grownUps, pressed && { opacity: 0.7 }, focused && focusRing]}
    >
      <IconLock size={14} color={palette.navyMuted} />
      <Text variant="caption" color={palette.navyMuted}>
        Grown-ups
      </Text>
    </Pressable>
  );
}

/** The main thing to do: big, ink, and the first thing under the greeting. */
function ExploreCard({ onPress }: { onPress: () => void }) {
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      accessibilityRole="button"
      accessibilityLabel="Explore something"
      accessibilityHint="Take a photo or tell Nudge what you found"
      style={({ pressed }) => [
        styles.explore,
        {
          boxShadow: pressed ? undefined : shadow.press(palette.navyPress, 6),
          transform: [{ translateY: pressed ? 6 : 0 }],
        },
        focused && focusRing,
      ]}
    >
      <View style={styles.exploreTop}>
        <View style={[styles.exploreTile, { backgroundColor: step("ask").bg }]}>
          <IconCamera size={34} color={palette.navy} />
        </View>
        <IconChevronRight size={28} color={palette.white} />
      </View>
      <Text variant="heading" color={palette.white}>
        Explore something
      </Text>
      <Text variant="reading" color={palette.white}>
        Take a photo or tell Nudge what you found.
      </Text>
    </Pressable>
  );
}

/** A second, smaller choice: white with an edge. */
function BigCard({
  label,
  sub,
  tile,
  icon,
  photoUri,
  onPress,
}: {
  label: string;
  sub: string;
  tile: string;
  icon: (color: string) => React.ReactNode;
  /** When set, a taped photo sticker replaces the icon tile. */
  photoUri?: string;
  onPress: () => void;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={sub}
      style={({ pressed }) => [
        styles.card,
        {
          boxShadow: pressed ? undefined : shadow.press(palette.skyPress, 5),
          transform: [{ translateY: pressed ? 5 : 0 }],
        },
        focused && focusRing,
      ]}
    >
      {photoUri ? (
        <View style={styles.sticker} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          <View style={styles.stickerInner}>
            <Image source={{ uri: photoUri }} style={styles.stickerPhoto} />
          </View>
          <View style={styles.stickerTape} />
        </View>
      ) : (
        <View style={[styles.cardIcon, { backgroundColor: tile }]}>{icon(palette.navy)}</View>
      )}
      <View style={styles.cardText}>
        <Text variant="title">{label}</Text>
        <Text variant="body" color={palette.navyMuted}>
          {sub}
        </Text>
      </View>
      <IconChevronRight size={26} color={palette.navy} />
    </Pressable>
  );
}

/** Today's look-closer challenge, for when they don't know what to explore. */
function CuriosityCard({ text, onPress }: { text: string; onPress: () => void }) {
  const [focused, setFocused] = useState(false);
  const ask = step("ask");
  return (
    <Pressable
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      accessibilityRole="button"
      accessibilityLabel={`Curiosity of the day: ${text}`}
      accessibilityHint="Starts exploring"
      style={({ pressed }) => [
        styles.curiosity,
        { backgroundColor: ask.pale },
        {
          boxShadow: pressed ? undefined : shadow.press(ask.text, 4),
          transform: [{ translateY: pressed ? 4 : 0 }],
        },
        focused && focusRing,
      ]}
    >
      <View style={styles.curiosityHead}>
        <IconSearch size={18} color={ask.text} />
        <Text variant="label" color={ask.text}>
          Curiosity of the day
        </Text>
      </View>
      <Text variant="title">{text}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // The blue stage across the top of Home.
  stage: {
    backgroundColor: palette.blue,
    paddingTop: space[6],
    paddingBottom: space[6],
    paddingHorizontal: space[6],
    borderBottomLeftRadius: radius.xxl + 8,
    borderBottomRightRadius: radius.xxl + 8,
    marginBottom: space[5],
    gap: space[4],
  },
  topRow: { flexDirection: "row", alignItems: "center", gap: space[3] },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: radius.pill,
    backgroundColor: step("ask").bg,
    borderWidth: 3,
    borderColor: palette.white,
    alignItems: "center",
    justifyContent: "center",
  },
  hello: { flex: 1 },
  grownUps: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 36,
    paddingHorizontal: space[3],
    borderRadius: radius.pill,
    backgroundColor: palette.white,
  },
  robot: { height: 168, alignItems: "center", justifyContent: "center" },
  // A soft, slightly lopsided shape behind the robot.
  blob: {
    position: "absolute",
    width: 180,
    height: 156,
    backgroundColor: "rgba(255,255,255,0.5)", // robot stays 7:1 on it
    borderTopLeftRadius: 96,
    borderTopRightRadius: 72,
    borderBottomLeftRadius: 80,
    borderBottomRightRadius: 100,
    transform: [{ rotate: "-8deg" }],
  },
  greeting: { gap: space[2], alignItems: "center" },
  readAloud: { marginTop: space[2] },

  explore: {
    backgroundColor: palette.navy,
    borderRadius: radius.xl,
    padding: space[5],
    gap: space[2],
    marginBottom: space[4],
    minHeight: 168,
  },
  exploreTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: space[2] },
  exploreTile: { width: 64, height: 64, borderRadius: radius.lg, alignItems: "center", justifyContent: "center" },

  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[4],
    minHeight: 100,
    padding: space[5],
    borderRadius: radius.xl,
    backgroundColor: palette.white,
    borderWidth: 1.5,
    borderColor: palette.skyPress,
    marginBottom: space[4],
  },
  cardIcon: { width: 56, height: 56, borderRadius: radius.lg, alignItems: "center", justifyContent: "center" },
  cardText: { flex: 1, gap: space[1] },
  sticker: { width: 60, height: 60, transform: [{ rotate: "-4deg" }] },
  stickerInner: {
    flex: 1,
    borderRadius: 8,
    borderWidth: 4,
    borderColor: palette.white,
    backgroundColor: palette.white,
    boxShadow: shadow.sticker,
    overflow: "hidden",
  },
  stickerPhoto: { width: "100%", height: "100%", borderRadius: 4 },
  stickerTape: {
    position: "absolute",
    top: -7,
    alignSelf: "center",
    width: 34,
    height: 12,
    backgroundColor: "rgba(244, 166, 198, 0.8)",
    transform: [{ rotate: "6deg" }],
  },

  curiosity: {
    borderRadius: radius.xl,
    padding: space[5],
    gap: space[2],
    borderWidth: 1.5,
    borderColor: hairline,
  },
  curiosityHead: { flexDirection: "row", alignItems: "center", gap: space[2] },
});
