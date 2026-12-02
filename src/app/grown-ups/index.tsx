import { Screen } from "@/components/screen";
import { listDashboardEntries, type DashboardRow } from "@/db/journal";
import type { Profile } from "@/db/profiles";
import { usageSecondsSince } from "@/db/usage";
import {
  IconChevronRight,
  IconHandStop,
  IconLock,
  IconPencil,
  IconSettings,
  Text,
  discoveryColour,
  focusRing,
  fontFamily,
  hitSlopFor,
  nudgeBubble,
  palette,
  radius,
  space,
  status,
  step,
  type StepId,
} from "@/design-system";
import { goHome } from "@/lib/go-home";
import {
  findInterest,
  ideasForToday,
  starterSuggestions,
  type Suggestion,
} from "@/lib/interests";
import type { NudgeSafety } from "@/lib/nudge-api";
import { useProfiles } from "@/lib/profiles";
import { savedPhotoUri } from "@/lib/saved-photo";
import {
  currentSessionSeconds,
  formatDuration,
  startOfToday,
} from "@/lib/usage";
import { router, useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useState } from "react";
import { Image, Pressable, StyleSheet, View } from "react-native";

// How many recent explorations to read when working out what they're into.
const INTEREST_WINDOW = 8;
// How many ideas to show when the ideas row is open.
const IDEAS_SHOWN = 2;

const divider = "rgba(17, 24, 39, 0.10)";
const dotOff = "#E5E3DC";
const segmentBg = "#ECEAE3";

// ── Helpers ────────────────────────────────────────────────────────────────

/** SQLite saves UTC as "YYYY-MM-DD HH:MM:SS". */
function entryDate(createdAt: string): Date {
  return new Date(createdAt.replace(" ", "T") + "Z");
}

