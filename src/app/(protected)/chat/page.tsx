"use client";

import {
  useEffect,
  useRef,
  useState,
} from "react";
import { getInstantAck, type InstantAck } from "@/lib/instantAck";
import { useBrainBalance } from "@/hooks/useBrainBalance";
import { getBrainDisplay } from "@/utils/brainDisplay";
import { useSearchParams } from "next/navigation";

import IRAConversation from "@/components/dashboard/IRAConversation";
import IRAInput from "@/components/dashboard/IRAInput";

import { useAuth } from "@/lib/auth/AuthProvider";

import {
  getConversationHistory,
  sendMessageToIRAStream,
} from "@/services/api/brainApi";

import type {
  IRAState,
  Message,
  IRAResponseBlock,
} from "@/components/dashboard/types";

import {
  getPendingConversation,
  setPendingConversation,
  updatePendingConversationState,
  clearPendingConversation,
} from "@/lib/chat/pendingConversationStore";

import {
  useWorkspace,
} from "@/lib/workspace/WorkspaceContext";
import { ChevronsDown } from "lucide-react";
import MainLayout from "@/components/layout/MainLayout";
import HomeHero from "@/components/dashboard/HomeHero";
import BrainRechargeModal from "@/components/brain/BrainRechargeModal";


function createId(): string {
  const bytes = new Uint8Array(16);

  crypto.getRandomValues(bytes);

  bytes[6] =
    (bytes[6] & 0x0f) | 0x40;

  bytes[8] =
    (bytes[8] & 0x3f) | 0x80;

  return Array.from(bytes, (byte) =>
    byte.toString(16).padStart(2, "0")
  )
    .join("")
    .replace(
      /^(.{8})(.{4})(.{4})(.{4})(.{12})$/,
      "$1-$2-$3-$4-$5"
    );
}

