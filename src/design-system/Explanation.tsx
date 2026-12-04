/**
 * How it works, as a page from an illustrated science book (Reflect's explanation).
 *   ExplainVisual    the picture: five reusable layouts, drawn with big emoji
 *                      sequence     steps in order, with arrows
 *                      beforeAfter  how it was → how it is now
 *                      compare      2–3 things side by side
 *                      causeEffect  this happens → so this happens
 *                      labels       the parts of one thing and what each does
 *   ExplanationCard  "Here's how it works!": the big idea, the picture, "Did you know?",
 *                    what your own test showed, then "Tell me more!" and "Now I get it!".
 * The simple answer comes first; extra detail waits behind "Tell me more!".
 */
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Discovery, VisualItem, VisualKind } from '@/lib/discovery';
import { discoveryWords } from '@/lib/discovery';

import { Button } from './Button';
import { IconCheck, IconFlask, IconPlus } from './icons';
import { ReadAloudButton } from './ReadAloudButton';
import { Text } from './Text';
import { fontFamily, hairline, palette, radius, space, step as getStep } from './tokens';

const learn = getStep('reflect');
const tried = getStep('investigate');

// ── ExplainVisual ─────────────────────────────────────────────────────────────

function Panel({ item, tint, tag }: { item: VisualItem; tint: string; tag?: string }) {
  return (
    <View
      style={[styles.panel, { backgroundColor: tint }]}
      accessible
      accessibilityLabel={[tag, item.label, item.caption].filter(Boolean).join(': ')}
    >
      {tag ? <Text variant="label" color={palette.navyMuted} align="center">{tag}</Text> : null}
      <Text style={styles.bigEmoji} importantForAccessibility="no" accessibilityElementsHidden>{item.emoji}</Text>
      <Text variant="chip" align="center">{item.label}</Text>
      {item.caption ? <Text variant="body" align="center">{item.caption}</Text> : null}
    </View>
  );
}

function Arrow({ down }: { down?: boolean }) {
  return (
    <Text style={styles.arrow} color={learn.text} align="center" importantForAccessibility="no" accessibilityElementsHidden>
      {down ? '↓' : '→'}
    </Text>
  );
}

export function ExplainVisual({ kind, items }: { kind: VisualKind; items: VisualItem[] }) {
  if (kind === 'labels') {
    // One thing, its parts listed down the side like a labelled diagram.
    return (
      <View style={styles.labels}>
        {items.map((it, i) => (
          <View key={i} style={styles.labelRow} accessible accessibilityLabel={`${it.label}: ${it.caption}`}>
            <View style={styles.labelDot}><Text style={styles.midEmoji}>{it.emoji}</Text></View>
            <View style={styles.flex}>
              <Text variant="chip">{it.label}</Text>
              {it.caption ? <Text variant="body" color={palette.navyMuted}>{it.caption}</Text> : null}
            </View>
          </View>
        ))}
      </View>
    );
  }
  if (kind === 'compare') {
    return (
      <View style={styles.row}>
        {items.map((it, i) => <Panel key={i} item={it} tint={i % 2 ? learn.pale : tried.pale} />)}
      </View>
    );
  }
  if (kind === 'beforeAfter' || kind === 'causeEffect') {
    const [a, b] = items;
    const tags = kind === 'beforeAfter' ? ['Before', 'After'] : ['This happens', 'So…'];
    return (
      <View style={styles.row}>
        <Panel item={a} tint={palette.cream} tag={tags[0]} />
        <Arrow />
        <Panel item={b} tint={learn.pale} tag={tags[1]} />
      </View>
    );
  }
  // sequence: two steps side by side; three or four go down the card in order.
  if (items.length === 2) {
    return (
      <View style={styles.row}>
        <Panel item={items[0]} tint={learn.pale} />
        <Arrow />
        <Panel item={items[1]} tint={learn.pale} />
      </View>
    );
  }
  return (
    <View style={styles.column}>
      {items.map((it, i) => (
        <React.Fragment key={i}>
          {i > 0 && <Arrow down />}
          <View style={styles.stepRow} accessible accessibilityLabel={`Step ${i + 1}. ${it.label}: ${it.caption}`}>
            <View style={styles.labelDot}><Text style={styles.midEmoji}>{it.emoji}</Text></View>
            <View style={styles.flex}>
              <Text variant="chip">{it.label}</Text>
              {it.caption ? <Text variant="body">{it.caption}</Text> : null}
            </View>
          </View>
        </React.Fragment>
      ))}
    </View>
  );
}

// ── ExplanationCard ───────────────────────────────────────────────────────────

