import { Screen } from "@/components/screen";
import {
  BackLink,
  Button,
  ErrorState,
  PromptCard,
  SafetyCard,
  StepProgress,
  Text,
  ThinkingState,
} from "@/design-system";
import { AppErrorKind, ERROR_COPY } from "@/lib/error-copy";
import { useExploration } from "@/lib/exploration-context";
import {
  askNudge,
  Message,
  NudgeError,
  NudgeSafety,
  parseNudgeReply,
} from "@/lib/nudge-api";
import { withISee } from "@/lib/choices";
import { foundLine } from "@/lib/noticed";
import { preparePhoto } from "@/lib/photo";
import { OBSERVE_PROMPT } from "@/lib/prompts";
import { OBSERVE_SCHEMA } from "@/lib/schemas";
import { router, useLocalSearchParams } from "expo-router";
import { firm } from "@/lib/haptics";
import { useEffect, useState } from "react";
import { Image, View } from "react-native";
import { getCameraEnabled } from "@/lib/camera-setting";
// Photos Nudge can't explore: show the reply and a retake button instead of the text box.
const RETAKE_OBJECTS = ["unclear", "person", "private"];

export default function Observe() {
  const [text, setText] = useState("");
  const [reply, setReply] = useState("");
  const [safety, setSafety] = useState<NudgeSafety>("none");
  const [object, setObject] = useState("");
  const [attempt, setAttempt] = useState(0);
  const { photoUri } = useLocalSearchParams<{ photoUri?: string }>();
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "error">(
    photoUri ? "loading" : "idle",
  );
  const { addMessages, reset, setPhotoUri, raiseSafety } = useExploration();
  const [errorKind, setErrorKind] = useState<AppErrorKind>("server");

  useEffect(() => {
    if (!photoUri) return;
    let cancelled = false;

    async function lookAtPhoto(uri: string) {
      let base64Photo: string;
      try {
        base64Photo = await preparePhoto(uri);
      } catch (error) {
        console.error(error);
        if (!cancelled) {
          setErrorKind("photo");
          setStatus("error");
        }
        return;
      }
      try {
        const firstMessage: Message = {
          role: "user",
          content: [
            {
              type: "image",
              source: {
                type: "base64",
                media_type: "image/jpeg",
                data: base64Photo,
              },
            },
            { type: "text", text: "Look what I found!" },
          ],
        };
        const raw = await askNudge(
          [firstMessage],
          OBSERVE_PROMPT,
          OBSERVE_SCHEMA,
        );
        const result = parseNudgeReply(raw);

        console.log("Nudge says (Observe):", result);
        if (cancelled) return;
        const found = result.object ?? "unclear"; // no object = can't explore, ask for a retake
        if (result.safety !== "stop" && !RETAKE_OBJECTS.includes(found)) {
          // Nudge understood the photo, so the chat carries on in Ask, where the
          // child answers Nudge's "What do you notice?". `replace` so Back from
          // Ask goes to the camera (Observe), not this loading screen.
          reset();
          raiseSafety(result.safety); // after reset(), which sets it back to "none"
          addMessages(firstMessage, {
            role: "assistant",
            content: result.reply,
            choices: withISee(result.choices), // "I see…" + Claude's picks, for Ask's first screen
          });
          setPhotoUri(uri);
          firm(); // on to step 2
          router.replace("/explore/ask");
          return;
        }
        // Retake or stop: stay here and show Nudge's reply.
        setReply(result.reply);
        setSafety(result.safety);
        setObject(found);
        setStatus("ready");
      } catch (error) {
        if (!cancelled) {
          console.error(error);
          setErrorKind(error instanceof NudgeError ? error.kind : "server");
          setStatus("error");
        }
      }
    }

    lookAtPhoto(photoUri);

    return () => {
      cancelled = true;
    };
  }, [photoUri, attempt]);

  // Typed start (no photo): what the child found becomes the first message.
  function handleSave() {
    const trimmed = text.trim();
    if (!trimmed) return;
    reset();
    addMessages({ role: "user", content: foundLine(trimmed) });
    firm(); // on to step 2
    router.push("/explore/ask");
  }
  let card;

  if (status === "loading") {
    card = (
      <ThinkingState
        title="Nudge is taking a look…"
        illustration="robotScanning"
        lines={[
          "Looking really closely…",
          "Hmm, interesting!",
          "Almost ready…",
        ]}
      />
    );
  } else if (status === "error") {
    const isPhotoError = errorKind === "photo";
    card = (
      <ErrorState
        onRetry={() => {
          if (isPhotoError) {
            router.replace("/explore/camera");
            return;
          }
          setStatus("loading");
          setAttempt((a) => a + 1);
        }}
        title={ERROR_COPY[errorKind].title}
        body={ERROR_COPY[errorKind].body}
        retryLabel={ERROR_COPY[errorKind].retryLabel}
      />
    );
  } else if (safety === "stop") {
    // Distress or inappropriate content: no text box and no Save button,
    // so the child can't continue the exploration from here.
    card = (
      <View style={{ gap: 16 }}>
        <SafetyCard level="stop" />
        <Text variant="reading">{reply}</Text>
      </View>
    );
  } else if (RETAKE_OBJECTS.includes(object)) {
    card = (
      <View style={{ gap: 16 }}>
        <Text variant="reading">{reply}</Text>
        <Button
          label="Take a new photo"
          onPress={() => router.replace("/explore/camera")}
        />
      </View>
    );
  } else {
    card = (
      <PromptCard
        stepId="observe"
        question="What did you find?"
        starter="I found"
        example="a ladybug on my window."
        photo={!photoUri && getCameraEnabled()}
        onAddPhoto={() => router.push("/explore/camera")}
        value={text}
        onChangeText={setText}
        onSave={handleSave}
      />
    );
  }

  return (
    <Screen>
      <View>
        <StepProgress current={0} onBack={() => router.back()} />
      </View>
      {photoUri && safety !== "stop" && errorKind !== "photo" && (
        <Image
          source={{ uri: photoUri }}
          style={{ height: 240, borderRadius: 24 }}
        />
      )}
      {status === "ready" && safety !== "none" && safety !== "stop" && (
        <SafetyCard
          level={safety}
          compact={safety === "caution" || safety === "askAdult"}
        />
      )}
      {card}
    </Screen>
  );
}
