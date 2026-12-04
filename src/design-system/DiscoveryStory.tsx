/**
 * DiscoveryStory: the child's discovery told in small, recognisable parts instead of
 * one paragraph. Each part wears its step's colour and icon, so it also retells the
 * steps that got them here:
 *   I guessed…        (Make a guess)
 *   I tried…          (Try it out), or I predicted… when they skipped the test
 *   My big discovery!  (What I learned): the big idea, the simple answer, Tell me more.
 * Used on the "You did it!" screen and at the top of a saved journal page.
 * Any part that's missing is left out.
 */
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from './Button';
import { IconPlus } from './icons';
import { stepIcon } from './stepIcons';
import { Text } from './Text';
import { palette, radius, space, step as getStep, type StepId } from './tokens';

export type DiscoveryStoryProps = {
  /** "Discovery #22". Leave out when unknown. */
  number?: number;
  /** The wonder question: "Why do keys pop back up?" */
  title: string;
  guessed?: string | null;
  tried?: string | null;
  /** What their own test showed. */
  showed?: string | null;
  /** What they thought would happen, when they skipped the test. */
  predicted?: string | null;
  /** What the test can't tell us ("Something to remember"). */
  limit?: string | null;
  /** A safety reminder that stays with the discovery, e.g. "Never touch or eat wild mushrooms." */
  safetyNote?: React.ReactNode;
  bigIdea?: string | null;
  takeaway?: string | null;
  more?: string | null;
};

function Part({ stepId, heading, children }: { stepId: StepId; heading: string; children: React.ReactNode }) {
  const s = getStep(stepId);
  const Icon = stepIcon[stepId];
  return (
    <View style={[styles.part, { backgroundColor: s.pale }]}>
      <View style={styles.partHead}>
        <View style={[styles.partIcon, { backgroundColor: s.bg }]}>
          <Icon size={18} color={s.fg} />
        </View>
        <Text variant="label" color={s.text}>{heading}</Text>
      </View>
      {children}
    </View>
  );
}

export function DiscoveryStory({ number, title, guessed, tried, showed, predicted, limit, safetyNote, bigIdea, takeaway, more }: DiscoveryStoryProps) {
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.story}>
      {number ? <Text variant="label" color={palette.navyMuted}>Discovery #{number}</Text> : null}
      <Text variant="heading" accessibilityRole="header">{title}</Text>

      {guessed ? (
        <Part stepId="hypothesize" heading="I guessed…">
          <Text variant="reading">{guessed}</Text>
        </Part>
      ) : null}

      {tried || showed ? (
        <Part stepId="investigate" heading="I tried…">
          {tried ? <Text variant="reading">{tried}</Text> : null}
          {showed ? <Text variant="body" color={palette.navyMuted}>{showed}</Text> : null}
        </Part>
      ) : null}

      {predicted && !tried ? (
        <Part stepId="investigate" heading="I predicted…">
          <Text variant="reading">{predicted}</Text>
        </Part>
      ) : null}

      {bigIdea || takeaway ? (
        <Part stepId="reflect" heading="My big discovery!">
          {bigIdea ? <Text variant="title">{bigIdea}</Text> : null}
          {takeaway ? <Text variant="reading">{takeaway}</Text> : null}
          {more ? (
            open ? (
              <Text variant="body">{more}</Text>
            ) : (
              <Button
                label="Tell me more!"
                variant="quiet"
                icon={({ color, size }) => <IconPlus color={color} size={size} />}
                onPress={() => setOpen(true)}
              />
            )
          ) : null}
        </Part>
      ) : null}

      {limit ? (
        <View style={styles.limit} accessible accessibilityLabel={`Something to remember: ${limit}`}>
          <Text variant="label">💡 Something to remember</Text>
          <Text variant="body">{limit}</Text>
        </View>
      ) : null}

      {safetyNote}
    </View>
  );
}

const styles = StyleSheet.create({
  story: { gap: space[3] },
  part: { borderRadius: radius.md, padding: space[4], gap: space[2] },
  partHead: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  limit: { borderRadius: radius.md, padding: space[4], gap: space[1], backgroundColor: palette.sunnyPale },
  partIcon: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
});
