import { profileColour } from "@/components/profile-picker";
import { Screen } from "@/components/screen";
import { listEntries } from "@/db/journal";
import {
  IconBookOpen,
  IconCamera,
  IconChevronRight,
  IconLightbulb,
  IconLock,
  IconPencil,
  Illustration,
  ReadAloudButton,
  Text,
  discoveryColour,
  focusRing,
  nudgeBubble,
  nudgeTile,
  palette,
  radius,
  space,
} from "@/design-system";
import { useProfiles } from "@/lib/profiles";
import { savedPhotoUri } from "@/lib/saved-photo";
import { router, useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { tap } from "@/lib/haptics";
import { useCallback, useState } from "react";
import { Image, Pressable, StyleSheet, View } from "react-native";

// Look-closer challenges for kids who don't know what to explore. They're
// things to notice (Observe), not questions to answer, so the 5 steps still
// start from looking. "Give me an idea" starts on today's and steps through.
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

function dayOfYear(now = new Date()): number {
  return Math.floor(
    (now.getTime() - new Date(now.getFullYear(), 0, 0).getTime()) / 86_400_000,
  );
}

// What Nudge says on Home. It names itself as a robot every time (FR13).
const GREETING = "What makes you curious today?";
const ROBOT_LINE = "I'm Nudge, your robot science helper.";
// How many discoveries to show in the stack on the journal row.
const STACK = 3;

type Recent = { id: number; photo_path: string | null };

export default function Home() {
  const { profiles, active, openPicker } = useProfiles();
  const name = active?.name ?? "Explorer";
  const activeId = active?.id ?? null;
  // With more than one child, the name badge switches who's exploring.
  const canSwitch = profiles.length > 1;
  const badgeColour = profileColour(
    Math.max(
      0,
      profiles.findIndex((p) => p.id === activeId),
    ),
  );
  const db = useSQLiteContext();
  const [found, setFound] = useState<number | null>(null);
  const [recent, setRecent] = useState<Recent[]>([]);
  // null = Nudge's greeting; a number = how many ideas they've asked for.
  const [ideas, setIdeas] = useState<number | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (activeId === null) return;
      listEntries(db, activeId)
        .then((rows) => {
          setFound(rows.length);
          setRecent(rows.slice(0, STACK));
        })
        .catch((error) =>
          console.warn("Couldn't count journal entries:", error),
        );
    }, [db, activeId]),
  );

  const idea =
    ideas === null
      ? null
      : CURIOSITIES[(dayOfYear() + ideas) % CURIOSITIES.length];
  const said = idea ? `Here's an idea. ${idea}` : GREETING;

  return (
    <Screen>
      <View style={styles.topRow}>
        <NameBadge
          name={name}
          colour={badgeColour}
          onPress={canSwitch ? openPicker : undefined}
        />
        <Text variant="title" style={styles.flex} numberOfLines={1}>
          {name}
        </Text>
        <GrownUpsButton onPress={() => router.push("/grown-ups")} />
      </View>

      {/* Nudge's first message, the same shape as in the exploration chat. */}
      <View style={styles.message}>
        <View
          style={styles.avatar}
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
        >
          <Illustration name="robotFace" size={40} />
        </View>
        <View style={styles.bubble}>
          <Text variant="heading" accessibilityRole="header">
            Hi {name}!
          </Text>
          <Text variant="reading" accessibilityLiveRegion="polite">
            {said}
          </Text>
          <Text variant="caption" color={palette.navyMuted}>
            {ROBOT_LINE}
          </Text>
          <View style={styles.readAloud}>
            {/* key: a new idea resets the button if it was reading the old one */}
            <ReadAloudButton
              key={said}
              text={`Hi ${name}! ${said} ${ROBOT_LINE}`}
            />
          </View>
        </View>
      </View>

      {/* The child's answers, on the child's side like quick replies. */}
      <View style={styles.replies}>
        <Reply
          label="I found something!"
          hint="Take a photo or tell Nudge what you found"
          primary
          icon={(c) => <IconCamera size={26} color={c} />}
          onPress={() => router.push("/explore")}
        />
        <Reply
          label={idea ? "Another idea" : "Give me an idea"}
          hint="Nudge suggests something to look for"
          icon={(c) => <IconLightbulb size={26} color={c} />}
          onPress={() => {
            tap();
            setIdeas((n) => (n === null ? 0 : n + 1));
          }}
        />
      </View>

      <JournalRow
        found={found}
        recent={recent}
        onPress={() => router.push("/journal")}
      />
    </Screen>
  );
}

