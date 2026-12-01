import { bleed, Screen } from "@/components/screen";
import { listDashboardEntries, type DashboardRow } from "@/db/journal";
import { usageSecondsSince } from "@/db/usage";
import {
  IconBug,
  IconCheck,
  IconChevronRight,
  IconHandStop,
  IconLightbulb,
  IconLock,
  IconPencil,
  IconSearch,
  IconSettings,
  IconSprout,
  IconStar,
  IconSun,
  Text,
  focusRing,
  fontFamily,
  hairline,
  hitSlopFor,
  nudgeBubble,
  palette,
  radius,
  shadow,
  space,
  step,
  stepChip,
  steps,
  type StepId,
} from "@/design-system";
import type { Profile } from "@/db/profiles";
import { useProfiles } from "@/lib/profiles";
import { goHome } from "@/lib/go-home";
import { findInterest, starterSuggestions, type Suggestion } from "@/lib/interests";
import { formatEntryDateTime } from "@/lib/journal-entry";
import type { NudgeSafety } from "@/lib/nudge-api";
import { savedPhotoUri } from "@/lib/saved-photo";
import { currentSessionSeconds, formatDuration, startOfToday } from "@/lib/usage";
import { router, useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useState } from "react";
import { Image, Pressable, StyleSheet, View } from "react-native";

// How many recent explorations to read when working out what they're into.
const INTEREST_WINDOW = 8;
// How many ideas to show in the interest card.
const IDEAS_SHOWN = 2;

const softEdge = "rgba(17, 24, 39, 0.08)";

// ── Helpers ────────────────────────────────────────────────────────────────

/** SQLite saves UTC as "YYYY-MM-DD HH:MM:SS". */
function entryDate(createdAt: string): Date {
  return new Date(createdAt.replace(" ", "T") + "Z");
}

/** The furthest step this exploration reached, from which answers were saved. */
function furthestStep(e: DashboardRow): StepId {
  if (e.finding_text) return "reflect";
  if (e.experiment_text) return "investigate";
  if (e.hypothesis_text) return "hypothesize";
  if (e.child_question_text) return "ask";
  return "observe";
}

/** "Mushrooms grew back" reads as "I learned mushrooms grew back". Leaves "I …" alone. */
function lowerFirst(text: string): string {
  return /^I\b/.test(text) ? text : text.charAt(0).toLowerCase() + text.slice(1);
}

function interestIcon(topic: string) {
  if (topic.startsWith("bugs")) return IconBug;
  if (topic.startsWith("plants")) return IconSprout;
  if (topic.startsWith("weather")) return IconSun;
  if (topic.startsWith("space")) return IconStar;
  if (topic.startsWith("light")) return IconLightbulb;
  return IconSearch;
}

type Day = { label: string; isToday: boolean; count: number; best: StepId | null };

