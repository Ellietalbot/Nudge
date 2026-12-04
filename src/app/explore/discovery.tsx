import { bleed, Screen } from "@/components/screen";
import { countEntries, saveExploration } from "@/db/journal";
import {
  Button,
  DiscoveryStory,
  ErrorState,
  SafetyCard,
  FoundItOut,
  IconCheck,
  Illustration,
  Text,
  palette,
  radius,
  space,
  steps,
  useReduceMotion,
} from "@/design-system";
import { ERROR_COPY } from "@/lib/error-copy";
import { useExploration } from "@/lib/exploration-context";
import { useProfiles } from "@/lib/profiles";
import { gotItParams } from "@/lib/got-it";
import { buildEntry, storyOf } from "@/lib/journal-entry";
import { success } from "@/lib/haptics";
import { keepPhoto } from "@/lib/saved-photo";
import { router } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useEffect, useRef, useState } from "react";
import { Animated, StyleSheet, View } from "react-native";

/**
 * "You did it, scientist!": the payoff after Reflect. Celebrates finishing all
 * five steps (never whether the guess was right), tells the story of the
 * discovery in parts (I guessed, I tried, My big discovery), and saves to the
 * journal from here. "Explore something new" saves too, then starts over.
 */
export default function Discovery() {
  const { messages, stepStarts, photoUri, safety, reset } = useExploration();
  const db = useSQLiteContext();
  const { active } = useProfiles();
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const reduceMotion = useReduceMotion();
  const pop = useRef(new Animated.Value(0.6)).current;
  // One value per step tick (0 = hidden, 1 = shown), then one for the stamp.
  const ticks = useRef(steps.map(() => new Animated.Value(0))).current;
  const stamp = useRef(new Animated.Value(0)).current;

  // The celebration: the robot pops, the 5 ticks pop in one after another,
  // then "Found it out!" stamps onto the card with a happy buzz.
  useEffect(() => {
    if (reduceMotion) {
      // Jump straight to the end. (Before, returning early here left the robot
      // stuck at 60% size, because `pop` had already started at 0.6.)
      pop.setValue(1);
      ticks.forEach((t) => t.setValue(1));
      stamp.setValue(1);
      success();
      return;
    }
    const spring = (v: Animated.Value) =>
      Animated.spring(v, { toValue: 1, friction: 5, tension: 90, useNativeDriver: true });
    const stampIn = spring(stamp);
    const intro = Animated.parallel([
      spring(pop),
      Animated.sequence([Animated.delay(250), Animated.stagger(140, ticks.map(spring))]),
    ]);
    intro.start(({ finished }) => {
      if (!finished) return; // the screen was left (or Reduce Motion came on) part-way
      success();
      stampIn.start();
    });
    return () => {
      intro.stop();
      stampIn.stop();
    };
  }, [pop, ticks, stamp, reduceMotion]);

  // What to show: the same summary the journal will keep.
  const story = storyOf(buildEntry(messages, stepStarts, null, safety));
  // "Discovery #N": this child's saved explorations, plus this one.
  const [number, setNumber] = useState<number>();
  useEffect(() => {
    if (!active) return;
    countEntries(db, active.id)
      .then((n) => setNumber(n + 1))
      .catch(() => {}); // no number is fine
  }, [db, active]);

  async function save(then: "journal" | "explore") {
    if (saving) return; // a second tap while saving would save twice
    if (!active) return; // can't happen: exploring needs a child
    setSaving(true);
    setSaveFailed(false);
    try {
      const photoPath = photoUri ? await keepPhoto(photoUri) : null;
      const entry = buildEntry(messages, stepStarts, photoPath, safety);
      const id = await saveExploration(db, entry, active.id);
      console.log(`Saved journal entry ${id} for profile ${active.id}: ${entry.chat.length} messages, photo ${photoPath ?? "none"}`);
      router.dismissTo("/"); // close the exploration, back to Home
      if (then === "journal") {
        router.push({ pathname: "/journal", params: gotItParams("Saved to your journal!") });
      } else {
        router.push("/explore");
      }
      reset(); // after leaving, so this screen doesn't flash empty
    } catch (error) {
      console.error("Saving the journal entry failed:", error);
      setSaveFailed(true); // the exploration is still in memory, so Try again works
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen topColor={palette.blue}>
      <View style={[bleed, styles.stage]}>
        <View style={styles.art} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          <View style={styles.blob} />
          <Animated.View style={{ transform: [{ scale: pop }] }}>
            <Illustration name="robotAnswering" size={168} />
          </Animated.View>
        </View>
        <Text variant="display" color={palette.white} align="center" accessibilityRole="header">
          You did it, scientist!
        </Text>
      </View>

      <View style={styles.card}>
        {/* The stamp: starts big and see-through, lands normal size and tilted.
            Decoration only: the header already says "You made a discovery!". */}
        <Animated.View
          style={[
            styles.stamp,
            {
              opacity: stamp.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1], extrapolate: "clamp" }),
              transform: [{ scale: stamp.interpolate({ inputRange: [0, 1], outputRange: [2.4, 1] }) }, { rotate: "-8deg" }],
            },
          ]}
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
        >
          <FoundItOut large />
        </Animated.View>
        {/* A safety warning from any step stays with the discovery. */}
        <DiscoveryStory
          number={number}
          {...story}
          safetyNote={
            safety !== "none" && safety !== "stop" ? (
              <SafetyCard level={safety} compact />
            ) : undefined
          }
        />
        <View style={styles.ticks} accessible accessibilityLabel="All 5 steps complete">
          <View style={styles.tickRow} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
            {steps.map((s, i) => (
              <Animated.View
                key={s.id}
                style={[styles.tick, { backgroundColor: s.bg, opacity: ticks[i], transform: [{ scale: ticks[i] }] }]}
              >
                <IconCheck size={18} color={s.fg} strokeWidth={3} />
              </Animated.View>
            ))}
          </View>
          <Text variant="label" color={palette.navyMuted} align="center" importantForAccessibility="no">
            All 5 steps complete!
          </Text>
        </View>
      </View>

      {saveFailed && (
        <ErrorState title={ERROR_COPY.save.title} body={ERROR_COPY.save.body} onRetry={() => save("journal")} />
      )}
      <View style={styles.actions}>
        <Button
          label={saving ? "Saving…" : "Save my discovery"}
          size="lg"
          fullWidth
          disabled={saving}
          icon={({ color, size }) => <IconCheck color={color} size={size} />}
          onPress={() => save("journal")}
        />
        <Button
          label="Explore something new"
          variant="secondary"
          fullWidth
          disabled={saving}
          onPress={() => save("explore")}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  stage: {
    backgroundColor: palette.blue,
    paddingTop: space[6],
    paddingBottom: space[8],
    paddingHorizontal: space[6],
    borderBottomLeftRadius: radius.xxl + 8,
    borderBottomRightRadius: radius.xxl + 8,
    gap: space[3],
    marginBottom: space[5],
  },
  art: { height: 220, alignItems: "center", justifyContent: "center" },
  blob: {
    position: "absolute",
    width: 210,
    height: 196,
    backgroundColor: "rgba(255,255,255,0.5)",
    borderTopLeftRadius: 110,
    borderTopRightRadius: 84,
    borderBottomLeftRadius: 92,
    borderBottomRightRadius: 116,
    transform: [{ rotate: "-6deg" }],
  },

  card: {
    backgroundColor: palette.white,
    borderRadius: radius.xl,
    padding: space[5],
    gap: space[3],
  },
  stamp: { position: "absolute", top: -14, right: space[4], zIndex: 1 },
  ticks: { gap: space[2], marginTop: space[1] },
  tickRow: { flexDirection: "row", justifyContent: "center", gap: space[3] },
  // Ink edge so the pale colours still read as shapes.
  tick: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: palette.navy,
    alignItems: "center",
    justifyContent: "center",
  },
  actions: { gap: space[3], marginTop: space[5] },
});
