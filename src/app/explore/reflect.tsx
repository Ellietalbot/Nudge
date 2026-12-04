import { currentQuestion } from "@/components/activity-parts";
import { ChatThread } from "@/components/chat-thread";
import { Screen } from "@/components/screen";
import {
  AnswerCard,
  IconCheck,
  Button,
  ErrorState,
  SafetyCard,
  StepProgress,
} from "@/design-system";
import { ERROR_COPY } from "@/lib/error-copy";
import { useGotItFromParams } from "@/lib/got-it";
import { useExploration } from "@/lib/exploration-context";
import {
  askNudge,
  NudgeError,
  NudgeErrorKind,
  parseNudgeReply,
  REFLECT_FALLBACK_REPLY,
  withSafetySoFar,
} from "@/lib/nudge-api";
import { discoveryWords, enforceLimit } from "@/lib/discovery";
import { REFLECT_PROMPT } from "@/lib/prompts";
import { REFLECT_SCHEMA } from "@/lib/schemas";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";


export default function Reflect() {
  const {
    messages,
    addMessages,
    stepStarts,
    startStep,
    safety,
    raiseSafety,
  } = useExploration();
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [ready, setReady] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const started = useRef(false);
  const [writing, setWriting] = useState(false);
  const [errorKind, setErrorKind] = useState<NudgeErrorKind>("server");
  const insets = useSafeAreaInsets();
  const gotIt = useGotItFromParams();

  useEffect(() => {
    startStep("reflect");
  }, []);

  useEffect(() => {
    const last = messages[messages.length - 1];

    // A "stop" earlier in this exploration ends it: no more calls to Nudge.
    if (safety === "stop") {
      setStatus("ready");
      return;
    }
    if (!last || last.role !== "user") {
      setStatus("ready");
      return;
    }
    if (started.current) return;
    started.current = true;

    async function getNudgeReply() {
      try {
        const raw = await askNudge(
          messages,
          withSafetySoFar(REFLECT_PROMPT, safety),
          REFLECT_SCHEMA,
        );
        const result = parseNudgeReply(raw, REFLECT_FALLBACK_REPLY);

        console.log("Nudge says (Reflect):", result);
        // The first explanation card is THE discovery: a follow-up never
        // replaces it. Its limit is enforced from the investigation's plan.
        const plan = messages.find((m) => m.investigation)?.investigation;
        const card =
          result.discovery && !messages.some((m) => m.discovery)
            ? enforceLimit(result.discovery, plan)
            : null;
        addMessages(
          card
            ? {
                // Claude and the journal keep every word; the chat shows the
                // short reply in a bubble and the card under it.
                role: "assistant",
                content: `${result.reply} ${discoveryWords(card)}`,
                discovery: { intro: result.reply, card },
              }
            : {
                role: "assistant",
                content: result.reply,
                choices: result.choices,
              },
        );
        raiseSafety(result.safety);
        setReady((prev) => prev || result.readyForNext);
        setStatus("ready");
      } catch (error) {
        console.error(error);
        started.current = false;
        setErrorKind(error instanceof NudgeError ? error.kind : "server");
        setStatus("error");
      }
    }
    getNudgeReply();
  }, [attempt]);

  function send(said: string) {
    const trimmed = said.trim();
    if (!trimmed || status === "loading") return;

    addMessages({ role: "user", content: trimmed });
    started.current = false; // allow the effect to call Nudge again
    setStatus("loading");
    setAttempt((a) => a + 1); // re-runs the effect
  }


  // Safety net: the prompt explains by Nudge's 3rd reply, but if it ever
  // doesn't, still offer the journal after 4 child messages.
  const reflectTurns = messages
    .slice(stepStarts.reflect ?? messages.length)
    .filter((m) => m.role === "user").length;

  const showSave =
    (ready || reflectTurns >= 4) && safety !== "stop" && status !== "loading";
  const { choices } = currentQuestion(messages);
  // The newest explanation card has its own "Now I get it!", so the big
  // button is only for when the card has scrolled up (follow-ups) or never came.
  const cardIsLast = !!messages[messages.length - 1]?.discovery;
  // Tiles only when Nudge has just asked something and the child can answer.
  // After an explanation card, "Tell Nudge something else" stays available.
  const showAnswers =
    status === "ready" &&
    safety !== "stop" &&
    messages[messages.length - 1]?.role === "assistant";

  return (
    <Screen scroll={false} overlay={gotIt}>
      <KeyboardAvoidingView
        style={{ flex: 1, gap: 8 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={100}
      >
      <StepProgress current={4} onBack={() => router.back()} />
      <ChatThread
        messages={messages}
        stepStarts={stepStarts}
        loading={status === "loading"}
        onDiscoveryDone={() => router.push("/explore/discovery")}
      />
      {safety !== "none" && safety !== "stop" && (
        <SafetyCard
          level={safety}
          compact={safety === "caution" || safety === "askAdult"}
        />
      )}
      {safety === "stop" && <SafetyCard level="stop" />}
      {status === "error" && (
        <ErrorState
          title={ERROR_COPY[errorKind].title}
          body={ERROR_COPY[errorKind].body}
          onRetry={() => {
            setStatus("loading");
            setAttempt((a) => a + 1);
          }}
        />
      )}
      {/* The one big way forward: on to the "You made a discovery!" screen,
          which saves to the journal. Hidden while typing. */}
      {showSave && !writing && !cardIsLast && (
        <Button
          label="I found out!"
          size="lg"
          fullWidth
          icon={({ color, size }) => <IconCheck color={color} size={size} />}
          onPress={() => router.push("/explore/discovery")}
        />
      )}
      {/* Tap-to-answer, docked under the chat like the Make a guess builder. */}
      {showAnswers && (
        <AnswerCard
          key={messages.length}
          choices={choices}
          done={showSave}
          placeholder="Like: The sunny one melted first"
          onAnswer={send}
          onWritingChange={setWriting}
        />
      )}
      {/* Room for the home indicator (there is no tab bar). */}
      <View style={{ height: writing ? 0 : insets.bottom }} />
      </KeyboardAvoidingView>
    </Screen>
  );
}