/** "Today", "Yesterday", "Thu" this week, or "Nov 24" before that. */
function dayLabel(createdAt: string, now = new Date()): string {
  const date = entryDate(createdAt);
  if (Number.isNaN(date.getTime())) return "";
  const midnight = (d: Date) =>
    new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const daysAgo = Math.round((midnight(now) - midnight(date)) / 86_400_000);
  if (daysAgo === 0) return "Today";
  if (daysAgo === 1) return "Yesterday";
  if (daysAgo < 7)
    return date.toLocaleDateString(undefined, { weekday: "short" });
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/** Started within the last 7 days (today included), matching the dots. */
function isThisWeek(createdAt: string, now = new Date()): boolean {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
  return entryDate(createdAt) >= start;
}

/** The furthest step this exploration reached, from which answers were saved. */
function furthestStep(e: DashboardRow): StepId {
  if (e.finding_text) return "reflect";
  if (e.experiment_text) return "investigate";
  if (e.hypothesis_text) return "hypothesize";
  if (e.child_question_text) return "ask";
  return "observe";
}

/** "Finished", or where they stopped, in plain words ("Guess!" loses its "!"). */
function progressLabel(e: DashboardRow): string {
  const reached = furthestStep(e);
  return reached === "reflect"
    ? "Finished"
    : `Stopped at ${step(reached).label.replace("!", "")}`;
}

function titleOf(e: DashboardRow): string {
  return e.child_question_text ?? e.noticed_text ?? "An exploration";
}

/** "Mushrooms grew back" reads as "found out: mushrooms grew back". Leaves "I …" alone. */
function lowerFirst(text: string): string {
  return /^I\b/.test(text)
    ? text
    : text.charAt(0).toLowerCase() + text.slice(1);
}

/**
 * One question a grown-up can ask about the exploration, picked from how far
 * it got. A fixed template, not written by Claude, so it never says anything
 * about the science that could be wrong.
 */
function talkPrompt(e: DashboardRow): string {
  switch (furthestStep(e)) {
    case "reflect":
      return "What surprised you when you tried it?";
    case "investigate":
      return "What did you see when you tried it?";
    case "hypothesize":
      return "What do you think will happen? How could we find out together?";
    case "ask":
      return "What made you wonder about that?";
    default:
      return "What did you notice about it?";
  }
}

type Day = { label: string; isToday: boolean; count: number };

/** The last 7 days, oldest first. */
function lastSevenDays(entries: DashboardRow[], now = new Date()): Day[] {
  const days: Day[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const key = d.toDateString();
    days.push({
      label: d.toLocaleDateString(undefined, { weekday: "narrow" }),
      isToday: i === 0,
      count: entries.filter(
        (e) => entryDate(e.created_at).toDateString() === key,
      ).length,
    });
  }
  return days;
}

// What the safety level means, for a grown-up. "none" shows nothing.
const SAFETY_NOTE: Record<NudgeSafety, string | null> = {
  none: null,
  caution: "Nudge said to be careful",
  askAdult: "Nudge asked for a grown-up's help",
  doNotTouch: "Nudge said not to touch it",
  stop: "Nudge stopped this exploration",
};

// ── Screen ─────────────────────────────────────────────────────────────────

export default function Dashboard() {
  const { profiles, active } = useProfiles();
  // Which child's week the grown-up is looking at. Starts on whoever is
  // exploring; the switcher changes it without changing who's exploring.
  const [viewId, setViewId] = useState<number | null>(active?.id ?? null);
  const viewing = profiles.find((p) => p.id === viewId) ?? active;
  const viewingId = viewing?.id ?? null;
  const name = viewing?.name ?? "Your explorer";
  const db = useSQLiteContext();
  const [entries, setEntries] = useState<DashboardRow[]>([]);
  const [usageSeconds, setUsageSeconds] = useState(0);

  useFocusEffect(
    useCallback(() => {
      if (viewingId === null) return;
      listDashboardEntries(db, viewingId)
        .then(setEntries)
        .catch((error) => console.warn("Couldn't load the dashboard:", error));
      // Today only: from midnight, plus the visit that's running now (which
      // belongs to the child exploring, so only counts for them).
      const today = startOfToday();
      const running =
        viewingId === active?.id ? currentSessionSeconds(new Date(), today) : 0;
      usageSecondsSince(db, viewingId, today)
        .then((saved) => setUsageSeconds(saved + running))
        .catch((error) => console.warn("Couldn't load app time:", error));
    }, [db, viewingId, active?.id]),
  );

  const interest = findInterest(
    entries
      .slice(0, INTEREST_WINDOW)
      .flatMap((e) => [
        e.noticed_text,
        e.child_question_text,
        e.hypothesis_text,
        e.finding_text,
      ]),
  );
  const thisWeek = entries.filter((e) => isThisWeek(e.created_at));
  const safetyThisWeek = thisWeek.filter((e) => SAFETY_NOTE[e.safety_level]);
  const [latest, ...earlier] = entries;

  return (
    <Screen>
      <Header name={name} />
      {profiles.length > 1 && (
        <ChildSwitcher
          profiles={profiles}
          selectedId={viewingId}
          onSelect={setViewId}
        />
      )}

      <Summary
        name={name}
        explored={thisWeek.length}
        finished={thisWeek.filter((e) => e.finding_text).length}
        days={lastSevenDays(entries)}
        usage={formatDuration(usageSeconds)}
      />

      {safetyThisWeek.length > 0 && <SafetyLine entries={safetyThisWeek} />}

      {latest ? (
        <>
          <SectionLabel>Latest</SectionLabel>
          <LatestCard entry={latest} name={name} />
        </>
      ) : (
        <View style={styles.empty}>
          <Text variant="title">Nothing saved yet</Text>
          <Text variant="body" color={palette.navyMuted}>
            When {name} finishes an exploration, the photo, the question and
            what they found out show up here.
          </Text>
        </View>
      )}

      {earlier.length > 0 && (
        <View>
          <SectionLabel>Earlier</SectionLabel>
          {earlier.map((entry, i) => (
            <EntryRow
              key={entry.id}
              entry={entry}
              colour={discoveryColour(i + 1)}
              last={i === earlier.length - 1}
            />
          ))}
        </View>
      )}

      <IdeasRow
        name={name}
        topic={interest?.topic ?? null}
        suggestions={ideasForToday(
          interest?.suggestions ?? starterSuggestions,
          IDEAS_SHOWN,
        )}
      />
    </Screen>
  );
}

// ── Pieces ─────────────────────────────────────────────────────────────────

function Header({ name }: { name: string }) {
  return (
    <View style={styles.header}>
      <View style={styles.flex}>
        <Text variant="label" color={palette.navyMuted}>
          Grown-ups
        </Text>
        <Text variant="heading" numberOfLines={1} accessibilityRole="header">
          {name}'s week
        </Text>
      </View>
      <IconButton
        label="Settings"
        onPress={() => router.push("/grown-ups/settings")}
        icon={<IconSettings size={22} color={palette.navy} />}
      />
      {/* Leaving Grown-ups relocks it (see _layout), so Lock just goes home. */}
      <IconButton
        label="Lock and go back"
        onPress={goHome}
        dark
        icon={<IconLock size={18} color={palette.white} />}
      />
    </View>
  );
}

function IconButton({
  label,
  onPress,
  icon,
  dark = false,
}: {
  label: string;
  onPress: () => void;
  icon: React.ReactNode;
  dark?: boolean;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      hitSlop={hitSlopFor(44)}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.iconButton,
        dark && { backgroundColor: palette.navy },
        pressed && styles.pressed,
        focused && focusRing,
      ]}
    >
      {icon}
    </Pressable>
  );
}

