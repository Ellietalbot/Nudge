import { profileColour } from "@/components/profile-picker";
import { Screen } from "@/components/screen";
import { BackLink, Button, Text, TextField, hairline, palette, radius, space } from "@/design-system";
import { getCameraEnabled, setCameraEnabled } from "@/lib/camera-setting";
import { goHome } from "@/lib/go-home";
import { useLock } from "@/lib/lock";
import { useProfiles } from "@/lib/profiles";
import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, Switch, View } from "react-native";

// Grown-ups settings: the children on this device, the camera switch and the lock.
export default function Settings() {
  const { profiles, active } = useProfiles();
  // The camera switch is for the whole device, so it names everyone.
  const who = profiles.length > 1 ? "Your explorers" : active?.name ?? "Your explorer";
  const lock = useLock();
  const [cameraOn, setCameraOn] = useState(getCameraEnabled);

  function toggleCamera(on: boolean) {
    setCameraEnabled(on); // save it on the device
    setCameraOn(on); // update the screen
  }

  return (
    <Screen>
      <BackLink onPress={() => router.back()} />
      <Text variant="heading">Settings</Text>

      <Explorers />

      <View style={styles.row}>
        <View style={{ flex: 1, gap: space[1] }}>
          <Text variant="label">Camera</Text>
          <Text variant="body" color={palette.navyMuted}>
            {cameraOn ? `${who} can take photos.` : `${who} can only type questions.`}
          </Text>
        </View>
        <Switch
          value={cameraOn}
          onValueChange={toggleCamera}
          accessibilityLabel="Camera"
          trackColor={{ true: palette.navy, false: palette.sand }}
        />
      </View>

      <View style={styles.row}>
        <View style={{ flex: 1, gap: space[1] }}>
          <Text variant="label">Lock</Text>
          <Text variant="body" color={palette.navyMuted}>
            Grown-ups locks by itself when you leave. Lock it now to hand the phone back.
          </Text>
        </View>
      </View>
      <Button
        label="Lock and go to Home"
        variant="secondary"
        fullWidth
        onPress={() => {
          lock();
          goHome();
        }}
      />
    </Screen>
  );
}

/** The children on this device, and adding one. Each child gets their own journal. */
function Explorers() {
  const { profiles, add } = useProfiles();
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | undefined>();
  const [added, setAdded] = useState<string | null>(null);

  async function handleAdd() {
    const trimmed = name.trim();
    if (!trimmed || saving) return;
    setSaving(true);
    setProblem(undefined);
    try {
      await add(trimmed);
      setName("");
      setAdded(trimmed);
    } catch (error) {
      console.warn("Couldn't add the child:", error);
      setProblem("That didn't save. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={[styles.row, styles.column]}>
      <Text variant="label">Explorers</Text>
      <Text variant="body" color={palette.navyMuted}>
        Each child has their own journal. With more than one, Nudge asks who’s exploring when it opens.
      </Text>
      <View style={styles.names}>
        {profiles.map((p, i) => (
          <View key={p.id} style={styles.nameRow}>
            <View style={[styles.dot, { backgroundColor: profileColour(i) }]}>
              <Text variant="label">{p.name.charAt(0).toUpperCase()}</Text>
            </View>
            <Text variant="body">{p.name}</Text>
          </View>
        ))}
      </View>
      <TextField
        label="Add an explorer"
        placeholder="Like: Sam"
        value={name}
        onChangeText={(text) => {
          setName(text);
          setAdded(null);
        }}
        problem={problem}
      />
      <Button
        label="Add explorer"
        variant="secondary"
        fullWidth
        disabled={!name.trim() || saving}
        onPress={handleAdd}
      />
      {added && (
        <Text variant="body" accessibilityLiveRegion="polite">
          {added} was added. They can tap their name on “Who’s exploring?”.
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[3],
    backgroundColor: palette.paper,
    borderWidth: 1,
    borderColor: hairline,
    borderRadius: radius.lg,
    padding: space[4],
    marginTop: space[3],
  },
  column: { flexDirection: "column", alignItems: "stretch" },
  names: { gap: space[2] },
  nameRow: { flexDirection: "row", alignItems: "center", gap: space[3] },
  dot: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
});
