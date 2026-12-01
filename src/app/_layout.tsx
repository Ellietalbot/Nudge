import { AnimatedSplashOverlay } from "@/components/animated-icon";
import { initDb } from "@/db/init";
import { palette, useNudgeFonts } from "@/design-system";
import { ProfileProvider } from "@/lib/profiles";
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { SQLiteProvider } from "expo-sqlite";
import { useColorScheme } from "react-native";

SplashScreen.preventAutoHideAsync();
export default function TabLayout() {
  const colorScheme = useColorScheme();
  // Figtree must load before anything renders, or Text falls back to the
  // system font. The splash stays up until then; AnimatedSplashOverlay
  // hides it once it mounts. On a font error, carry on with the fallback.
  const [fontsLoaded, fontError] = useNudgeFonts();
  if (!fontsLoaded && !fontError) return null;

  return (
    <ThemeProvider value={colorScheme === "dark" ? DarkTheme : DefaultTheme}>
      <SQLiteProvider databaseName="nudge.db" onInit={initDb}>
        <AnimatedSplashOverlay />
        {/* Who's exploring. It keeps its own state, so its updates reach
            screens even through SQLiteProvider's memo. It also shows the
            setup screen, the "Who's exploring?" picker and times app use. */}
        <ProfileProvider>
          {/* No tab bar: Home (src/app/index.tsx) links to everything else. */}
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: palette.cream },
            }}
          />
        </ProfileProvider>
      </SQLiteProvider>
    </ThemeProvider>
  );
}
