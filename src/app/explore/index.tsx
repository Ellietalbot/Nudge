import Onboarding from "@/components/onboarding";
import { Screen } from "@/components/screen";
import { AIDisclosure, BackLink } from "@/design-system";
import { goHome } from "@/lib/go-home";
import { getCameraEnabled } from "@/lib/camera-setting";
import { router } from "expo-router";
import Storage from "expo-sqlite/kv-store";
import { useState } from "react";

export default function Index() {
  const [seen, setSeen] = useState(
    () => Storage.getItemSync("onboardingSeen") === "true",
  );
  function finishOnboarding() {
    Storage.setItemSync("onboardingSeen", "true");
    setSeen(true);
  }
  if (!seen) {
    return <Onboarding onDone={finishOnboarding} />;
  }
  return (
    <Screen>
      <BackLink label="Home" onPress={goHome} />
      <AIDisclosure
        onDone={() =>
          router.push(
            getCameraEnabled() ? "/explore/camera" : "/explore/observe",
          )
        }
      />
    </Screen>
  );
}
