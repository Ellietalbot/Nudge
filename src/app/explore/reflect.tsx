import { ChatThread } from "@/components/chat-thread";
import { Screen } from "@/components/screen";
import {
  IconCheck,
  BackLink,
  Button,
  ErrorState,
  QuickReplies,
  SafetyCard,
  StepProgress,
  TextField,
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
} from "@/lib/nudge-api";
import { REFLECT_PROMPT } from "@/lib/prompts";
import { REFLECT_SCHEMA } from "@/lib/schemas";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Keyboard, KeyboardAvoidingView, Platform, View } from "react-native";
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
  const [text, setText] = useState("");
  const started = useRef(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [errorKind, setErrorKind] = useState<NudgeErrorKind>("server");
  const insets = useSafeAreaInsets();
  const gotIt = useGotItFromParams();

  useEffect(() => {
    startStep("reflect");
  }, []);

  useEffect(() => {
    const show = Keyboard.addListener("keyboardWillShow", () =>
      setKeyboardOpen(true),
    );
    const hide = Keyboard.addListener("keyboardWillHide", () =>
      setKeyboardOpen(false),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  useEffect(() => {
    const last = messages[messages.length - 1];

    if (!last || last.role !== "user") {
      setStatus("ready");
      return;
    }
    if (started.current) return;
    started.current = true;

    async function getNudgeReply() {
      try {
        const raw = await askNudge(messages, REFLECT_PROMPT, REFLECT_SCHEMA);
        const result = parseNudgeReply(raw, REFLECT_FALLBACK_REPLY);

        console.log("Nudge says (Reflect):", result);
        addMessages({ role: "assistant", content: result.reply });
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

  function send(said: string = text) {
    const trimmed = said.trim();
    if (!trimmed || status === "loading") return;

    addMessages({ role: "user", content: trimmed });
    setText("");
    started.current = false; // allow the effect to call Nudge again
    setStatus("loading");
    setAttempt((a) => a + 1); // re-runs the effect
  }


  // Safety net: the prompt explains by Nudge's 3rd reply, but if it ever
  // doesn't, still offer the journal after 4 child messages.
  const reflectTurns = messages
    .slice(stepStarts.reflect ?? messages.length)
    .filter((m) => m.role === "user").length;

  // Tap-to-answer, after Nudge has asked something. Hidden while typing.
  const lastMessage = messages[messages.length - 1];
  const showReplies =
    status === "ready" &&
    safety !== "stop" &&
    lastMessage?.role === "assistant" &&
    !keyboardOpen &&
    !text.trim();

  const showSave =
    (ready || reflectTurns >= 4) && safety !== "stop" && status !== "loading";

  return (
    <Screen scroll={false} overlay={gotIt}>
      <KeyboardAvoidingView
        style={{ flex: 1, gap: 8 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={100}
      >
        <View>
          <StepProgress current={4} onBack={() => router.back()} />
        </View>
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
        {safety === "stop" && <SafetyCard level="stop" />}
        {showReplies && (
          <QuickReplies
            replies={[{ label: "I'm not sure" }, { label: "Can you explain it?" }]}
            onPick={(label) => send(label)}
          />
        )}
        {status !== "error" && safety !== "stop" && (
          <View
            style={{
              flexDirection: "row",
              alignItems: "flex-end",
              gap: 8,
            }}
          >
            <View style={{ flex: 1 }}>
              <TextField
                label="Your message"
                hideLabel
                value={text}
                onChangeText={setText}
                placeholder="Like: The sunny one melted first…"
              />
            </View>
            <Button
              label="Send"
              variant="secondary"
              onPress={() => send()}
              disabled={!text.trim() || status === "loading"}
            />
          </View>
        )}
        {/* The one big way forward: on to the "You made a discovery!" screen,
            which saves to the journal. Hidden while typing. */}
        {showSave && !keyboardOpen && (
          <Button
            label="I found out!"
            size="lg"
            fullWidth
            icon={({ color, size }) => <IconCheck color={color} size={size} />}
            onPress={() => router.push("/explore/discovery")}
          />
        )}
        {/* Room for the home indicator (there is no tab bar). */}
        <View style={{ height: keyboardOpen ? 0 : insets.bottom }} />
      </KeyboardAvoidingView>
    </Screen>
  );
}
