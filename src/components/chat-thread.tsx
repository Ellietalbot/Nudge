import {
  ExplanationCard,
  ChildBubble,
  NudgeBubble,
  PhotoBubble,
  StepDivider,
  TypingIndicator,
  type StepId,
} from "@/design-system";
import type { StepStarts } from "@/lib/exploration-context";
import { Message } from "@/lib/nudge-api";
import React, { useRef } from "react";
import { Image, ScrollView } from "react-native";

function MessageBubble({
  msg,
  onDiscoveryDone,
}: {
  msg: Message;
  onDiscoveryDone?: () => void;
}) {
  // Reflect's explanation: a short bubble, then the illustrated card.
  if (msg.role === "assistant" && msg.discovery) {
    return (
      <>
        <NudgeBubble first={true}>{msg.discovery.intro}</NudgeBubble>
        <ExplanationCard card={msg.discovery.card} onDone={onDiscoveryDone} />
      </>
    );
  }
  if (msg.role === "assistant") {
    return <NudgeBubble first={true}>{String(msg.content)}</NudgeBubble>;
  }

  if (typeof msg.content === "string") {
    return <ChildBubble>{String(msg.content)}</ChildBubble>;
  }

  return (
    <>
      {msg.content.map((block, i) =>
        block.type === "image" ? (
          <PhotoBubble
            key={i}
            image={
              <Image
                source={{ uri: `data:image/jpeg;base64,${block.source.data}` }}
                style={{ width: "100%", aspectRatio: 1 }}
              />
            }
          />
        ) : (
          <ChildBubble key={i}>{block.text}</ChildBubble>
        ),
      )}
    </>
  );
}

// Observe has no divider: it's where the chat begins.
const DIVIDER_STEPS: StepId[] = [
  "ask",
  "hypothesize",
  "investigate",
  "reflect",
];

function Dividers({ stepStarts, at }: { stepStarts: StepStarts; at: number }) {
  return (
    <>
      {DIVIDER_STEPS.filter((id) => stepStarts[id] === at).map((id) => (
        <StepDivider key={id} stepId={id} />
      ))}
    </>
  );
}

export function ChatThread({
  messages,
  stepStarts,
  loading,
  autoScroll = true,
  onDiscoveryDone,
}: {
  messages: Message[];
  stepStarts: StepStarts;
  loading: boolean;
  /** "Now I get it!" on the newest explanation card. */
  onDiscoveryDone?: () => void;
  /** Jump to the newest message as the chat grows. Off for a saved journal
   *  page, which should open at the start of the story. */
  autoScroll?: boolean;
}) {
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  // Only the newest explanation card gets the "Now I get it!" button.
  const lastDiscovery = messages.findLastIndex((m) => !!m.discovery);
  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{
        gap: 12,
        paddingVertical: 16,
      }}
      ref={scrollRef}
      onContentSizeChange={() => {
        if (autoScroll) scrollRef.current?.scrollToEnd({ animated: true });
      }}
    >
      {messages.map((msg, i) => (
        <React.Fragment key={i}>
          <Dividers stepStarts={stepStarts} at={i} />
          <MessageBubble
            msg={msg}
            onDiscoveryDone={
              i === lastDiscovery ? onDiscoveryDone : undefined
            }
          />
        </React.Fragment>
      ))}
      {/* A step that has started but has no messages yet, e.g. Hypothesize
          while the child is still building their guess. */}
      <Dividers stepStarts={stepStarts} at={messages.length} />
      {loading && <TypingIndicator />}
    </ScrollView>
  );
}