/** A segmented control: whose week the dashboard shows. */
function ChildSwitcher({
  profiles,
  selectedId,
  onSelect,
}: {
  profiles: Profile[];
  selectedId: number | null;
  onSelect: (id: number) => void;
}) {
  return (
    <View
      style={styles.segments}
      accessibilityRole="tablist"
      accessibilityLabel="Choose a child"
    >
      {profiles.map((p) => (
        <Segment
          key={p.id}
          name={p.name}
          selected={p.id === selectedId}
          onPress={() => onSelect(p.id)}
        />
      ))}
    </View>
  );
}

function Segment({
  name,
  selected,
  onPress,
}: {
  name: string;
  selected: boolean;
  onPress: () => void;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      accessibilityRole="tab"
      accessibilityLabel={`${name}'s week`}
      accessibilityState={{ selected }}
      style={[
        styles.segment,
        selected && styles.segmentSelected,
        focused && focusRing,
      ]}
    >
      <Text
        variant="label"
        color={selected ? palette.navy : palette.navyMuted}
        numberOfLines={1}
      >
        {name}
      </Text>
    </Pressable>
  );
}

function SectionLabel({ children }: { children: string }) {
  return (
    <Text
      variant="label"
      color={palette.navyMuted}
      style={styles.sectionLabel}
      accessibilityRole="header"
    >
      {children}
    </Text>
  );
}

/** One sentence, a row of dots, and today's time as a quiet line. */
function Summary({
  name,
  explored,
  finished,
  days,
  usage,
}: {
  name: string;
  explored: number;
  finished: number;
  days: Day[];
  usage: string;
}) {
  const activeDays = days.filter((d) => d.count > 0).length;
  const sentence =
    explored === 0
      ? `${name} hasn't explored anything this week yet.`
      : `${name} explored ${explored} ${explored === 1 ? "thing" : "things"} this week and finished ${finished}.`;
  return (
    <View style={styles.summary}>
      <Text variant="title">{sentence}</Text>
      <View style={styles.summaryFoot}>
        <View
          style={styles.days}
          accessible
          accessibilityLabel={`Explored on ${activeDays} of the last 7 days`}
        >
          {days.map((d, i) => (
            <View
              key={i}
              style={styles.day}
              importantForAccessibility="no-hide-descendants"
            >
              <View
                style={[
                  styles.dot,
                  { backgroundColor: d.count > 0 ? palette.navy : dotOff },
                ]}
              />
              <Text
                variant="caption"
                color={d.isToday ? palette.navy : palette.navyMuted}
                style={d.isToday && { fontFamily: fontFamily[800] }}
              >
                {d.label}
              </Text>
            </View>
          ))}
        </View>
        <Text
          variant="caption"
          color={palette.navyMuted}
          accessibilityLabel={`${usage} in Nudge today`}
        >
          {usage} today
        </Text>
      </View>
    </View>
  );
}

