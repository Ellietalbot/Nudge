import { saveUsageSession } from "@/db/usage";
import { endSession, startSession } from "@/lib/usage";
import { useSQLiteContext } from "expo-sqlite";
import { useEffect } from "react";
import { AppState } from "react-native";

// Records how long each child has Nudge open: starts a session when the app
// comes to the front and saves it, for that child, when the app leaves or
// another child takes over. Null `profileId` (no child yet, or the picker is
// up) records nothing. Draws nothing.
export function UsageTracker({ profileId }: { profileId: number | null }) {
  const db = useSQLiteContext();

  useEffect(() => {
    if (profileId === null) return;
    const id = profileId;

    function save() {
      const session = endSession();
      if (session) {
        saveUsageSession(db, id, session.start, session.end).catch((error) =>
          console.warn("Couldn't save app time:", error),
        );
      }
    }

    startSession(); // the app is open right now
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") startSession();
      else save();
    });
    // Cleanup runs when the child changes: their visit ends here.
    return () => {
      subscription.remove();
      save();
    };
  }, [db, profileId]);

  return null;
}
