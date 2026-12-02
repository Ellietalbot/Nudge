/**
 * Screen states: empty, error and loading.
 *
 *   EmptyState    nothing here yet. Friendly, dashed paper box, one clear next step.
 *   ThinkingState Nudge is working on a reply: the thinking robot and one short line.
 *   ErrorState    the app hiccuped. Same calm sand "problem" look as ProblemToast.
 *                 Never the child's fault, and their work is always safe.
 *                 Shows the robot holding a spanner: Nudge is fixing it, not the child.
 *                 Copy comes from ERROR_COPY in src/lib/error-copy.ts.
 *   Skeleton      a soft shimmering placeholder while things load (still if Reduce Motion is on).
 *   SkeletonCard  a placeholder shaped like a journal card.
 */
import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  StyleSheet,
  View,
  type DimensionValue,
} from "react-native";

import { Button } from "./Button";
import { Illustration, type IllustrationName } from "./Illustration";
import { Text } from "./Text";
import { palette, radius, space, status } from "./tokens";
import { useReduceMotion } from "./useReduceMotion";

const dashedEdge = "rgba(17, 24, 39, 0.18)";

// ── Empty state ───────────────────────────────────────────────────────────────

export type EmptyStateProps = {
  title: string;
  body: string;
  /** Illustration or icon tile shown above the title. */
  illustration?: React.ReactNode;
  /** One primary next step. */
  action?: { label: string; onPress: () => void };
};

export function EmptyState({
  title,
  body,
  illustration,
  action,
}: EmptyStateProps) {
  return (
    <View style={[styles.box, styles.empty]}>
      {illustration ? (
        <View style={styles.illustration}>{illustration}</View>
      ) : null}
      <Text variant="title" align="center" style={styles.title}>
        {title}
      </Text>
      <Text
        variant="reading"
        color={palette.navyMuted}
        align="center"
        style={styles.body}
      >
        {body}
      </Text>
      {action && (
        <Button
          label={action.label}
          onPress={action.onPress}
          variant="primary"
        />
      )}
    </View>
  );
}

// ── Error state ───────────────────────────────────────────────────────────────

export type ErrorStateProps = {
  /** e.g. "Your journal didn't load" */
  title: string;
  /** e.g. "Nudge couldn't reach the internet. Your discoveries are safe." */
  body: string;
  /** The retry button's label, e.g. "Take a new photo". Defaults to "Try again". */
  retryLabel?: string;
  onRetry?: () => void;
};

export function ErrorState({
  title,
  body,
  retryLabel = "Try again",
  onRetry,
}: ErrorStateProps) {
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[styles.box, styles.error]}
    >
      <View style={styles.illustration}>
        <Illustration name="robotHolding" size={112} />
      </View>
      <Text variant="title" align="center" style={styles.title}>
        {title}
      </Text>
      <Text
        variant="reading"
        color={palette.navy}
        align="center"
        style={styles.body}
      >
        {body}
      </Text>
      {onRetry && (
        <Button label={retryLabel} onPress={onRetry} variant="primary" />
      )}
    </View>
  );
}

// ── Thinking state ────────────────────────────────────────────────────────────

export type ThinkingStateProps = {
  /** e.g. "Nudge is taking a look…". Screen readers only ever hear this. */
  title?: string;
  /** Extra lines that take turns under the title while Nudge works. */
  lines?: string[];
  /** Which robot picture to show. Defaults to the thinking robot. */
  illustration?: IllustrationName;
};

/** How long each line stays before the next one (ms). */
const LINE_MS = 2500;

