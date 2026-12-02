/**
 * Little buzzes for tactile moments. One place for all haptics, so a
 * "buzzes off" switch can be added here later without touching every screen.
 *
 * Fire-and-forget: we never wait for the buzz, and a phone that can't buzz
 * (or the web build) just does nothing instead of throwing.
 */
import * as Haptics from "expo-haptics";

/** A light tap: picking a word chip, putting one back. */
export function tap() {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

/** A firmer bump: the camera shutter, moving on to the next step. */
export function firm() {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
}

/** A happy double-buzz: finishing an exploration. */
export function success() {
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
    () => {},
  );
}

/**
 * The "nope" buzz: a wrong PIN on the grown-ups lock. Grown-ups only. Never use it
 * on a child's screen: a problem there is never the child's fault.
 */
export function error() {
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(
    () => {},
  );
}
