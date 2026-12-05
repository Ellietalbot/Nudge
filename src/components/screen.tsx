import { ScrollView, View, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { palette, space } from "@/design-system";

export function Screen({
  children,
  scroll = true,
  overlay,
  topColor,
  center = false,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  /** Floats above the content and doesn't scroll, e.g. a GotIt from useGotIt(). */
  overlay?: React.ReactNode;
  /** Colour behind the status bar, for screens that open with a full-width colour header. */
  topColor?: string;
  /** Centres the content vertically, e.g. a short form like the setup screen. */
  center?: boolean;
}) {
  return (
    <SafeAreaView style={[styles.screen, topColor && { backgroundColor: topColor }]} edges={["top"]}>
      {scroll ? (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.content, center && styles.center]}
          automaticallyAdjustKeyboardInsets
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.fixed, styles.scroll]}>{children}</View>
      )}
      {overlay}
    </SafeAreaView>
  );
}

/** Pulls a full-width header out to the screen edges (undoes the content padding). */
export const bleed = { marginHorizontal: -space[5], marginTop: -space[5], paddingHorizontal: space[5] } as const;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.cream },
  scroll: { backgroundColor: palette.cream },
  content: { padding: space[5], paddingBottom: space[20], gap: space[2] },
  fixed: { flex: 1, padding: space[5], gap: space[2] },
  center: { flexGrow: 1, justifyContent: "center" },
});