/** The child's initial. With more than one child it's a button that opens "Who's exploring?". */
function NameBadge({
  name,
  colour,
  onPress,
}: {
  name: string;
  colour: string;
  onPress?: () => void;
}) {
  const [focused, setFocused] = useState(false);
  const letter = (
    <Text variant="title" color={palette.navy}>
      {name.charAt(0).toUpperCase()}
    </Text>
  );
  if (!onPress) {
    return (
      <View
        style={[styles.badge, { backgroundColor: colour }]}
        accessible
        accessibilityLabel={`${name}'s explorer badge`}
      >
        {letter}
      </View>
    );
  }
  return (
    <Pressable
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      accessibilityRole="button"
      accessibilityLabel={`${name}. Switch explorer`}
      accessibilityHint="Shows who's exploring, so someone else can choose their name"
      style={({ pressed }) => [
        styles.badge,
        { backgroundColor: colour },
        pressed && styles.pressed,
        focused && focusRing,
      ]}
    >
      {letter}
    </Pressable>
  );
}

/** Easy for a grown-up to spot; the PIN keeps children out. */
function GrownUpsButton({ onPress }: { onPress: () => void }) {
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      accessibilityRole="button"
      accessibilityLabel="Grown-ups"
      accessibilityHint="Opens the grown-ups area. It needs the PIN."
      style={({ pressed }) => [
        styles.grownUps,
        pressed && styles.pressed,
        focused && focusRing,
      ]}
    >
      <IconLock size={18} color={palette.navy} />
      <Text variant="label">Grown-ups</Text>
    </Pressable>
  );
}

function Reply({
  label,
  hint,
  primary = false,
  icon,
  onPress,
}: {
  label: string;
  hint: string;
  primary?: boolean;
  icon: (color: string) => React.ReactNode;
  onPress: () => void;
}) {
  const [focused, setFocused] = useState(false);
  const fg = primary ? palette.white : palette.navy;
  return (
    <Pressable
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      style={({ pressed }) => [
        styles.reply,
        primary && styles.replyPrimary,
        pressed && styles.pressed,
        focused && focusRing,
      ]}
    >
      {icon(fg)}
      <Text variant="button" color={fg}>
        {label}
      </Text>
    </Pressable>
  );
}

/** One quiet row: the newest finds stacked like stickers, then the count. */
function JournalRow({
  found,
  recent,
  onPress,
}: {
  found: number | null;
  recent: Recent[];
  onPress: () => void;
}) {
  const [focused, setFocused] = useState(false);
  const sub =
    found === null
      ? "See what you found out"
      : found === 0
        ? "Your first discovery is waiting"
        : `${found} ${found === 1 ? "thing" : "things"} you found out`;
  return (
    <Pressable
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      accessibilityRole="button"
      accessibilityLabel="My discoveries"
      accessibilityHint={sub}
      style={({ pressed }) => [
        styles.journal,
        pressed && styles.pressed,
        focused && focusRing,
      ]}
    >
      <View
        style={styles.stack}
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
      >
        {recent.length === 0 ? (
          <View style={[styles.thumb, { backgroundColor: nudgeBubble }]}>
            <IconBookOpen size={20} color={palette.navy} />
          </View>
        ) : (
          recent.map((r, i) => (
            <View
              key={r.id}
              style={[
                styles.thumb,
                { backgroundColor: discoveryColour(i) },
                i > 0 && styles.thumbOverlap,
              ]}
            >
              {r.photo_path ? (
                <Image
                  source={{ uri: savedPhotoUri(r.photo_path) }}
                  style={styles.thumbPhoto}
                />
              ) : (
                <IconPencil size={18} color={palette.navy} />
              )}
            </View>
          ))
        )}
      </View>
      <View style={styles.flex}>
        <Text variant="title">My discoveries</Text>
        <Text variant="body" color={palette.navyMuted}>
          {sub}
        </Text>
      </View>
      <IconChevronRight size={24} color={palette.navy} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.75 },

  topRow: { flexDirection: "row", alignItems: "center", gap: space[3] },
  badge: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  grownUps: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[2],
    height: 44,
    paddingHorizontal: space[4],
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: palette.navy,
    backgroundColor: palette.white,
  },

  message: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 10,
    marginTop: space[10],
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: nudgeTile,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  bubble: {
    flex: 1,
    backgroundColor: nudgeBubble,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderBottomRightRadius: 22,
    borderBottomLeftRadius: 6,
    paddingHorizontal: space[4],
    paddingVertical: 14,
    gap: space[1],
  },
  readAloud: { marginTop: space[2] },

  replies: { gap: 10, paddingLeft: 40, marginTop: space[3] },
  reply: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[3],
    minHeight: 64,
    paddingHorizontal: 18,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: palette.navy,
    backgroundColor: palette.white,
  },
  replyPrimary: { backgroundColor: palette.navy },

  journal: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginTop: space[10],
    paddingTop: space[4],
    borderTopWidth: 1,
    borderTopColor: palette.edge + "33", // edge at 20%: a quiet divider
  },
  stack: { flexDirection: "row" },
  thumb: {
    width: 44,
    height: 44,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: palette.cream,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  thumbOverlap: { marginLeft: -14 },
  thumbPhoto: { width: "100%", height: "100%" },
});
