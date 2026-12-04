import { ChatThread } from "@/components/chat-thread";
import { Screen } from "@/components/screen";
import {
  BackLink,
  ErrorState,
  HypothesisBuilder,
  SafetyCard,
  StepProgress,
} from "@/design-system";
import { ERROR_COPY } from "@/lib/error-copy";
import { gotItParams } from "@/lib/got-it";
import { useExploration } from "@/lib/exploration-context";
import {
  frameToParts,
  HYPOTHESIZE_START,
  parseHypothesisReply,
  type HypothesisResult,
} from "@/lib/hypothesize";
import {
  askNudge,
  NudgeError,
  NudgeErrorKind,
  withSafetySoFar,
} from "@/lib/nudge-api";
import { HYPOTHESIZE_PROMPT } from "@/lib/prompts";
import { HYPOTHESIZE_SCHEMA } from "@/lib/schemas";
import { router } from "expo-router";
import { firm } from "@/lib/haptics";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function Hypothesize() {
  const {
    messages,
    addMessages,
    trimTo,
    stepStarts,
    startStep,
    safety,
    raiseSafety,
  } = useExploration();
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [errorKind, setErrorKind] = useState<NudgeErrorKind>("server");
  const [result, setResult] = useState<HypothesisResult | null>(null);
  const [attempt, setAttempt] = useState(0);
  const insets = useSafeAreaInsets();

  // Messages before this step. Anything after it is an earlier guess,
  // if the child came back to change it.
  const start = stepStarts.hypothesize ?? messages.length;

  useEffect(() => {
    startStep("hypothesize");
  }, []);

  useEffect(() => {
    let cancelled = false;
    // A "stop" earlier in this exploration ends it: no new step is generated.
    if (safety === "stop") {
      setStatus("ready");
      return;
    }

    async function getChips() {
      try {
        const raw = await askNudge(
          [...messages.slice(0, start), HYPOTHESIZE_START],
          withSafetySoFar(HYPOTHESIZE_PROMPT, safety),
          HYPOTHESIZE_SCHEMA,
        );
        const parsed = parseHypothesisReply(raw);
        console.log("Nudge says (Hypothesize):", parsed);
        if (!cancelled) {
          setResult(parsed);
          raiseSafety(parsed.safety);
          setStatus("ready");
        }
      } catch (error) {
        if (!cancelled) {
          console.error(error);
          setErrorKind(error instanceof NudgeError ? error.kind : "server");
          setStatus("error");
        }
      }
    }

    getChips();

    return () => {
      cancelled = true;
    };
  }, [attempt]);

  function handleDone(sentence: string) {
    trimTo(start); // replace an earlier guess instead of adding a second one
    addMessages({ role: "user", content: sentence });
    firm(); // on to step 4
    router.push({
      pathname: "/explore/investigate",
      params: gotItParams("Your guess is saved!"),
    });
  }

  let dock = null;

  if (status === "error") {
    dock = (
      <ErrorState
        title={ERROR_COPY[errorKind].title}
        body={ERROR_COPY[errorKind].body}
        onRetry={() => {
          setStatus("loading");
          setAttempt((a) => a + 1);
        }}
      />
    );
  } else if (safety === "stop") {
    // Distress or inappropriate content: no builder, so the loop can't continue.
    dock = <SafetyCard level="stop" />;
  } else if (status === "ready" && result) {
    dock = (
      <View style={{ gap: 8 }}>
        {safety !== "none" && (
          <SafetyCard
            level={safety}
            compact={safety === "caution" || safety === "askAdult"}
          />
        )}
        <HypothesisBuilder
          key={result.frame}
          compact
          parts={frameToParts(result.frame)}
          banks={result.banks}
          onDone={handleDone}
        />
      </View>
    );
  }

  return (
    <Screen scroll={false}>
      <View style={{ flex: 1, gap: 8 }}>
        <View>
          <StepProgress current={2} onBack={() => router.back()} />
        </View>
        <ChatThread
          messages={messages}
          stepStarts={stepStarts}
          loading={status === "loading"}
        />
        {dock}
        <View style={{ height: insets.bottom }} />
      </View>
    </Screen>
  );
}
