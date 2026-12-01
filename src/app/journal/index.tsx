import { Screen } from "@/components/screen";
import {
  BackLink,
  EmptyState,
  Illustration,
  JournalCover,
  JournalEntryRow,
  space,
} from "@/design-system";
import { useProfiles } from "@/lib/profiles";
import { goHome } from "@/lib/go-home";
import { useGotItFromParams } from "@/lib/got-it";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { useSQLiteContext } from "expo-sqlite";
import { listEntries, type EntryRow } from "@/db/journal";
import { Image, View } from "react-native";
import { formatEntryDate } from "@/lib/journal-entry";
import { savedPhotoUri } from "@/lib/saved-photo";

export default function Journal() {
  const { active } = useProfiles();
  const name = active?.name ?? null;
  const activeId = active?.id ?? null;
  const [entries, setEntries] = useState<EntryRow[]>([]);
  const db = useSQLiteContext();
  const gotIt = useGotItFromParams();

  useFocusEffect(
    useCallback(() => {
      if (activeId === null) return;
      // Only this child's entries: each child has their own journal.
      listEntries(db, activeId)
        .then(setEntries)
        .catch((error) =>
          console.warn("Couldn't load journal entries:", error),
        );
    }, [db, activeId]),
  );

  return (
    <Screen overlay={gotIt}>
      <BackLink label="Home" onPress={goHome} />
      <JournalCover name={name ?? "Explorer"} found={entries.length} />
      {entries.length === 0 ? (
        <EmptyState
          illustration={<Illustration name="snail" size={150} />}
          title="No discoveries yet!"
          body="Go outside and find something interesting. Your first discovery is waiting for you!"
          action={{
            label: "Start exploring",
            onPress: () => router.push("/explore"),
          }}
        />
      ) : (
        <View style={{ gap: space[3] }}>
          {entries.map((entry) => (
            <JournalEntryRow
              key={entry.id}
              question={entry.child_question_text ?? "My discovery"}
              line={entry.finding_text ?? ""}
              date={formatEntryDate(entry.created_at)}
              stepId="reflect"
              onPress={() => router.push(`/journal/${entry.id}`)}
              photo={
                entry.photo_path ? (
                  <Image
                    source={{ uri: savedPhotoUri(entry.photo_path) }}
                    style={{ width: "100%", height: "100%" }}
                  />
                ) : undefined
              }
            />
          ))}
        </View>
      )}
    </Screen>
  );
}