/** The last 7 days, oldest first. Each day takes the colour of the furthest step reached that day. */
function lastSevenDays(entries: DashboardRow[], now = new Date()): Day[] {
  const days: Day[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const key = d.toDateString();
    const that = entries.filter((e) => entryDate(e.created_at).toDateString() === key);
    const best = that
      .map(furthestStep)
      .reduce<StepId | null>((a, b) => (a && step(a).num >= step(b).num ? a : b), null);
    days.push({
      label: d.toLocaleDateString(undefined, { weekday: "narrow" }),
      isToday: i === 0,
      count: that.length,
      best,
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
  // exploring; the chips switch it without changing who's exploring.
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
      const running = viewingId === active?.id ? currentSessionSeconds(new Date(), today) : 0;
      usageSecondsSince(db, viewingId, today)
        .then((saved) => setUsageSeconds(saved + running))
        .catch((error) => console.warn("Couldn't load app time:", error));
    }, [db, viewingId, active?.id]),
  );

  const interest = findInterest(
    entries
      .slice(0, INTEREST_WINDOW)
      .flatMap((e) => [e.noticed_text, e.child_question_text, e.hypothesis_text, e.finding_text]),
  );
  const days = lastSevenDays(entries);
  const thisWeek = days.reduce((n, d) => n + d.count, 0);
  const [latest, ...earlier] = entries;

  return (
    <Screen topColor={palette.blue}>
      <View style={[bleed, styles.stage]}>
        <Header name={name} />
        {profiles.length > 1 && (
          <ChildChips profiles={profiles} selectedId={viewingId} onSelect={setViewId} />
        )}
        <WeekCard days={days} count={thisWeek} usage={formatDuration(usageSeconds)} />
      </View>

      {latest ? (
        <>
          <SectionLabel>Latest discovery</SectionLabel>
          <LatestCard entry={latest} />
        </>
      ) : (
        <View style={styles.emptyCard}>
          <Text variant="title">Nothing saved yet</Text>
          <Text variant="body" color={palette.navyMuted}>
            When {name} finishes an exploration, the photo, the guess and what they found out show up here.
          </Text>
        </View>
      )}

      <InterestCard
        name={name}
        topic={interest?.topic ?? null}
        suggestions={(interest?.suggestions ?? starterSuggestions).slice(0, IDEAS_SHOWN)}
      />

      {earlier.length > 0 && <SectionLabel>Earlier</SectionLabel>}
      <View style={styles.rows}>
        {earlier.map((entry) => (
          <EntryRow key={entry.id} entry={entry} />
        ))}
      </View>
    </Screen>
  );
}

// ── Pieces ─────────────────────────────────────────────────────────────────

function Header({ name }: { name: string }) {
  return (
    <View style={styles.header}>
      <View style={styles.avatar} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <Text variant="title">{name.charAt(0).toUpperCase()}</Text>
      </View>
      <View style={styles.headerText}>
        <Text variant="label" color={palette.white}>
          Grown-ups
        </Text>
        <Text variant="heading" color={palette.white} numberOfLines={1} accessibilityRole="header">
          {name}'s week
        </Text>
      </View>
      <RoundButton
        label="Settings"
        onPress={() => router.push("/grown-ups/settings")}
        icon={<IconSettings size={20} color={palette.navy} />}
      />
      {/* Leaving Grown-ups relocks it (see _layout), so Lock just goes home. */}
      <RoundButton
        label="Lock and go back"
        onPress={goHome}
        icon={<IconLock size={20} color={palette.navy} />}
      />
    </View>
  );
}

/** One pill per child: whose week the dashboard shows. */
function ChildChips({
  profiles,
  selectedId,
  onSelect,
}: {
  profiles: Profile[];
  selectedId: number | null;
  onSelect: (id: number) => void;
}) {
  return (
    <View style={styles.chips} accessibilityRole="tablist" accessibilityLabel="Choose a child">
      {profiles.map((p) => (
        <ChildChip key={p.id} name={p.name} selected={p.id === selectedId} onPress={() => onSelect(p.id)} />
      ))}
    </View>
  );
}

function ChildChip({ name, selected, onPress }: { name: string; selected: boolean; onPress: () => void }) {
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      hitSlop={hitSlopFor(44)}
      accessibilityRole="tab"
      accessibilityLabel={`${name}'s week`}
      accessibilityState={{ selected }}
      style={({ pressed }) => [
        styles.chip,
        selected && styles.chipSelected,
        pressed && { opacity: 0.8 },
        focused && focusRing,
      ]}
    >
      <Text variant="label" color={selected ? palette.white : palette.navy} numberOfLines={1}>
        {name}
      </Text>
    </Pressable>
  );
}

function RoundButton({ label, onPress, icon }: { label: string; onPress: () => void; icon: React.ReactNode }) {
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      hitSlop={hitSlopFor(44)}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.round, pressed && { opacity: 0.7 }, focused && focusRing]}
    >
      {icon}
    </Pressable>
  );
}

