import { bleed, Screen } from "@/components/screen";
import {
  Button,
  Illustration,
  IllustrationName,
  ReadAloudButton,
  StepId,
  Text,
  palette,
  radius,
  space,
  step,
} from "@/design-system";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

// Each page is filled with the colour of the step it introduces.
const pages: {
  illustration: IllustrationName;
  stepId: StepId;
  title: string;
  body: string;
}[] = [
  {
    illustration: "robotPointing",
    stepId: "observe",
    title: "Look closely",
    body: "Find something interesting. Take a photo or tell me about it.",
  },
  {
    illustration: "robotQuestion",
    stepId: "ask",
    title: "Ask questions",
    body: "Ask your own question about it. I’ll help you think!",
  },
  {
    illustration: "robotThinking",
    stepId: "hypothesize",
    title: "Figure it out",
    body: "We’ll guess, try it out, and see what happens!",
  },
];

export default function Onboarding({ onDone }: { onDone: () => void }) {
  const [page, setPage] = useState(0);
  const current = pages[page];
  const isLast = page === pages.length - 1;
  const colour = step(current.stepId);

  return (
    <Screen scroll={false} topColor={colour.bg}>
      <View style={[bleed, styles.page, { backgroundColor: colour.bg }]}>
      <PageDots count={pages.length} active={page} />

      <View style={styles.middle}>
        <View style={styles.art}>
          <View style={styles.blob} />
          {/* Wrapped so it paints above the blob on web too. */}
          <View>
            <Illustration name={current.illustration} size={200} />
          </View>
        </View>
        <Text variant="display" align="center">
          {current.title}
        </Text>
        <Text variant="reading" align="center" style={styles.body}>
          {current.body}
        </Text>
        <View style={styles.readAloud}>
          <ReadAloudButton text={`${current.title}. ${current.body}`} />
        </View>
      </View>

      <Button
        label={isLast ? "Let's go!" : "Next"}
        size="lg"
        fullWidth
        onPress={() => {
          if (isLast) {
            onDone();
          } else {
            setPage((p) => p + 1);
          }
        }}
        style={styles.next}
      />
      </View>
    </Screen>
  );
}

function PageDots({ count, active }: { count: number; active: number }) {
  return (
    <View
      style={styles.dots}
      accessible
      accessibilityLabel={`Page ${active + 1} of ${count}`}
    >
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={[styles.dot, i === active && styles.dotActive]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  // Fills the whole screen, bottom edge included.
  page: { flex: 1, marginBottom: -space[5], paddingTop: space[5] },
  dots: {
    flexDirection: "row",
    justifyContent: "center",
    gap: space[2],
    paddingTop: space[2],
  },
  // Outlined in ink so they read on every page colour (5:1 or more).
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: palette.navy,
  },
  dotActive: { width: 30, backgroundColor: palette.navy },
  middle: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: space[4],
  },
  art: {
    width: 280,
    height: 260,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: space[2],
  },
  // A soft, slightly tilted rounded shape rather than a perfect circle.
  blob: {
    position: "absolute",
    width: 260,
    height: 240,
    borderRadius: radius.xxl * 4,
    backgroundColor: palette.white,
    transform: [{ rotate: "-8deg" }],
  },
  body: { maxWidth: 340 },
  readAloud: { alignItems: "center" },
  next: { marginBottom: space[6] },
});
