import { router } from "expo-router";

// Back to the Home screen from anywhere, closing whatever is open on top of it.
// With no tab bar, Home is the root of the one stack, so this always lands there.
export function goHome() {
  router.dismissTo("/");
}