function SectionLabel({ children }: { children: string }) {
  return (
    <Text variant="label" color={palette.navyMuted} style={styles.sectionLabel} accessibilityRole="header">
      {children}
    </Text>
  );
}

function WeekCard({ days, count, usage }: { days: Day[]; count: number; usage: string }) {
  const active = days.filter((d) => d.count > 0).length;
  return (
    <View style={styles.card}>
      <View style={styles.weekTop}>
        <View accessible accessibilityLabel={`${count} ${count === 1 ? "exploration" : "explorations"} in the last 7 days, on ${active} ${active === 1 ? "day" : "days"}`}>
          <Text variant="display">{count}</Text>
          <Text variant="label" color={palette.navyMuted}>
            {count === 1 ? "exploration" : "explorations"} this week
          </Text>
        </View>
        <View style={styles.weekRight} accessible accessibilityLabel={`${usage} in Nudge today`}>
          <Text variant="title" align="right">{usage}</Text>
          <Text variant="label" color={palette.navyMuted} align="right">
            in Nudge today
          </Text>
        </View>
      </View>
      <View style={styles.days} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {days.map((d, i) => {
          // Chip colours keep the count readable (Investigate's orange is too bright for small text).
          const chip = d.best ? stepChip(step(d.best)) : null;
          return (
          <View key={i} style={styles.day}>
            <View
              style={[
                styles.dayBox,
                chip ? { backgroundColor: chip.bg, borderWidth: chip.border ? 2 : 0, borderColor: chip.border } : styles.dayEmpty,
                d.isToday && styles.dayToday,
              ]}
            >
              {/* The mark, not the fill, carries the meaning: pale fills are under 3:1 on white. */}
              {chip && (d.count > 1
                ? <Text variant="label" color={chip.fg}>{d.count}</Text>
                : <IconCheck size={16} color={chip.fg} strokeWidth={3} />)}
            </View>
            <Text variant="caption" color={d.isToday ? palette.navy : palette.navyMuted} style={d.isToday && { fontFamily: fontFamily[800] }}>
              {d.label}
            </Text>
          </View>
          );
        })}
      </View>
    </View>
  );
}

function StepDots({ reached }: { reached: StepId }) {
  const upTo = step(reached).num;
  return (
    <View style={styles.dots}>
      {steps.map((s) => (
        <View
          key={s.id}
          style={[styles.dot, s.num <= upTo ? [styles.dotDone, { backgroundColor: s.bg }] : styles.dotTodo]}
        />
      ))}
    </View>
  );
}

function Photo({ path, size }: { path: string; size: number }) {
  return (
    <View style={[styles.photo, { width: size, height: size }]}>
      <Image source={{ uri: savedPhotoUri(path) }} style={styles.photoImg} />
    </View>
  );
}

