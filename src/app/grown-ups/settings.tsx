import { Screen } from "@/components/screen";
import { BackLink, Button, Text, hairline, palette, radius, space } from "@/design-system";
import { getCameraEnabled, setCameraEnabled } from "@/lib/camera-setting";
import { useChildName } from "@/lib/child-name";
import { goHome } from "@/lib/go-home";
import { useLock } from "@/lib/lock";
import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, Switch, View } from "react-native";

// Grown-ups settings: the camera switch and the lock (moved off the dashboard).
export default function Settings() {
  const name = useChildName() ?? "Your explorer";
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

      <View style={styles.row}>
        <View style={{ flex: 1, gap: space[1] }}>
          <Text variant="label">Camera</Text>
          <Text variant="body" color={palette.navyMuted}>
            {cameraOn ? `${name} can take photos.` : `${name} can only type questions.`}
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
});
