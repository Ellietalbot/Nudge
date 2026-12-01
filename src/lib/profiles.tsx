import ProfilePicker from "@/components/profile-picker";
import SetupScreen from "@/components/setup-screen";
import { UsageTracker } from "@/components/usage-tracker";
import { addProfile, listProfiles, type Profile } from "@/db/profiles";
import { useSQLiteContext } from "expo-sqlite";
import Storage from "expo-sqlite/kv-store";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { StyleSheet, View } from "react-native";

// Which child is exploring. The choice stays on this device; names are never
// sent to Claude. With one child there's no picker at all.
const ACTIVE_KEY = "activeProfileId";

type Profiles = {
  /** Every child on this device, oldest first. */
  profiles: Profile[];
  /** The child using the app now. Null only before the first setup. */
  active: Profile | null;
  /** Switch to another child and close the picker. */
  choose: (id: number) => void;
  /** Add a child (from Grown-ups). Doesn't switch to them. */
  add: (name: string) => Promise<Profile>;
  /** Show "Who's exploring?" (from Home). */
  openPicker: () => void;
};

const ProfileContext = createContext<Profiles>({
  profiles: [],
  active: null,
  choose: () => {},
  add: async () => {
    throw new Error("ProfileProvider is missing");
  },
  openPicker: () => {},
});

export function useProfiles() {
  return useContext(ProfileContext);
}

/** The exploring child's first name, or null before setup. */
export function useChildName() {
  return useContext(ProfileContext).active?.name ?? null;
}

function savedActiveId(): number | null {
  const id = Number(Storage.getItemSync(ACTIVE_KEY));
  return Number.isInteger(id) && id > 0 ? id : null;
}

/**
 * Loads the children and keeps track of who's exploring. Must sit inside
 * SQLiteProvider. Shows the setup screen when there's no child yet, and
 * "Who's exploring?" at launch when there's more than one.
 */
export function ProfileProvider({ children }: { children: React.ReactNode }) {
  const db = useSQLiteContext();
  const [profiles, setProfiles] = useState<Profile[] | null>(null);
  const [activeId, setActiveId] = useState<number | null>(savedActiveId);
  // "launch": must pick before using the app. "switch": opened from Home, can go back.
  const [picking, setPicking] = useState<"launch" | "switch" | null>(null);

  useEffect(() => {
    listProfiles(db)
      .then((rows) => {
        setProfiles(rows);
        if (rows.length > 1) setPicking("launch");
      })
      .catch((error) => {
        console.warn("Couldn't load the children:", error);
        setProfiles([]);
      });
  }, [db]);

  const choose = useCallback((id: number) => {
    Storage.setItemSync(ACTIVE_KEY, String(id));
    setActiveId(id);
    setPicking(null);
  }, []);

  const add = useCallback(
    async (name: string) => {
      const id = await addProfile(db, name);
      const profile = { id, name: name.trim() };
      setProfiles((rows) => [...(rows ?? []), profile]);
      return profile;
    },
    [db],
  );

  const openPicker = useCallback(() => setPicking("switch"), []);

  if (profiles === null) return null; // a moment while the database answers

  // A saved choice that no longer exists falls back to the first child.
  const active = profiles.find((p) => p.id === activeId) ?? profiles[0] ?? null;

  return (
    <ProfileContext.Provider
      value={{ profiles, active, choose, add, openPicker }}
    >
      <View style={styles.fill}>
        {/* App time counts for the child exploring, not while the picker is up. */}
        <UsageTracker profileId={active && !picking ? active.id : null} />
        {children}
        {!active && (
          <View style={StyleSheet.absoluteFill}>
            <SetupScreen
              onDone={(name) => add(name).then((p) => choose(p.id))}
            />
          </View>
        )}
        {active && picking && (
          <View style={StyleSheet.absoluteFill}>
            <ProfilePicker
              profiles={profiles}
              currentId={active.id}
              onChoose={choose}
              onBack={picking === "switch" ? () => setPicking(null) : undefined}
            />
          </View>
        )}
      </View>
    </ProfileContext.Provider>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