export default function ChatPage() {
  const { token, user } = useAuth();
  const { balance } = useBrainBalance();
  const { workspaceMode } = useWorkspace();
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  
  const searchParams = useSearchParams();

  const conversationId =
    searchParams.get("conversation");

  const projectId =
    searchParams.get("project");

  const activeConversationId =
    conversationId ?? undefined;

  const activeProjectId =
    projectId ?? undefined;

  const [messages, setMessages] =
    useState<Message[]>([]);
  const [editingMessage, setEditingMessage] =
  useState<Message | null>(null);
  const editingMessageIdRef = useRef<string | null>(null);

  const [isSending, setIsSending] =
    useState(false);

  const [iraState, setIRAState] =
    useState<IRAState>("analyzing");

  const initializedConversation =
    useRef<string | null>(null);
  
  const [isRechargeOpen, setIsRechargeOpen] =
  useState(false);
    const [ack, setAck] = useState<InstantAck | null>(null);
  const [showDownArrow, setShowDownArrow] = useState(false);
  useEffect(() => {
    if (!ack?.willVisual) return;
    const t = setTimeout(() => setAck(null), 12000);
    return () => clearTimeout(t);
  }, [ack]);

  // =====================================================
  // RESET CHAT WHEN CONVERSATION CHANGES
  // =====================================================

  useEffect(() => {
    initializedConversation.current = null;

    if (!activeConversationId) {
      setMessages([]);
      setIsSending(false);
      setIRAState("analyzing");
    }
  }, [activeConversationId]);

  // =====================================================
  // LOAD CONVERSATION / PROCESS FIRST MESSAGE
  // =====================================================

  useEffect(() => {
  if (!token || !activeConversationId) {
    return;
  }

  const conversationId =
    activeConversationId;

  if (
    initializedConversation.current ===
    conversationId
  ) {
    return;
  }

  initializedConversation.current =
    conversationId;

  const accessToken = token;

  async function initializeConversation() {

    // =================================================
    // EXISTING PENDING CONVERSATION
    // =================================================

    const pendingConversation =
      getPendingConversation(
        conversationId
      );

        if (pendingConversation) {
      try {
        const history =
          await getConversationHistory(
            accessToken,
            conversationId
          );

        const loadedMessages: Message[] =
          history.map((message) => ({
            id: String(message.id),
            role:
              message.role === "assistant"
                ? "ira"
                : "user",
            content: message.content,
            attachments: Array.isArray(message.attachments) ? message.attachments.map((a) => ({
              type: a.type === "pasted_text" ? "pasted_text" as const : a.type === "image" ? "image" as const : "file_upload" as const,
              name: a.name ?? undefined,
              mimeType: a.mime_type ?? undefined,
              previewUrl: a.thumbnail ?? undefined,
            })) : undefined,
            visual: message.visual_data ?? undefined,
            response_blocks: message.response_blocks ?? null,
          }));

        const lastMessage =
          loadedMessages[
            loadedMessages.length - 1
          ];

        const pendingMessageAlreadyExists =
          lastMessage?.role === "user" &&
          lastMessage.content ===
            pendingConversation.message.content;

        if (!pendingMessageAlreadyExists) {
          loadedMessages.push(
            pendingConversation.message
          );
        }

        setMessages(loadedMessages);
        setIsSending(true);
        setAck(getInstantAck(pendingConversation.message.content));


       

        try {
          
          const streamingMessageId = createId();

let response = "";
let responseVisual: Message["visual"] = undefined;

const textBlockId = createId();

let visualBlocks: IRAResponseBlock[] = [];
let imageSearchBlocks: IRAResponseBlock[] = [];

const buildResponseBlocks = () => ({
  version: 2 as const,
  blocks: [
    ...(response
      ? [
          {
            id: textBlockId,
            type: "text" as const,
            content: response,
          },
        ]
      : []),
    ...visualBlocks,
    ...imageSearchBlocks,

  ],
});



response = await sendMessageToIRAStream(
  pendingConversation.message.content,
  accessToken,
  conversationId,
  activeProjectId,
  pendingConversation.attachments,
  workspaceMode,
  undefined,
  (chunk) => {
  response += chunk;

  setMessages((current) => {
    const updatedMessage: Message = {
      id: streamingMessageId,
      role: "ira",
      content: response,
      visual: responseVisual,
      response_blocks: buildResponseBlocks(),
    };

    const exists = current.some(
      (message) => message.id === streamingMessageId
    );

    if (exists) {
      return current.map((message) =>
        message.id === streamingMessageId
          ? updatedMessage
          : message
      );
    }

    return [...current, updatedMessage];
  });
},
  (visual) => {
  responseVisual = visual;

  const visuals = Array.isArray(visual)
    ? visual
    : [visual];

  visualBlocks = visuals.map((item) => ({
    id: createId(),
    type: "visual" as const,
    visual: item,
  }));

  setMessages((current) =>
    current.map((message) =>
      message.id === streamingMessageId
        ? {
            ...message,
            visual: responseVisual,
            response_blocks: buildResponseBlocks(),
          }
        : message
    )
  );
},
  (state) => { // REAL
    setIRAState(state);
    updatePendingConversationState(conversationId, state);
  },
  undefined,
  undefined,
  (payload) => {
    imageSearchBlocks = [
      {
        id: createId(),
        type: "image_search" as const,
        imageSearch: payload,
      },
    ];

    setMessages((current) => {
      const updatedMessage: Message = {
        id: streamingMessageId,
        role: "ira",
        content: response,
        visual: responseVisual,
        response_blocks: buildResponseBlocks(),
      };

      const exists = current.some(
        (message) => message.id === streamingMessageId
      );

      return exists
        ? current.map((message) =>
            message.id === streamingMessageId ? updatedMessage : message
          )
        : [...current, updatedMessage];
    });
  }
);
  
        } catch (error) {
  console.error("IRA request failed:", error);

  const apiError = error as Error & {
    code?: string;
    status?: number;
  };

  const isCapabilityRestriction =
  apiError.code === "CAPABILITY_NOT_INCLUDED" ||
  apiError.code === "CONTEXT_LIMIT_EXCEEDED" ||
  apiError.code === "COMPLEXITY_LIMIT_EXCEEDED" ||
  apiError.code === "MODE_NOT_AVAILABLE";

  const errorMessage: Message = {
    id: createId(),
    role: "ira",
    content:
      error instanceof Error && error.message
        ? error.message
        : "Sorry, I couldn't process that right now. Please try again.",
  };

  setMessages((current) => [
    ...current,
    errorMessage,
  ]);

  if (isCapabilityRestriction) {
    window.dispatchEvent(
      new CustomEvent("ira:capability-restricted", {
        detail: {
          code: apiError.code,
        },
      })
    );
  }
}
        
        finally {
          

          clearPendingConversation(
            conversationId
          );

          setIsSending(false);
          setIRAState("analyzing");
        }
      } catch (error) {
        console.error(
          "Failed to restore pending conversation:",
          error
        );

        setMessages([
          pendingConversation.message,
        ]);

        setIsSending(false);
        setIRAState("analyzing");

        clearPendingConversation(
          conversationId
        );
      }

      return;
    }


    // =================================================
    // EXISTING COMPLETED CONVERSATION
    // =================================================

    try {
      const history =
        await getConversationHistory(
          accessToken,
          conversationId
        );

      const loadedMessages: Message[] =
        history.map((message) => ({
          id: String(message.id),

          role:
            message.role === "assistant"
              ? "ira"
              : "user",

          content: message.content,
            attachments: Array.isArray(message.attachments) ? message.attachments.map((a) => ({
              type: a.type === "pasted_text" ? "pasted_text" as const : a.type === "image" ? "image" as const : "file_upload" as const,
              name: a.name ?? undefined,
              mimeType: a.mime_type ?? undefined,
            })) : undefined,
            visual: message.visual_data ?? undefined,
            response_blocks: message.response_blocks ?? null,
        }));

      setMessages(
        loadedMessages
      );

      setIsSending(false);
      setIRAState("analyzing");

    } catch (error) {
      console.error(
        "Failed to load conversation:",
        error
      );

      setMessages([]);
      setIsSending(false);
    }
  }

  initializeConversation();

}, [
  token,
  activeConversationId,
  activeProjectId,
  workspaceMode,
]);
  // =====================================================
  // MESSAGE HANDLER
  // =====================================================

 function handleMessage(message: Message) {
  const editingId =
    message.role === "user"
      ? editingMessageIdRef.current
      : null;

  if (editingId) {
    editingMessageIdRef.current = null;
  }

  setMessages((current) => {
    // EDIT & RESEND: replace the selected message
    // and remove all messages that came after it.
    if (editingId) {
      const editIndex = current.findIndex(
        (item) => item.id === editingId
      );

      if (editIndex !== -1) {
        return [
          ...current.slice(0, editIndex),
          message,
        ];
      }
    }

    // Normal message / streaming update
    const filtered = current.filter(
      (item) => item.id !== message.id
    );

    return [...filtered, message];
  });
}
function handleEditMessage(message: Message) {
  if (isSending) return;

  editingMessageIdRef.current = message.id;

  setEditingMessage(message);

  requestAnimationFrame(() => {
    document.getElementById("ira-input")?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  });
}
  // =====================================================
  // CONVERSATION STATE
  // =====================================================

 const conversationStarted =
  Boolean(activeConversationId) ||
  messages.length > 0 ||
  isSending;

  // =====================================================
  // UI
  // =====================================================

  return (
    <MainLayout>
       <div className="flex h-[100dvh] min-h-0 flex-col overflow-hidden bg-[var(--background)]">
        

        {/* MAIN CHAT AREA */}

        <main className="flex min-h-0 flex-1 flex-col overflow-hidden">

          {!conversationStarted ? (
            /* EMPTY CHAT — SAME LAYOUT AS ORIGINAL HOME */
            <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 px-4">

              <HomeHero />

              <div className="w-full max-w-[800px]">
                <IRAInput
                  onMessage={handleMessage}
                  isProcessing={isSending}
                  onSendingChange={setIsSending}
                  onStateChange={setIRAState}
                  conversationStarted={false}
                  
                  conversationId={undefined}
                  projectId={activeProjectId}
                  onStartConversation={undefined}
                  onAck={setAck} 
                />
              </div>

            </div>
          ) : (
            /* ACTIVE CONVERSATION */
            <>
              <div className="relative min-h-0 flex-1 overflow-hidden">
  {/* Scrollable conversation */}
    <div
    ref={scrollContainerRef}
    onScroll={(e) => {
      const el = e.currentTarget;
      const distanceFromBottom =
        el.scrollHeight - el.scrollTop - el.clientHeight;
      setShowDownArrow(distanceFromBottom > 300);
    }}
    className="h-full overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
  >
    <IRAConversation
      messages={messages}
      isSending={isSending}
      onEditMessage={handleEditMessage}
      iraState={iraState}
      conversationId={activeConversationId}
      workspaceMode={workspaceMode}
      onOpenRecharge={() => setIsRechargeOpen(true)}
      ack={ack}
      scrollContainerRef={scrollContainerRef}
    />
  </div>

  {/* Fixed top fade */}
  <div
    aria-hidden="true"
    className="pointer-events-none absolute inset-x-0 top-0 z-10 h-16 bg-gradient-to-b from-[var(--background)] via-[var(--background)]/80 to-transparent"
  />
</div>
              {/* DOWN ARROW - top ki vellinappudu matrame */}
              {showDownArrow && (
                <button
                  type="button"
                  onClick={() => {
                    scrollContainerRef.current?.scrollTo({
                      top: scrollContainerRef.current.scrollHeight,
                      behavior: "smooth",
                    });
                  }}
                  className="fixed bottom-28 left-1/2 z-40 flex h-9 w-9 -translate-x-1/2 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] shadow-[0_8px_24px_rgba(0,0,0,0.5)]"
                >
                  <ChevronsDown size={18} strokeWidth={1.5} className="animate-bounce" />
                </button>
              )}

              <div className="relative z-20 shrink-0"></div>
              <div className="relative z-20 shrink-0">
  {/* Soft fade above the composer */}
  

  <IRAInput
    onMessage={handleMessage}
    isProcessing={isSending}
    onSendingChange={setIsSending}
    onStateChange={setIRAState}
    conversationStarted={true}
    editingMessage={editingMessage}
    onEditComplete={() => setEditingMessage(null)}
    conversationId={activeConversationId}
    projectId={activeProjectId}
    onAck={setAck} 
  />
</div>
            </>
          )}

        </main>

      </div>
      <BrainRechargeModal
  open={isRechargeOpen}
  currentTier={getBrainDisplay(user, balance).tier}
  onClose={() => setIsRechargeOpen(false)}
  onPaymentSuccess={async () => {
    window.dispatchEvent(
      new CustomEvent("ira:brain-balance-updated")
    );
  }}
/>
      
    </MainLayout>
  );
}