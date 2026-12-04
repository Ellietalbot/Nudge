/**
 * Tap-to-answer, docked under the chat like the Make a guess builder.
 * Used in Look closely, Wonder and What I learned.
 *   ChoiceTile  a big picture tile: a line drawing (or an emoji) and a few words. Tapping answers.
 *   AnswerCard  the tiles for Nudge's latest question, and "Tell Nudge" for the
 *               child's own words. The question itself stays in the chat above.
 *
 * Tiles come from Nudge (lib/choices.ts). Two kinds:
 *   answer   "The sponge": tapping sends it straight away.
 *   starter  "I wonder why…": tapping opens the text box with those words in front,
 *            so the child finishes the sentence themselves.
 * "I'm not sure" is always the last tile. "Tell Nudge" always opens an empty text box.
 * When the step is done (`done`), the tiles go away: the screen's big button is the
 * one way forward, and "Tell Nudge something else" stays as a quiet extra.
 */
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Choice } from '@/lib/choices';
import { tap } from '@/lib/haptics';

import { Button } from './Button';
import { ChoiceArt, choiceArtFor } from './ChoiceArt';
import { IconPencil } from './icons';
import { Text } from './Text';
import { TextField } from './TextField';
import { focusRing, hairline, hitSlopFor, palette, radius, shadow, space } from './tokens';

const TILE_H = 84;
const NOT_SURE: Choice = { emoji: '🤷', label: "I'm not sure" };

// ── ChoiceTile ────────────────────────────────────────────────────────────────

export function ChoiceTile({ choice, onPress }: { choice: Choice; onPress: () => void }) {
  const [focused, setFocused] = useState(false);
  const art = choiceArtFor(choice.emoji);
  return (
    <Pressable
      onPress={() => { tap(); onPress(); }}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      hitSlop={hitSlopFor(TILE_H)}
      accessibilityRole="button"
      accessibilityLabel={choice.label.replace('…', '')}
      accessibilityHint={choice.starter ? 'Opens the text box so you can finish the sentence' : undefined}
      style={({ pressed }) => [
        styles.tile,
        { boxShadow: pressed ? undefined : shadow.press(palette.skyPress, 4), transform: [{ translateY: pressed ? 4 : 0 }] },
        focused && focusRing,
      ]}
    >
      {art ? (
        <ChoiceArt xml={art} size={40} color={palette.navy} />
      ) : (
        <Text style={styles.emoji} importantForAccessibility="no" accessibilityElementsHidden>{choice.emoji}</Text>
      )}
      <Text variant="chip" align="center">{choice.label}</Text>
    </Pressable>
  );
}

// ── AnswerCard ────────────────────────────────────────────────────────────────

export type AnswerCardProps = {
  choices?: Choice[];
  /** The step is finished and the screen shows its big next-step button. */
  done?: boolean;
  /** Example for the empty text box. Starts with "Like:". */
  placeholder?: string;
  /** Called with the child's whole answer, e.g. "I wonder why it's red". */
  onAnswer: (text: string) => void;
  /** Lets the screen hide its big button while the keyboard is up. */
  onWritingChange?: (writing: boolean) => void;
};

export function AnswerCard({ choices = [], done, placeholder, onAnswer, onWritingChange }: AnswerCardProps) {
  // null = showing tiles; '' = writing freely; 'I wonder why' = finishing a starter.
  const [writing, setWritingState] = useState<string | null>(null);
  const [text, setText] = useState('');

  const setWriting = (value: string | null) => {
    setWritingState(value);
    onWritingChange?.(value !== null);
  };
  const send = (answer: string) => {
    setText('');
    setWriting(null);
    onAnswer(answer);
  };
  const sendTyped = () => {
    const words = text.trim();
    if (!words) return;
    send(writing ? `${writing} ${words}` : words);
  };
  const pick = (c: Choice) => (c.starter ? setWriting(c.starter) : send(c.label));

  if (writing !== null) {
    return (
      <View style={[styles.card, styles.writing]}>
        <TextField
          label={writing ? `Finish the sentence: ${writing}` : 'Tell Nudge'}
          hideLabel
          autoFocus
          starter={writing || undefined}
          value={text}
          onChangeText={setText}
          placeholder={writing ? '…' : placeholder}
        />
        <View style={styles.writeButtons}>
          <Button label="Back" variant="quiet" onPress={() => { setText(''); setWriting(null); }} />
          <Button label="Send" variant="secondary" onPress={sendTyped} disabled={!text.trim()} />
        </View>
      </View>
    );
  }

  if (done) {
    return (
      <Button
        label="Tell Nudge something else"
        variant="quiet"
        icon={({ color, size }) => <IconPencil color={color} size={size} />}
        onPress={() => setWriting('')}
      />
    );
  }

  return (
    <View style={styles.card}>
      <View style={styles.grid} accessibilityLabel="Answers you can tap">
        {[...choices, NOT_SURE].map(c => (
          <View key={c.label} style={styles.cell}>
            <ChoiceTile choice={c} onPress={() => pick(c)} />
          </View>
        ))}
      </View>
      <Button
        label="Tell Nudge"
        variant="secondary"
        fullWidth
        icon={({ color, size }) => <IconPencil color={color} size={size} />}
        accessibilityLabel="Tell Nudge in your own words"
        onPress={() => setWriting('')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: palette.paper,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: hairline,
    padding: space[4],
    gap: space[3],
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -5, rowGap: 10 },
  cell: { width: '50%', paddingHorizontal: 5 },
  tile: {
    minHeight: TILE_H,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderColor: palette.edge,
    backgroundColor: palette.white,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: space[2],
    paddingVertical: space[2],
  },
  emoji: { fontSize: 28, lineHeight: 36 },
  writing: { gap: space[3] },
  writeButtons: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