function LatestCard({ entry }: { entry: DashboardRow }) {
  const [focused, setFocused] = useState(false);
  const title = entry.child_question_text ?? entry.noticed_text ?? "An exploration";
  const reached = furthestStep(entry);
  const safety = SAFETY_NOTE[entry.safety_level];
  const reflect = step("reflect");
  return (
    <Pressable
      onPress={() => router.push(`/grown-ups/${entry.id}`)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      accessibilityRole="button"
      accessibilityLabel={`Latest: ${title}. ${formatEntryDateTime(entry.created_at)}`}
      accessibilityHint="Opens the whole chat"
      style={({ pressed }) => [styles.card, styles.tappable, pressed && styles.pressed, focused && focusRing]}
    >
      <View style={styles.latestTop}>
        {entry.photo_path ? (
          <View style={styles.sticker}>
            <Photo path={entry.photo_path} size={84} />
            <View style={styles.tape} />
          </View>
        ) : (
          <View style={[styles.tile, { width: 64, height: 64, backgroundColor: step("observe").pale }]}>
            <IconPencil size={26} color={palette.navy} />
          </View>
        )}
        <View style={styles.flex}>
          <Text variant="caption" color={palette.navyMuted}>
            {formatEntryDateTime(entry.created_at)}
          </Text>
          <Text variant="title" numberOfLines={3}>
            {title}
          </Text>
        </View>
      </View>

      {entry.finding_text && (
        <View style={[styles.learned, { backgroundColor: reflect.pale }]}>
          <Text variant="body">
            <Text variant="body" color={reflect.text} style={{ fontFamily: fontFamily[800] }}>
              I learned{" "}
            </Text>
            {lowerFirst(entry.finding_text)}
          </Text>
        </View>
      )}

      {safety && <SafetyPill text={safety} />}

      <View style={styles.latestFoot}>
        <StepDots reached={reached} />
        <Text variant="label" color={palette.navyMuted} style={styles.flex}>
          {reached === "reflect" ? "All 5 steps" : `Reached ${step(reached).label}`}
        </Text>
        <Text variant="label" style={styles.link}>
          Read the chat
        </Text>
      </View>
    </Pressable>
  );
}

function SafetyPill({ text }: { text: string }) {
  return (
    <View style={styles.safety}>
      <IconHandStop size={14} color={palette.navy} />
      <Text variant="label">{text}</Text>
    </View>
  );
}

function InterestCard({ name, topic, suggestions }: { name: string; topic: string | null; suggestions: Suggestion[] }) {
  const ask = step("ask");
  const Icon = interestIcon(topic ?? "");
  return (
    <View style={[styles.interest, { backgroundColor: nudgeBubble }]}>
      <View style={styles.interestTop}>
        <View style={[styles.tile, { backgroundColor: ask.bg }]}>
          <Icon size={28} color={palette.navy} />
        </View>
        <View style={styles.flex}>
          <Text variant="label" color={ask.text}>
            {topic ? `Lately ${name}'s into` : "Ideas to try together"}
          </Text>
          <Text variant="title">
            {topic ? topic.charAt(0).toUpperCase() + topic.slice(1) : "Get the curiosity rolling"}
          </Text>
        </View>
      </View>
      {suggestions.map((s) => (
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

function EntryRow({ entry }: { entry: DashboardRow }) {
  const [focused, setFocused] = useState(false);
  const title = entry.child_question_text ?? entry.noticed_text ?? "An exploration";
  const reached = step(furthestStep(entry));
  const safety = SAFETY_NOTE[entry.safety_level];
  const kind = entry.input_type === "photo" ? "Photo" : "Typed";
  return (
    <Pressable
      onPress={() => router.push(`/grown-ups/${entry.id}`)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${formatEntryDateTime(entry.created_at)}. Reached ${reached.label}${safety ? `. ${safety}` : ""}`}
      accessibilityHint="Opens the whole chat"
      style={({ pressed }) => [styles.row, styles.tappable, pressed && styles.pressed, focused && focusRing]}
    >
      {entry.photo_path ? (
        <View style={{ transform: [{ rotate: "-2deg" }] }}>
          <Photo path={entry.photo_path} size={56} />
        </View>
      ) : (
        <View style={[styles.tile, { backgroundColor: step("observe").pale }]}>
          <IconPencil size={22} color={palette.navy} />
        </View>
      )}
      <View style={styles.flex}>
        <Text variant="caption" color={palette.navyMuted}>
          {formatEntryDateTime(entry.created_at)} · {kind}
        </Text>
        <Text variant="title" numberOfLines={2}>
          {title}
        </Text>
        <Text variant="caption" color={palette.navyMuted}>
          {reached.id === "reflect" ? "Finished all 5 steps" : "Reached "}
          {reached.id !== "reflect" && (
            <Text variant="caption" color={reached.text} style={{ fontFamily: fontFamily[800] }}>
              {reached.label}
            </Text>
          )}
        </Text>
        {safety && <SafetyPill text={safety} />}
      </View>
      <IconChevronRight size={22} color={palette.navy} />
    </Pressable>
  );
}

// ── Styles ─────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0, gap: 2 },

  // The blue stage across the top.
  stage: {
    backgroundColor: palette.blue,
    paddingTop: space[5],
    paddingBottom: space[5],
    borderBottomLeftRadius: radius.xxl + 8,
    borderBottomRightRadius: radius.xxl + 8,
    marginBottom: space[1],
  },
  header: { flexDirection: "row", alignItems: "center", gap: space[3], marginBottom: space[4] },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    backgroundColor: step("ask").bg,
    borderWidth: 3,
    borderColor: palette.white,
    alignItems: "center",
    justifyContent: "center",
  },
  headerText: { flex: 1, minWidth: 0 },
  round: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: palette.white,
    borderWidth: 1.5,
    borderColor: hairline,
    alignItems: "center",
    justifyContent: "center",
  },

  chips: { flexDirection: "row", flexWrap: "wrap", gap: space[2], marginBottom: space[4] },
  chip: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: space[4],
    borderRadius: radius.pill,
    backgroundColor: palette.white,
    borderWidth: 2,
    borderColor: palette.white,
  },
  chipSelected: { backgroundColor: palette.navy, borderColor: palette.white },

  sectionLabel: { marginTop: space[4], marginBottom: space[1] },

  card: {
    backgroundColor: palette.white,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: softEdge,
    padding: space[4],
    gap: space[3],
  },
  // Raised edge = tappable (the press shadow rule).
  tappable: { borderColor: palette.skyPress, boxShadow: shadow.press(palette.skyPress, 4) },
  pressed: { boxShadow: undefined, transform: [{ translateY: 4 }] },

  weekTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", gap: space[4] },
  weekRight: { flexShrink: 1, alignItems: "flex-end" },
  days: { flexDirection: "row", justifyContent: "space-between" },
  day: { alignItems: "center", gap: 4 },
  dayBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  dayEmpty: { borderWidth: 2, borderStyle: "dashed", borderColor: palette.edge },
  dayToday: { borderWidth: 2.5, borderStyle: "solid", borderColor: palette.navy },

  latestTop: { flexDirection: "row", gap: space[4], alignItems: "flex-start" },
  sticker: { transform: [{ rotate: "-4deg" }], marginTop: 6 },
  tape: {
    position: "absolute",
    top: -8,
    left: 24,
    width: 38,
    height: 13,
    backgroundColor: "rgba(244, 166, 198,0.85)",
    transform: [{ rotate: "6deg" }],
  },
  photo: {
    borderRadius: 8,
    borderWidth: 4,
    borderColor: palette.white,
    backgroundColor: palette.white,
    boxShadow: shadow.sticker,
    overflow: "hidden",
  },
  photoImg: { width: "100%", height: "100%", borderRadius: 4 },
  learned: { borderRadius: radius.md, paddingHorizontal: space[3], paddingVertical: 10 },
  latestFoot: { flexDirection: "row", alignItems: "center", gap: space[2] },
  link: { textDecorationLine: "underline" },
  dots: { flexDirection: "row", gap: 5 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  dotDone: { borderWidth: 1.5, borderColor: palette.navy },
  dotTodo: { borderWidth: 1.5, borderColor: palette.edge },

  emptyCard: {
    backgroundColor: palette.white,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: softEdge,
    padding: space[5],
    gap: space[1],
    marginTop: space[4],
  },

  interest: { borderRadius: radius.xl, padding: space[4], gap: space[2], marginTop: space[4] },
  interestTop: { flexDirection: "row", alignItems: "center", gap: space[3], marginBottom: space[1] },
  tile: { width: 56, height: 56, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  idea: { backgroundColor: palette.white, borderRadius: radius.md, padding: space[3], gap: 2 },

  rows: { gap: space[3] },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[3],
    backgroundColor: palette.white,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    padding: space[3],
  },
  safety: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    backgroundColor: palette.sunny,
    borderRadius: radius.pill,
    paddingHorizontal: space[3],
    paddingVertical: space[1],
    marginTop: space[1],
  },
});
