import { bleed, Screen } from "@/components/screen";
import { saveExploration } from "@/db/journal";
import {
  Button,
  ErrorState,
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
import { buildEntry } from "@/lib/journal-entry";
import { keepPhoto } from "@/lib/saved-photo";
import { router } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useEffect, useRef, useState } from "react";
import { Animated, StyleSheet, View } from "react-native";

/**
 * "You made a discovery!": the payoff after Reflect. Celebrates finishing all
 * five steps (never whether the guess was right), shows what they asked and
 * found out, and saves to the journal from here.
 */
export default function Discovery() {
  const { messages, stepStarts, photoUri, safety, reset } = useExploration();
  const db = useSQLiteContext();
  const { active } = useProfiles();
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const reduceMotion = useReduceMotion();
  const pop = useRef(new Animated.Value(reduceMotion ? 1 : 0.6)).current;

  useEffect(() => {
    if (reduceMotion) return;
    Animated.spring(pop, { toValue: 1, friction: 4, tension: 80, useNativeDriver: true }).start();
  }, [pop, reduceMotion]);

  // What to show: the same summary the journal will keep.
  const summary = buildEntry(messages, stepStarts, null, safety);
  const question = summary.childQuestion ?? summary.noticed ?? "My discovery";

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
          You made a discovery!
        </Text>
        <Text variant="reading" color={palette.white} align="center">
          You asked, guessed, tested and found something out.
        </Text>
      </View>

      <View style={styles.card}>
        <Text variant="label" color={palette.navyMuted}>My new discovery</Text>
        <Text variant="heading">{question}</Text>
        {summary.finding && (
          <View style={[styles.found, { backgroundColor: steps[4].pale }]}>
            <Text variant="label" color={steps[4].text}>What I found out</Text>
            <Text variant="reading">{summary.finding}</Text>
          </View>
        )}
        <View style={styles.ticks} accessible accessibilityLabel="All 5 steps done">
          <View style={styles.tickRow} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
            {steps.map((s) => (
              <View key={s.id} style={[styles.tick, { backgroundColor: s.bg }]}>
                <IconCheck size={18} color={s.fg} strokeWidth={3} />
              </View>
            ))}
          </View>
          <Text variant="label" color={palette.navyMuted} align="center" importantForAccessibility="no">
            All 5 steps done!
          </Text>
        </View>
      </View>

      {saveFailed && (
        <ErrorState title={ERROR_COPY.save.title} body={ERROR_COPY.save.body} onRetry={() => save("journal")} />
      )}
      <View style={styles.actions}>
        <Button
          label={saving ? "Saving…" : "Save to my journal"}
          size="lg"
          fullWidth
          disabled={saving}
          icon={({ color, size }) => <IconCheck color={color} size={size} />}
          onPress={() => save("journal")}
        />
        <Button
          label="Save and ask something new"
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
  found: { borderRadius: radius.md, padding: space[4], gap: space[1] },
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