export function ThinkingState({
  title = "Nudge is thinking…",
  lines = [],
  illustration = "robotThinking",
}: ThinkingStateProps) {
  const reduceMotion = useReduceMotion();
  // 0 → 1 → 0 over and over; the bob and the tilt are both worked out from it.
  const wiggle = useRef(new Animated.Value(0)).current;
  const [lineIndex, setLineIndex] = useState(-1); // -1 = just the title

  // The bob: same pattern as Skeleton below.
  useEffect(() => {
    if (reduceMotion) {
      wiggle.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(wiggle, {
          toValue: 1,
          duration: 700,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(wiggle, {
          toValue: 0,
          duration: 700,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [wiggle, reduceMotion]);

  // The lines: move to the next one every LINE_MS, and stop the timer when
  // this card goes away (otherwise it keeps ticking on a screen that's gone).
  useEffect(() => {
    if (lines.length === 0) return;
    const id = setInterval(() => {
      setLineIndex((i) => (i + 1) % lines.length);
    }, LINE_MS);
    return () => clearInterval(id);
  }, [lines.length]);

  const translateY = wiggle.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -8],
  });
  const rotate = wiggle.interpolate({
    inputRange: [0, 1],
    outputRange: ["-3deg", "3deg"],
  });
  const subline = lineIndex >= 0 ? lines[lineIndex] : null;

  return (
    <View
      accessible
      accessibilityLabel={title}
      accessibilityState={{ busy: true }}
      accessibilityLiveRegion="polite"
      style={[styles.box, styles.thinking]}
    >
      <Animated.View
        style={[
          styles.illustration,
          { transform: [{ translateY }, { rotate }] },
        ]}
      >
        <Illustration name={illustration} size={120} />
      </Animated.View>
      <Text variant="title" align="center">
        {title}
      </Text>
      {/* Always rendered (empty at first) so the card doesn't jump when a line appears. */}
      <Text
        variant="reading"
        color={palette.navyMuted}
        align="center"
        style={styles.subline}
        importantForAccessibility="no"
      >
        {subline ?? " "}
      </Text>
    </View>
  );
}

// ── Skeleton ──────────────────────────────────────────────────────────────────

export type SkeletonProps = {
  width?: DimensionValue;
  height?: number;
  radius?: number;
};

export function Skeleton({
  width = "100%",
  height = 16,
  radius: r = radius.md,
}: SkeletonProps) {
  const reduceMotion = useReduceMotion();
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (reduceMotion) {
      opacity.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.5,
          duration: 700,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 700,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity, reduceMotion]);

  return (
    <Animated.View
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={{
        width,
        height,
        borderRadius: r,
        backgroundColor: palette.sand,
        opacity,
      }}
    />
  );
}

export function SkeletonCard() {
  return (
    <View
      accessible
      accessibilityLabel="Loading"
      accessibilityState={{ busy: true }}
      style={styles.skeletonCard}
    >
      <View style={styles.skeletonRow}>
        <Skeleton width={40} height={40} radius={12} />
        <View style={styles.skeletonLines}>
          <Skeleton width="75%" height={16} />
          <Skeleton width="50%" height={12} />
        </View>
      </View>
      <Skeleton height={72} />
      <Skeleton width="66%" height={16} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    alignItems: "center",
    paddingVertical: space[12],
    paddingHorizontal: space[6],
    borderRadius: radius.xxl,
    borderWidth: 2,
  },
  empty: {
    backgroundColor: palette.paper,
    borderColor: dashedEdge,
  },
  error: {
    backgroundColor: status.problem.bg,
    borderColor: status.problem.edge,
  },
  thinking: {
    backgroundColor: palette.paper,
    borderColor: "rgba(17, 24, 39, 0.08)",
  },
  illustration: { marginBottom: space[5] },
  title: { marginBottom: space[2] },
  subline: { marginTop: space[2], minHeight: 24 },
  body: { maxWidth: 320, marginBottom: space[6] },
  skeletonCard: {
    gap: space[3],
    padding: space[5],
    borderRadius: radius.xl,
    backgroundColor: palette.paper,
    borderWidth: 1.5,
    borderColor: "rgba(17, 24, 39, 0.08)",
  },
  skeletonRow: { flexDirection: "row", alignItems: "center", gap: space[3] },
  skeletonLines: { flex: 1, gap: space[2] },
});
