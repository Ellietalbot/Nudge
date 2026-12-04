import { Screen } from "@/components/screen";
import {
  BackLink,
  ChildBubble,
  ErrorState,
  InvestigationCard,
  SafetyCard,
  StepProgress,
  ThinkingState,
} from "@/design-system";
import { ERROR_COPY } from "@/lib/error-copy";
import { gotItParams, useGotItFromParams } from "@/lib/got-it";
import { useExploration } from "@/lib/exploration-context";
import {
  type InvestigationResult,
} from "@/lib/investigate";
import {
  askNudge,
  NudgeError,
  NudgeErrorKind,
} from "@/lib/nudge-api";
import { INVESTIGATE_PROMPT } from "@/lib/prompts";
import { INVESTIGATE_SCHEMA } from "@/lib/schemas";
import { planInvestigation } from "@/lib/validate-investigation";
import { router } from "expo-router";
import { firm } from "@/lib/haptics";
import { useEffect, useState } from "react";
import { View } from "react-native";

export default function Investigate() {
  // 1. Keep what we need from the context.
  const {
    messages,
    addMessages,
    trimTo,
    stepStarts,
    startStep,
    safety,
    raiseSafety,
  } = useExploration();

  // 2. All the state, including status and attempt.
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [errorKind, setErrorKind] = useState<NudgeErrorKind>("server");
  const [result, setResult] = useState<InvestigationResult | null>(null);
  const [attempt, setAttempt] = useState(0);
  const gotIt = useGotItFromParams();

  const start = stepStarts.investigate ?? messages.length;
  const guess = messages[start - 1]; // the "I think…" message from Hypothesize

  useEffect(() => {
    startStep("investigate");
  }, []);

  // 3. The fetch lives inside an effect, with its `cancelled` flag.
  useEffect(() => {
    let cancelled = false;
    // A "stop" earlier in this exploration ends it: no new step is generated.
    if (safety === "stop") {
      setStatus("ready");
      return;
    }

    async function getExperiment() {
      try {
        // 4. No start message: the conversation already ends with the guess.
        // Ask, check it in code, revise once if needed, or fall back safely.
        const { result: parsed, problems, revised } = await planInvestigation(
          messages.slice(0, start),
          INVESTIGATE_PROMPT,
          INVESTIGATE_SCHEMA,
          safety,
          askNudge,
        );
        console.log("Nudge says (Investigate):", parsed, { revised, problems });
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

    getExperiment();

    return () => {
      cancelled = true;
    };
  }, [attempt]);

  function handleDone() {
    if (!result) return;
    const plan = result.steps
      .map((s, i) => `${i + 1}. ${s.instruction}`)
      .join("\n");
    trimTo(start); // replace an earlier experiment if the child came back
    addMessages(
      {
        role: "assistant",
        content: `Let's test it! ${result.question}\n${plan}`,
        investigation: result.plan, // what it can and can't show, for Reflect
      },
      { role: "user", content: "I did it!" },
    );
    firm(); // on to step 5
    router.push({
      pathname: "/explore/reflect",
      params: gotItParams("Experiment done!"),
    });
  }

  // 5 + 6. JSX without quotes, one branch per state.
  let card = null;

  if (status === "loading") {
    card = (
      <ThinkingState
        title="Nudge is planning an experiment…"
        illustration="robotWriting"
        lines={[
          "Picking things you can find at home…",
          "Making it safe…",
          "Writing the steps…",
        ]}
      />
    );
  } else if (status === "error") {
    card = (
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
    card = <SafetyCard level="stop" />;
  } else if (result) {
    card = (
      <View style={{ gap: 16 }}>
        {safety !== "none" && (
          <SafetyCard
            level={safety}
            compact={safety === "caution" || safety === "askAdult"}
          />
        )}
        <InvestigationCard
          question={result.question}
          minutes={result.minutes}
          safety={[
            { icon: "adult", label: "With a grown-up" },
            ...(safety === "doNotTouch"
              ? [{ icon: "touch" as const, label: "Don't touch it" }]
              : []),
          ]}
          materials={result.materials}
          steps={result.steps}
          onDone={handleDone}
        />
      </View>
    );
  }

  return (
    <Screen overlay={gotIt}>
      <View>
        <StepProgress current={3} onBack={() => router.back()} />
      </View>
      {typeof guess?.content === "string" && (
        <ChildBubble>{guess.content}</ChildBubble>
      )}
      {card}
    </Screen>
  );
}