export type ExplanationCardProps = {
  card: Discovery;
  /** "Now I get it!". Leave out to hide the button (e.g. an older card). */
  onDone?: () => void;
};

export function ExplanationCard({ card, onDone }: ExplanationCardProps) {
  const [more, setMore] = useState(false);
  return (
    <View style={styles.card}>
      <Text variant="label" color={learn.text}>Here's how it works!</Text>
      <Text variant="heading" accessibilityRole="header">{card.bigIdea}</Text>
      {card.visual.lead ? <Text variant="reading">{card.visual.lead}</Text> : null}

      <ExplainVisual kind={card.visual.kind} items={card.visual.items} />

      <View style={styles.didYouKnow} accessible accessibilityLabel={`Did you know? ${card.takeaway}`}>
        <Text variant="label" color={palette.navy}>Did you know?</Text>
        <Text variant="reading">{card.takeaway}</Text>
      </View>

      {card.showed ? (
        <View style={styles.yourTest} accessible accessibilityLabel={`Your test: ${card.showed}`}>
          <View style={[styles.testIcon, { backgroundColor: tried.bg }]}>
            <IconFlask size={18} color={tried.fg} />
          </View>
          <Text variant="body" style={styles.flex}>
            <Text variant="body" style={styles.bold}>Your test: </Text>{card.showed}
          </Text>
        </View>
      ) : null}

      {!card.showed && card.predicted ? (
        <View style={styles.yourTest} accessible accessibilityLabel={`You predicted: ${card.predicted}`}>
          <View style={[styles.testIcon, { backgroundColor: tried.bg }]}>
            <IconFlask size={18} color={tried.fg} />
          </View>
          <Text variant="body" style={styles.flex}>
            <Text variant="body" style={styles.bold}>You predicted: </Text>{card.predicted}
          </Text>
        </View>
      ) : null}

      {card.limit ? (
        <View style={styles.yourTest} accessible accessibilityLabel={`Something to remember: ${card.limit}`}>
          <View style={[styles.testIcon, { backgroundColor: palette.sunny }]}>
            <Text style={styles.smallEmoji} importantForAccessibility="no">💡</Text>
          </View>
          <Text variant="body" style={styles.flex}>
            <Text variant="body" style={styles.bold}>Something to remember: </Text>{card.limit}
          </Text>
        </View>
      ) : null}

      {card.more ? (
        more ? (
          <View style={styles.more}>
            <Text variant="reading">{card.more}</Text>
          </View>
        ) : (
          <Button
            label="Tell me more!"
            variant="secondary"
            icon={({ color, size }) => <IconPlus color={color} size={size} />}
            onPress={() => setMore(true)}
          />
        )
      ) : null}

      <View style={styles.readAloud}>
        <ReadAloudButton text={discoveryWords({ ...card, more: more ? card.more : '' })} />
      </View>

      {onDone ? (
        <Button
          label="Now I get it!"
          size="lg"
          fullWidth
          icon={({ color, size }) => <IconCheck color={color} size={size} />}
          onPress={onDone}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bold: { fontFamily: fontFamily[800] },
  card: {
    backgroundColor: palette.paper,
    borderRadius: radius.xl,
    borderWidth: 2,
    borderColor: learn.bg,
    padding: space[5],
    gap: space[3],
  },
  row: { flexDirection: 'row', alignItems: 'stretch', gap: space[2] },
  column: { gap: 2 },
  panel: {
    flex: 1,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: hairline,
    padding: space[3],
    alignItems: 'center',
    gap: 2,
  },
  bigEmoji: { fontSize: 44, lineHeight: 54 },
  midEmoji: { fontSize: 28, lineHeight: 34 },
  smallEmoji: { fontSize: 16, lineHeight: 20 },
  arrow: { fontSize: 26, lineHeight: 30, alignSelf: 'center', fontFamily: fontFamily[800] },
  stepRow: {
    flexDirection: 'row', alignItems: 'center', gap: space[3],
    backgroundColor: learn.pale, borderRadius: radius.lg, padding: space[3],
  },
  labels: { gap: space[2] },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  labelDot: {
    width: 52, height: 52, borderRadius: 26, backgroundColor: palette.white,
    borderWidth: 1.5, borderColor: hairline, alignItems: 'center', justifyContent: 'center',
  },
  didYouKnow: { backgroundColor: palette.sunnyPale, borderRadius: radius.md, padding: space[4], gap: space[1] },
  yourTest: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  testIcon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  more: { backgroundColor: palette.cream, borderRadius: radius.md, padding: space[4] },
  readAloud: { alignItems: 'flex-start' },
});
