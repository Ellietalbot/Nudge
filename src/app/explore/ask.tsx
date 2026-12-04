import { currentQuestion } from "@/components/activity-parts";
import { ChatThread } from "@/components/chat-thread";
import { Screen } from "@/components/screen";
import {
  AnswerCard,
  IconLightbulb,
  Button,
  ErrorState,
  SafetyCard,
  StepProgress,
} from "@/design-system";
import { ERROR_COPY } from "@/lib/error-copy";
import { useExploration } from "@/lib/exploration-context";
import {
  askNudge,
  NudgeError,
  NudgeErrorKind,
  parseNudgeReply,
  withSafetySoFar,
} from "@/lib/nudge-api";
import { ASK_PROMPT } from "@/lib/prompts";
import { ASK_SCHEMA } from "@/lib/schemas";
import { router } from "expo-router";
import { firm } from "@/lib/haptics";
import { useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";


export default function Ask() {
  const {
    messages,
    addMessages,
    stepStarts,
    startStep,
    dropStepsFrom,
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

  // Typed start: the child's words were Observe, so Ask starts now. Photo
  // start: Nudge has just asked what they notice, and their answer still
  // belongs to Observe, so Ask starts after it (see send()).
  useEffect(() => {
    if (messages[messages.length - 1]?.role === "user") startStep("ask");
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
          withSafetySoFar(ASK_PROMPT, safety),
          ASK_SCHEMA,
        );
        const result = parseNudgeReply(raw);
        console.log("Nudge says (Ask):", result);
        addMessages({
          role: "assistant",
          content: result.reply,
          choices: result.choices,
        });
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

    // Back from Hypothesize (or later) and asking more: the old guess and
    // anything after it no longer fit, so those steps start over.
    dropStepsFrom("hypothesize");
    addMessages({ role: "user", content: trimmed });
    // First answer after a photo: that answer is the child's noticing (Observe);
    // Ask starts with Nudge's reply to it.
    if (stepStarts.ask === undefined) startStep("ask", messages.length + 1);
    started.current = false; // allow the effect to call Nudge again
    setStatus("loading");
    setAttempt((a) => a + 1); // re-runs the effect
  }
  const askTurns = messages
    .slice(stepStarts.ask ?? messages.length)
    .filter((m) => m.role === "user").length;

  const showNext =
    (ready || askTurns >= 3) && safety !== "stop" && status !== "loading";
  const { question, choices } = currentQuestion(messages);
  // Tiles only when Nudge has just asked something and the child can answer.
  const showAnswers =
    status === "ready" && safety !== "stop" && question !== undefined;

  return (
    <Screen scroll={false}>
      <KeyboardAvoidingView
        style={{ flex: 1, gap: 8 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={100}
      >
      <StepProgress current={1} onBack={() => router.back()} />
      <ChatThread
        messages={messages}
        stepStarts={stepStarts}
        loading={status === "loading"}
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
      {/* The one big way forward. Hidden while typing so the keyboard has room. */}
      {showNext && !writing && (
        <Button
          label="Make a guess"
          size="lg"
          fullWidth
          icon={({ color, size }) => <IconLightbulb color={color} size={size} />}
          onPress={() => {
            firm(); // on to step 3
            router.push("/explore/hypothesize");
          }}
        />
      )}
      {/* Tap-to-answer, docked under the chat like the Make a guess builder. */}
      {showAnswers && (
        <AnswerCard
          key={messages.length}
          choices={choices}
          done={showNext}
          placeholder="Like: I wonder why it's spotty"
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