/** This week's safety notes, gathered into one line. Opens the newest. */
function SafetyLine({ entries }: { entries: DashboardRow[] }) {
  const [focused, setFocused] = useState(false);
  const [newest] = entries;
  const note = SAFETY_NOTE[newest.safety_level];
  const more = entries.length - 1;
  const text = `${note} (${dayLabel(newest.created_at)}: ${titleOf(newest)})${more > 0 ? `, and ${more} more this week` : ""}.`;
  return (
    <Pressable
      onPress={() => router.push(`/grown-ups/${newest.id}`)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      accessibilityRole="button"
      accessibilityLabel={`Safety note: ${text}`}
      accessibilityHint="Opens the chat"
      style={({ pressed }) => [
        styles.safety,
        pressed && styles.pressed,
        focused && focusRing,
      ]}
    >
      <IconHandStop size={22} color={palette.navy} />
      <Text variant="body" style={styles.flex}>
        <Text variant="body" style={{ fontFamily: fontFamily[800] }}>
          Safety note:{" "}
        </Text>
        {text}
      </Text>
    </Pressable>
  );
}

/** A photo, or a bright tile with a pencil for typed explorations. */
function Thumb({
  entry,
  size,
  colour,
}: {
  entry: DashboardRow;
  size: number;
  colour: string;
}) {
  return (
    <View
      style={[
        styles.thumb,
        { width: size, height: size, backgroundColor: colour },
      ]}
    >
      {entry.photo_path ? (
        <Image
          source={{ uri: savedPhotoUri(entry.photo_path) }}
          style={styles.thumbPhoto}
        />
      ) : (
        <IconPencil size={Math.round(size / 3)} color={palette.navy} />
      )}
    </View>
  );
}

/** The one card on the page. */
function LatestCard({ entry, name }: { entry: DashboardRow; name: string }) {
  const [focused, setFocused] = useState(false);
  const title = titleOf(entry);
  const meta = `${dayLabel(entry.created_at)} · ${progressLabel(entry)}`;
  return (
    <Pressable
      onPress={() => router.push(`/grown-ups/${entry.id}`)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      accessibilityRole="button"
      accessibilityLabel={`Latest: ${title}. ${meta}`}
      accessibilityHint="Opens the whole chat"
      style={({ pressed }) => [
        styles.card,
        pressed && styles.pressed,
        focused && focusRing,
      ]}
    >
      <View style={styles.latestTop}>
        <Thumb entry={entry} size={72} colour={discoveryColour(0)} />
        <View style={styles.flex}>
          <Text variant="caption" color={palette.navyMuted}>
            {meta}
          </Text>
          <Text variant="title" numberOfLines={3}>
            {title}
          </Text>
        </View>
      </View>

      {entry.finding_text && (
        <Text variant="body">
          <Text variant="body" style={{ fontFamily: fontFamily[800] }}>
            Found out:{" "}
          </Text>
          {lowerFirst(entry.finding_text)}
        </Text>
      )}

      <View style={styles.ask}>
        <Text variant="label" color={step("reflect").text}>
          Ask {name}
        </Text>
        <Text variant="body" style={{ fontFamily: fontFamily[700] }}>
          "{talkPrompt(entry)}"
        </Text>
      </View>
    </Pressable>
  );
}

/** A plain row: no card, no chevron. */
function EntryRow({
  entry,
  colour,
  last,
}: {
  entry: DashboardRow;
  colour: string;
  last: boolean;
}) {
  const [focused, setFocused] = useState(false);
  const title = titleOf(entry);
  const safety = SAFETY_NOTE[entry.safety_level];
  const meta = `${dayLabel(entry.created_at)} · ${progressLabel(entry)}${safety ? " · Safety note" : ""}`;
  return (
    <Pressable
      onPress={() => router.push(`/grown-ups/${entry.id}`)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${meta}${safety ? `. ${safety}` : ""}`}
      accessibilityHint="Opens the whole chat"
      style={({ pressed }) => [
        styles.row,
        !last && styles.rowDivider,
        pressed && styles.pressed,
        focused && focusRing,
      ]}
    >
      <Thumb entry={entry} size={44} colour={colour} />
      <View style={styles.flex}>
        <Text
          variant="body"
          style={{ fontFamily: fontFamily[700] }}
          numberOfLines={2}
        >
          {title}
        </Text>
        <Text variant="caption" color={palette.navyMuted}>
          {meta}
        </Text>
      </View>
    </Pressable>
  );
}

/** Ideas sit behind one row at the bottom; tap to open them. */
function IdeasRow({
  name,
  topic,
  suggestions,
}: {
  name: string;
  topic: string | null;
  suggestions: Suggestion[];
}) {
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.ideas}>
      <Pressable
        onPress={() => setOpen((o) => !o)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        accessibilityRole="button"
        accessibilityLabel="Ideas to try together"
        accessibilityState={{ expanded: open }}
        style={({ pressed }) => [
          styles.ideasHead,
          pressed && styles.pressed,
          focused && focusRing,
        ]}
      >
        <View style={styles.flex}>
          <Text variant="body" style={{ fontFamily: fontFamily[800] }}>
            Ideas to try together
          </Text>
          <Text variant="caption" color={palette.navyMuted}>
            {topic
              ? `${name}'s into ${topic} lately`
              : "A few ways to get started"}
          </Text>
        </View>
        <View style={{ transform: [{ rotate: open ? "90deg" : "0deg" }] }}>
          <IconChevronRight size={20} color={palette.navy} />
        </View>
      </Pressable>
      {open &&
        suggestions.map((s) => (
          <View key={s.title} style={styles.idea}>
            <Text variant="label">{s.title}</Text>
            <Text variant="body" color={palette.navyMuted}>
              {s.idea}
            </Text>
          </View>
        ))}
    </View>
  );
}

// ── Styles ─────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.75 },

  header: { flexDirection: "row", alignItems: "center", gap: space[2] },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },

  segments: {
    flexDirection: "row",
    gap: space[1],
    padding: space[1],
    borderRadius: 14,
    backgroundColor: segmentBg,
    marginTop: space[2],
  },
  segment: {
    flex: 1,
    minHeight: 40,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  segmentSelected: { backgroundColor: palette.white },

  summary: { gap: 14, marginTop: space[4] },
  summaryFoot: { flexDirection: "row", alignItems: "flex-end", gap: space[4] },
  days: { flex: 1, flexDirection: "row", justifyContent: "space-between" },
  day: { alignItems: "center", gap: 6 },
  dot: { width: 12, height: 12, borderRadius: 6 },

  // Pale yellow with the hand icon: safety, but quieter than a SafetyCard.
  safety: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: space[4],
    paddingHorizontal: 14,
    paddingVertical: space[3],
    borderRadius: radius.lg,
    backgroundColor: palette.sunnyPale,
    borderWidth: 1.5,
    borderColor: status.safety.bg,
  },

  sectionLabel: { marginTop: space[6], marginBottom: space[1] },

  card: {
    backgroundColor: palette.white,
    borderRadius: radius.xl,
    padding: space[4],
    gap: 14,
  },
  latestTop: { flexDirection: "row", gap: 14, alignItems: "center" },
  ask: {
    backgroundColor: nudgeBubble,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: space[3],
    gap: 2,
  },

  thumb: {
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  thumbPhoto: { width: "100%", height: "100%" },

  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[3],
    paddingVertical: 14,
  },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: divider },

  empty: {
    backgroundColor: palette.white,
    borderRadius: radius.xl,
    padding: space[5],
    gap: space[1],
    marginTop: space[6],
  },

  ideas: {
    marginTop: space[6],
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: divider,
    overflow: "hidden",
  },
  ideasHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: space[4],
    paddingVertical: 14,
  },
  idea: { paddingHorizontal: space[4], paddingBottom: space[3], gap: 2 },
});
