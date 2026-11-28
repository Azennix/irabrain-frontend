"use client";

import {
  ArrowUp,
  LoaderCircle,
  Square,
  Contrast,
  AlertTriangle,
  Plus,
  X,
  FileText,
  Brain,
  Paperclip,
  Camera,
  Folder,
  
  
} from "lucide-react";
import IRAAttachmentCard from "@/components/IRAAttachmentCard";
import {
  ChangeEvent,
  ClipboardEvent,
  FormEvent,
  useEffect,
  useRef,
  useState,
} from "react";

import { useAuth } from "@/lib/auth/AuthProvider";
import type {
  BrainAttachment,
} from "@/services/api/brainApi";
import { sendMessageToIRA,
        sendMessageToIRAStream,
        sendGuestMessageToIRA,
        sendGuestMessageToIRAStream,
         createConversation,
 } from "@/services/api/brainApi";

import type { IRAState, Message, IRAResponseBlock, } from "./types";
import { usePathname } from "next/navigation";
import {
  useWorkspace,
} from "@/lib/workspace/WorkspaceContext";

import {
  setPendingConversation,
  updatePendingConversationState,
  clearPendingConversation,
} from "@/lib/chat/pendingConversationStore";
import IRAAuth from "@/components/auth/IRAAuth";

import { getInstantAck, type InstantAck } from "@/lib/instantAck";


import {
  getGuestSessionId,
  getGuestDeviceId,
} from "@/lib/guest/guestSession";
import { useRouter } from "next/navigation";
import { useBrainBalance } from "@/hooks/useBrainBalance";
import { getBrainBalanceStatus } from "@/utils/brainBalanceStatus";
import BrainRechargeModal from "@/components/brain/BrainRechargeModal";
import {
  getCurrentUser as fetchCurrentUser,
} from "@/services/api/authApi";

function getActiveTier(user: any, balance: any): string {
  return (
    user?.brain_tier ??
    user?.tier ??
    user?.tier_name ??
    user?.subscription_tier ??
    user?.subscription?.tier ??
    user?.current_tier ??
    (balance as any)?.tier ??
    (balance as any)?.plan ??
    (balance as any)?.subscription_tier ??
    "FREE"
  ).toString().replaceAll("_", " ");
}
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


function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        reject(new Error("Failed to read attachment."));
        return;
      }
      // ✅ data:...;base64, prefix thesesi only base64 pampistham
      const parts = reader.result.split(",");
      resolve(parts.length > 1 ? parts[1] : reader.result);
    };
    reader.onerror = () => {
      reject(reader.error ?? new Error(`Failed to read ${file.name}.`));
    };
    reader.readAsDataURL(file);
  });
}



interface IRAInputProps {
  onMessage: (message: Message) => void;
  onSendingChange: (value: boolean) => void;
  isProcessing?: boolean;
  onStateChange: (state: IRAState) => void;
  conversationStarted: boolean;
  editingMessage?: Message | null;
  onEditComplete?: () => void;
  conversationId?: string;
  guestMode?: boolean;
  onGuestLimitReached?: () => void;
  guestSessionId?: string;
  guestDeviceId?: string;
  projectId?: string;
  sessionId?: string;
  onStartConversation?: (query: string) => void;
  onAck?: (ack: InstantAck | null) => void;
}

interface IRAAttachment {
  id: string;
  file: File;
  previewUrl?: string;
}

interface PastedContent {
  id: string;
  content: string;
  lineCount: number;
  characterCount: number;
}


export default function IRAInput({
  onMessage,
  editingMessage,
  onEditComplete,
  isProcessing = false,
  guestMode = false,
  onGuestLimitReached,
  onSendingChange,
  onStateChange,
  conversationStarted,
  conversationId,
  projectId,
  sessionId,
  onStartConversation,
  onAck,
}: IRAInputProps) {
const { token, user, updateUser, isLoading: authLoading } = useAuth();

// ✅ FIX: Login ayyaka /me nunchi fresh tier తెచ్చుకో - user lo tier lekapothe FREE ki padipothundhi
useEffect(() => {
  if (!token) return;
  // user lo tier already unte malli adagaku
  const hasTier = (user as any)?.brain_tier || (user as any)?.tier || (user as any)?.tier_name;
  if (hasTier) return;

  fetchCurrentUser(token).then((freshUser) => {
    updateUser(freshUser);
  }).catch(() => {});
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [token]);
  
  
  const {
  balance,
  loading: brainBalanceLoading,
  refreshBalance,
} = useBrainBalance();

const [resetCountdown, setResetCountdown] = useState("");

useEffect(() => {
  const nextResetAt = balance?.next_reset_at;

  if (!nextResetAt) {
    setResetCountdown("");
    return;
  }

  const updateCountdown = () => {
    const remaining = new Date(nextResetAt).getTime() - Date.now();

    if (remaining <= 0) {
      setResetCountdown("Resetting...");
      refreshBalance();
      return;
    }

    const hours = Math.floor(remaining / 3600000);
    const minutes = Math.floor((remaining % 3600000) / 60000);
    const seconds = Math.floor((remaining % 60000) / 1000);

    setResetCountdown(
      `${hours}h ${minutes}m ${seconds}s`
    );
  };

  updateCountdown();

  const interval = setInterval(updateCountdown, 1000);

  return () => clearInterval(interval);
}, [balance?.next_reset_at, refreshBalance]);


const brainBalanceStatus = getBrainBalanceStatus(
  balance?.total_balance ?? "0"
);
const brainUnits = Number(balance?.total_balance ?? 0);

const showLowBrainBanner =
  Boolean(token) &&
  !brainBalanceLoading &&
  balance?.total_balance != null &&
  brainUnits <= 10;

const criticalBrainBalance = brainUnits <= 1;

const brainIconClass =
  Number(balance?.total_balance ?? "0") < 10
    ? "text-[#8A0303] animate-pulse"
    : brainBalanceStatus === "high"
      ? "text-[var(--foreground)]"
      : brainBalanceStatus === "medium"
        ? "text-amber-300"
        : "text-[#8A0303]";

  const {
  workspaceMode,
} = useWorkspace();
  const pathname = usePathname();
  const router = useRouter();
  const isChatPage =
  pathname === "/chat" ||
  pathname === "/chat/private";

  const [query, setQuery] = useState("");
  const [mobileComposerOpen, setMobileComposerOpen] = useState(false);
  const [attachments, setAttachments] =
  useState<IRAAttachment[]>([]);

const [attachmentMenuOpen, setAttachmentMenuOpen] =
  useState(false);

const [attachmentError, setAttachmentError] =
  useState<string | null>(null);

const imageInputRef =
  useRef<HTMLInputElement>(null);

const fileInputRef =
  useRef<HTMLInputElement>(null);

const cameraInputRef =
  useRef<HTMLInputElement>(null);
  // ✅ REAL CAMERA - ivi add chey
const [showCamera, setShowCamera] = useState(false);
const videoRef = useRef<HTMLVideoElement>(null);
const cameraStreamRef = useRef<MediaStream | null>(null);
  const [isSending, setIsSending] = useState(false);
  const isBusy = isSending || isProcessing;
  const streamControllerRef = useRef<AbortController | null>(null);

 function stopGeneration() {
  streamControllerRef.current?.abort();
}
  const [brainBalanceOpen, setBrainBalanceOpen] =
  useState(false);
  const [brainRechargeOpen, setBrainRechargeOpen] =
  useState(false);
  const [loginPopupOpen, setLoginPopupOpen] = useState(false);

const attachmentMenuRef = useRef<HTMLFormElement>(null);
 const [highContrast, setHighContrast] = useState(false);

useEffect(() => {
  document.documentElement.classList.toggle(
    "ira-high-contrast",
    highContrast
  );

  return () => {
    document.documentElement.classList.remove("ira-high-contrast");
  };
}, [highContrast]);


  useEffect(() => {
  if (!attachmentMenuOpen) return;

  function handleOutsideClick(event: PointerEvent) {
    const target = event.target;

    if (
      target instanceof Node &&
      attachmentMenuRef.current &&
      !attachmentMenuRef.current.contains(target)
    ) {
      setAttachmentMenuOpen(false);
    }
  }

  document.addEventListener(
    "pointerdown",
    handleOutsideClick
  );

  return () => {
    document.removeEventListener(
      "pointerdown",
      handleOutsideClick
    );
  };
}, [attachmentMenuOpen]);
  /*
   * Large pasted content is represented separately from the
   * normal message text. This keeps the composer state-driven
   * instead of making the textarea permanently large.
   */
  const [pastedContent, setPastedContent] =
    useState<PastedContent | null>(null);


  const textareaRef =
    useRef<HTMLTextAreaElement>(null);
  const proxyInputRef = useRef<HTMLInputElement>(null);

    const brainBalanceRef =
  useRef<HTMLDivElement>(null);

    const activeConversationIdRef =
  useRef<string | undefined>(
    conversationId
  );

useEffect(() => {
  activeConversationIdRef.current =
    conversationId;
}, [conversationId]);


  

  // =====================================================
  // AUTO FOCUS + KEYBOARD SHORTCUTS
  // =====================================================

  useEffect(() => {
    const focusInput = () => {
  const isDesktop = window.matchMedia("(min-width: 768px)").matches;

  if (!isSending && (isDesktop || mobileComposerOpen)) {
    textareaRef.current?.focus();
  }
};

    const timer =
      window.setTimeout(focusInput, 100);

    function handleShortcut(
      event: KeyboardEvent
    ) {
      const isSlash =
        event.key === "/" &&
        !event.shiftKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey;

       const isCommandK =
  event.key?.toLowerCase() === "k" &&
  (event.ctrlKey || event.metaKey);

      if (isSlash || isCommandK) {
        const target =
          event.target as HTMLElement | null;

        if (
          target?.tagName === "INPUT" ||
          target?.tagName === "TEXTAREA" ||
          target?.isContentEditable
        ) {
          return;
        }

        event.preventDefault();

        textareaRef.current?.focus();
      }
    }

    window.addEventListener(
      "keydown",
      handleShortcut
    );

    return () => {
      window.clearTimeout(timer);

      window.removeEventListener(
        "keydown",
        handleShortcut
      );
    };
  }, [isSending, mobileComposerOpen]);

  useEffect(() => {
    if (mobileComposerOpen) {
      textareaRef.current?.focus();
    }
  }, [mobileComposerOpen]);


  useEffect(() => {
  if (!brainBalanceOpen) {
    return;
  }

  function handlePointerDown(
    event: PointerEvent
  ) {
    const target =
      event.target as Node;

    if (
      brainBalanceRef.current &&
      !brainBalanceRef.current.contains(target)
    ) {
      setBrainBalanceOpen(false);
    }
  }

  document.addEventListener(
    "pointerdown",
    handlePointerDown
  );

  return () => {
    document.removeEventListener(
      "pointerdown",
      handlePointerDown
    );
  };
}, [brainBalanceOpen]);

  // =====================================================
  // TEXTAREA RESIZE
  // =====================================================

 function resizeTextarea() {
  const textarea = textareaRef.current;

  if (!textarea) {
    return;
  }

  textarea.style.height = "0px";

  const maxHeight = 180;

  const height = Math.min(
    textarea.scrollHeight,
    maxHeight
  );

  textarea.style.height = `${height}px`;

  textarea.style.overflowY =
    textarea.scrollHeight > maxHeight
      ? "auto"
      : "hidden";
}

useEffect(() => {
  requestAnimationFrame(() => {
    resizeTextarea();
  });
}, [query]);

useEffect(() => {
  if (!editingMessage) return;

  setQuery(editingMessage.content);

  requestAnimationFrame(() => {
    textareaRef.current?.focus();
    resizeTextarea();
  });
}, [editingMessage]);

  // =====================================================
  // PASTE HANDLING
  // =====================================================

  function handlePaste(
  event: ClipboardEvent<HTMLTextAreaElement>
) {
  const pastedText =
    event.clipboardData.getData("text/plain");

  if (!pastedText) {
    return;
  }

  const LARGE_PASTE_THRESHOLD = 600;

  // Normal paste Ã¢â‚¬â€ let the browser handle it normally.
  if (pastedText.length < LARGE_PASTE_THRESHOLD) {
    return;
  }

  // Large paste Ã¢â‚¬â€ handle it as a separate pasted-content item.
  event.preventDefault();

  const textarea = event.currentTarget;

  const selectionStart =
    textarea.selectionStart ?? 0;

  const selectionEnd =
    textarea.selectionEnd ?? 0;

  const currentText = textarea.value;

  const textBefore =
    currentText.slice(0, selectionStart);

  const textAfter =
    currentText.slice(selectionEnd);

  setQuery(textBefore + textAfter);

  setPastedContent({
    id: createId(),
    content: pastedText,
    lineCount:
      pastedText.split(/\r?\n/).length,
    characterCount:
      pastedText.length,
  });

  requestAnimationFrame(() => {
    resizeTextarea();

    const currentTextarea =
      textareaRef.current;

    if (!currentTextarea) {
      return;
    }

    currentTextarea.focus();

    const cursorPosition =
      selectionStart;

    currentTextarea.setSelectionRange(
      cursorPosition,
      cursorPosition
    );
  });
}

  // =====================================================
  // FILE INPUT
  // =====================================================

  
  function clearComposer() {
    setQuery("");
    setPastedContent(null);
    setAttachments([]);
    setAttachmentError(null);

    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.style.height = "auto";
        textareaRef.current.style.overflowY = "hidden";
      }
    });
  }
  // =====================================================
  // REMOVE PASTE / ATTACHMENT
  // =====================================================

  function removePastedContent() {
    setPastedContent(null);

    requestAnimationFrame(() => {
      resizeTextarea();
      textareaRef.current?.focus();
    });
  }





  const MAX_FILES = 5;
const MAX_FILE_SIZE = 10 * 1024 * 1024;

const IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
]);

const DOCUMENT_EXTENSIONS = new Set([
  "pdf", "docx", "xlsx", "xlsm", "pptx",
  "txt", "md", "markdown", "csv", "tsv", "json", "jsonl", "xml",
  "yaml", "yml", "toml", "ini", "cfg", "log", "rst", "tex",
  "py", "js", "mjs", "ts", "jsx", "tsx", "html", "htm", "css", "scss",
  "sql", "sh", "bat", "ps1", "java", "kt", "c", "h", "cpp", "hpp",
  "cs", "go", "rs", "rb", "php", "swift", "r", "dart", "vue", "svelte",
]);

function addAttachments(
  event: ChangeEvent<HTMLInputElement>
) {
  const selectedFiles = Array.from(
    event.target.files ?? []
  );

  event.target.value = "";
  setAttachmentError(null);

  const accepted: IRAAttachment[] = [];

  for (const file of selectedFiles) {
    const extension =
      file.name.split(".").pop()?.toLowerCase() ?? "";

    const isImage = IMAGE_TYPES.has(file.type);
    const isDocument =
      DOCUMENT_EXTENSIONS.has(extension);

    if (!isImage && !isDocument) {
      setAttachmentError(
        `${file.name}: unsupported file type.`
      );
      continue;
    }

    if (file.size > MAX_FILE_SIZE) {
      setAttachmentError(
        `${file.name}: maximum file size is 10 MB.`
      );
      continue;
    }

        accepted.push({
      id: createId(),
      file,
      previewUrl: URL.createObjectURL(file),
    });
  }

  setAttachments((current) => {
    const remaining = MAX_FILES - current.length;

    if (remaining <= 0) {
      accepted.forEach((item) => {
        if (item.previewUrl) {
          URL.revokeObjectURL(item.previewUrl);
        }
      });

      setAttachmentError(
        "You can attach up to 5 files."
      );

      return current;
    }

    const additions = accepted.slice(0, remaining);

    accepted.slice(remaining).forEach((item) => {
      if (item.previewUrl) {
        URL.revokeObjectURL(item.previewUrl);
      }
    });

    return [...current, ...additions];
  });

  setAttachmentMenuOpen(false);
}
// ✅ REAL CAMERA OPEN
async function openCamera() {
  setAttachmentMenuOpen(false);
  setShowCamera(true);

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "environment" },
      audio: false,
    });
    cameraStreamRef.current = stream;

    // video tag ready ayyaka stream attach chey
    setTimeout(() => {
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
    }, 100);
  } catch (err) {
    console.error("Camera failed:", err);
    setShowCamera(false);
    setAttachmentError("Camera permission ivvu bro, lekapothe photo theeyalem.");
  }
}

function closeCamera() {
  cameraStreamRef.current?.getTracks().forEach((t) => t.stop());
  cameraStreamRef.current = null;
  setShowCamera(false);
}

// ✅ PHOTO CLICK CHESI ATTACHMENT LO PETTU
async function capturePhoto() {
  const video = videoRef.current;
  if (!video) return;

  const canvas = document.createElement("canvas");
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.drawImage(video, 0, 0);

  canvas.toBlob((blob) => {
    if (!blob) return;

    const file = new File([blob], `camera-${Date.now()}.jpg`, {
      type: "image/jpeg",
    });

    // ✅ Gallery pic tho same - addAttachments la ne add chestham
    setAttachments((current) => [
      ...current,
      {
        id: createId(),
        file,
        previewUrl: URL.createObjectURL(file),
      },
    ]);

    closeCamera();
  }, "image/jpeg", 0.9);
}

function removeAttachment(id: string) {
  setAttachments((current) => {
    const removed = current.find(
      (item) => item.id === id
    );

    if (removed?.previewUrl) {
      URL.revokeObjectURL(removed.previewUrl);
    }

    return current.filter(
      (item) => item.id !== id
    );
  });
}

async function prepareAttachments(): Promise<BrainAttachment[]> {
  const fileAttachments: BrainAttachment[] =
    await Promise.all(
      attachments.map(async ({ file }) => {
        const base64 = await fileToBase64(file);
        const isImage = file.type.startsWith("image/");

        return {
          // ✅ Backend ki artham ayye type
          type: isImage ? "image" : "document",
          name: file.name,
          mime_type: file.type || null,
          // ✅ Backend okkasaari `content` chusthadhi, okkasaari `data` chusthadhi
          content: base64,
          data: base64,
        } as BrainAttachment;
      })
    );

  const pastedTextAttachment: BrainAttachment[] =
    pastedContent
      ? [
          {
            type: "pasted_text",
            name: null,
            content: pastedContent.content,
            data: null,
            mime_type: null,
          },
        ]
      : [];

  return [
    ...fileAttachments,
    ...pastedTextAttachment,
  ];
}

  // =====================================================
  // SUBMIT
  // =====================================================

 async function handleSubmit(
  event: FormEvent<HTMLFormElement>
) {
  event.preventDefault();

  const trimmedQuery = query.trim();

  if (
  (!trimmedQuery &&
    attachments.length === 0 &&
    !pastedContent) ||
  (!token && !guestMode) ||
  isSending
) {
  return;
}
// Collapse the mobile composer after submission.
setMobileComposerOpen(false);

  // ---------------------------------------------------
  // HOME Ã¢â€ â€™ CREATE CONVERSATION
  // ---------------------------------------------------

  if (
    (pathname === "/" || pathname === "/home") &&
    trimmedQuery &&
    onStartConversation
  ) {
      clearComposer();

    setIsSending(true);
    onSendingChange(true);
    onStateChange("analyzing");

// ✅ userMessage lekunda - attachments matrame save chestham
const preparedAttachments = await prepareAttachments();
sessionStorage.setItem(
  "ira_pending_attachments",
  JSON.stringify(preparedAttachments)
);
    onStartConversation(trimmedQuery);

    return;
  }

  // ---------------------------------------------------
  // CHAT Ã¢â€ â€™ CREATE CONVERSATION FOR FIRST MESSAGE
  // ---------------------------------------------------

  if (
    pathname === "/chat" &&
    !conversationId &&
    token &&
    !guestMode
  ) {
    try {
      const conversation =
        await createConversation(
          token,
          "New Conversation"
        );

      const newConversationId =
        conversation.conversation_id;

      const messageAttachments: NonNullable<Message["attachments"]> = [
  ...attachments.map(({ file, previewUrl }) => ({
    type: file.type.startsWith("image/")
      ? ("image" as const)
      : ("document" as const),
    name: file.name,
    mimeType: file.type || undefined,
    size: file.size,
    previewUrl,
  })),

  ...(pastedContent
    ? [
        {
          type: "pasted_text" as const,
          characterCount: pastedContent.characterCount,
          lineCount: pastedContent.lineCount,
        },
      ]
    : []),
];

const userMessage: Message = {
  id: createId(),
  role: "user",
  content: trimmedQuery,
  ...(messageAttachments.length > 0
    ? { attachments: messageAttachments }
    : {}),
};

      const preparedAttachments =
  await prepareAttachments();

setPendingConversation(
  newConversationId,
  userMessage,
  "analyzing",
  preparedAttachments
);

      sessionStorage.setItem(
        "ira_pending_message",
        trimmedQuery
      );


            clearComposer();

      setIsSending(true);
      onSendingChange(true);
      onStateChange("analyzing");

      router.push(
        `/chat?conversation=${encodeURIComponent(
          newConversationId
        )}`
      );

      return;
    } catch (error) {
      console.error(
        "Failed to create conversation:",
        error
      );

      return;
    }
  }

  // ---------------------------------------------------
  // USER MESSAGE
  // ---------------------------------------------------

  const messageAttachments: NonNullable<Message["attachments"]> = [
  ...attachments.map(({ file, previewUrl }) => ({
    type: file.type.startsWith("image/")
      ? ("image" as const)
      : ("document" as const),
    name: file.name,
    mimeType: file.type || undefined,
    size: file.size,
    previewUrl,
  })),

  ...(pastedContent
    ? [
        {
          type: "pasted_text" as const,
          characterCount: pastedContent.characterCount,
          lineCount: pastedContent.lineCount,
        },
      ]
    : []),
];

const userMessage: Message = {
  id: createId(),
  role: "user",
  content: trimmedQuery,
  ...(messageAttachments.length > 0
    ? { attachments: messageAttachments }
    : {}),
};

  onMessage(userMessage);
  onEditComplete?.();
  clearComposer();

  if (conversationId) {
    const preparedForPending = await prepareAttachments();
    setPendingConversation(
      conversationId,
      userMessage,
      "analyzing",
      preparedForPending
    );
  }

    onMessage(userMessage);
  onEditComplete?.();
  clearComposer();

  if (conversationId) {
    const preparedForPending = await prepareAttachments();
    
  }
    
  onAck?.(getInstantAck(trimmedQuery));

  setQuery("");

  requestAnimationFrame(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height =
        "auto";
      textareaRef.current.style.overflowY =
        "hidden";
    }
  });
    
  onAck?.(getInstantAck(trimmedQuery));

  setQuery("");

  requestAnimationFrame(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height =
        "auto";
      textareaRef.current.style.overflowY =
        "hidden";
    }
  });

  // ---------------------------------------------------
  // THINKING STATE
  // ---------------------------------------------------

  setIsSending(true);
  onSendingChange(true);
  onStateChange("analyzing");

  if (conversationId) {
    updatePendingConversationState(
      conversationId,
      "analyzing"
    );
  }

  

  // ---------------------------------------------------
  // SEND TO IRA
 
  // ---------------------------------------------------
  let response = "";
let streamingMessageId: string | null = null;

const controller = new AbortController();
streamControllerRef.current = controller;

let streamStarted = false;

let currentVisual: Message["visual"] | null = null;
let guestVisual: Message["visual"] | undefined;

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

  // Smooth streaming render scheduler
let renderFrame: number | null = null;

const scheduleStreamingRender = () => {
  if (!streamingMessageId || renderFrame !== null) return;

  renderFrame = requestAnimationFrame(() => {
    renderFrame = null;

    if (!streamingMessageId) return;

    onMessage({
      id: streamingMessageId,
      role: "ira",
      content: response,
      ...(currentVisual ? { visual: currentVisual } : {}),
      response_blocks: buildResponseBlocks(),
    });
  });
};

// Ensure the final text is rendered before streaming finishes.
const flushStreamingRender = () => {
  if (renderFrame !== null) {
    cancelAnimationFrame(renderFrame);
    renderFrame = null;
  }

  if (!streamingMessageId) return;

  onMessage({
    id: streamingMessageId,
    role: "ira",
    content: response,
    ...(currentVisual ? { visual: currentVisual } : {}),
    response_blocks: buildResponseBlocks(),
  });
};
  try {
    const preparedAttachments =
  await prepareAttachments();
      

if (guestMode) {
  streamingMessageId = createId();
  currentVisual = null;

  const guestRes = await sendGuestMessageToIRAStream(
    trimmedQuery,
    getGuestSessionId(),
    getGuestDeviceId(),

    // Receive text incrementally.
    (chunk) => {
  streamStarted = true;
  response += chunk;
  scheduleStreamingRender();
},

    // Preserve visual events.
    (visual) => {
      if (!streamingMessageId) return;

      currentVisual = visual;
      const visuals = Array.isArray(visual)
  ? visual
  : [visual];

visualBlocks = visuals.map((item) => ({
  id: createId(),
  type: "visual" as const,
  visual: item,
}));

      onMessage({
        id: streamingMessageId,
        role: "ira",
        content: response,
        ...(currentVisual ? { visual: currentVisual } : {}),
      });
    },

    // Preserve pipeline state updates.
    (state) => {
      onStateChange(state);
    },
    undefined,
controller.signal
  );
  response = guestRes.response;
  guestVisual = currentVisual ?? undefined;
} else {
  streamingMessageId = createId();
  currentVisual = null;

  response = await sendMessageToIRAStream(
  trimmedQuery,
  token!,
  conversationId,
  projectId,
  preparedAttachments,
  workspaceMode,
  sessionId,
  (chunk) => {
  streamStarted = true;
  response += chunk;
  scheduleStreamingRender();
},
    (visual) => {
      if (!streamingMessageId) return;
      currentVisual = visual; // save it
      const visuals = Array.isArray(visual)
  ? visual
  : [visual];

visualBlocks = visuals.map((item) => ({
  id: createId(),
  type: "visual" as const,
  visual: item,
}));

      onMessage({
        id: streamingMessageId,
        role: "ira",
        content: response,
        visual,
      });
    },
    (state) => { // <-- THIS IS REAL FROM BACKEND
    onStateChange(state);
    if (conversationId) {
      updatePendingConversationState(conversationId, state);
    }
    
  },
  undefined,
controller.signal,
(payload) => {
  if (!streamingMessageId) return;

  imageSearchBlocks = [
    {
      id: createId(),
      type: "image_search",
      imageSearch: payload,
    },
  ];

  scheduleStreamingRender();
}
  

);
}
flushStreamingRender();
await refreshBalance();

if (
  activeConversationIdRef.current !==
  conversationId
) {
  return;
}






window.dispatchEvent(
  new CustomEvent(
    "ira:conversation-updated"
  )
);

  } catch (error) {
  const status =
    error instanceof Error
      ? (
          error as Error & {
            status?: number;
          }
        ).status
      : undefined;


    if (
  error instanceof Error &&
  error.name === "AbortError"
) {
  flushStreamingRender();
  return;
}

  if (guestMode && status === 403) {
    onGuestLimitReached?.();
    return;
  }

  console.error("IRA request failed:", error);

  const friendlyMessage =
    error instanceof Error && error.message.trim()
      ? error.message
      : "I'm having trouble processing your request right now. Please try again shortly.";

  if (
  activeConversationIdRef.current === conversationId
) {
  if (streamStarted && streamingMessageId) {
    // Preserve the partial response and explain the interruption.
    onMessage({
      id: streamingMessageId,
      role: "ira",
      content:
        `${response}\n\n---\n\n` +
        "The response was interrupted before it finished. " +
        "Please try again.",
    });
  } else {
    // No response arrived, so show one friendly error.
    onMessage({
      id: createId(),
      role: "ira",
      content: friendlyMessage,
    });
  }
}
} 
  
  finally {
    
  if (streamControllerRef.current === controller) {
  streamControllerRef.current = null;
}
  

    if (conversationId) {
      clearPendingConversation(
        conversationId
      );
    }
    
    setIsSending(false);
    onSendingChange(false);
    onAck?.(null);
  }
}
  // =====================================================
  // UI
  // =====================================================


   return (
    <section
      id="ira-input"
      className={
  isChatPage
    ? `fixed inset-x-0 bottom-0 z-40 w-full bg-transparent px-3 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-2 md:static md:bg-[var(--background)] md:px-6 md:pb-4 md:pt-3`
    : "fixed inset-x-0 bottom-0 z-40 w-full bg-[var(--background)] px-3 pb-[calc(0.5rem+env(safe-area-inset-bottom))] pt-2 md:static md:mx-auto md:px-10 md:pb-6 md:pt-3"
}
>
    <input
    ref={proxyInputRef}
    type="text"
    aria-hidden="true"
    tabIndex={-1}
    className="pointer-events-none fixed bottom-0 left-0 h-px w-px opacity-0 md:hidden"
    style={{ fontSize: 16 }}
  />
  {isChatPage && (
  <div
    aria-hidden="true"
    className="pointer-events-none absolute inset-x-0 -top-6 bottom-0 -z-10 md:hidden"
    style={{
      background:
        "linear-gradient(to bottom, transparent 80%, color-mix(in srgb, var(--background) 65%, transparent) 40%, color-mix(in srgb, var(--background) 80%, transparent) 100%)",
    }}
  />
)}

  {/* MOBILE — COLLAPSED IRA COMPOSER */}
{/* MOBILE — IRA FLOATING COMMAND DOCK */}
{!mobileComposerOpen && (
  <div className="relative z-50 flex justify-end px-2 pb-2 md:hidden">
    <button
      type="button"
      aria-label="Ask IRA"
            onClick={() => {
        proxyInputRef.current?.focus();
        setMobileComposerOpen(true);
      }}
      className="
        group relative flex h-12 items-center gap-3
        overflow-hidden rounded-xl
        border border-[#151516]/20
        bg-gradient-to-br from-[#242321] via-[#111313] to-[#090909]
        px-5
        text-[#EEE3D1]
        shadow-[0_8px_30px_rgba(0,0,0,0.45)]
        transition-all duration-300
        hover:border-[#EEE3D1]/40
        active:scale-95
      "
    >
      <span className="
        absolute inset-0
        bg-gradient-to-r
        from-[#EEE3D1]/[0.07]
        via-transparent
        to-transparent
        opacity-70
      " />

      <Brain
        size={17}
        strokeWidth={1.5}
        className="relative text-[#D8C9B2]"
      />

      <span className="
        relative text-[13px]
        font-medium tracking-wide
      ">
        Ask IRA
      </span>

    </button>
  </div>
)}
  {/* MOBILE — SUBTLE COMPOSER EDGE FADE */}

  {guestMode && !authLoading && conversationStarted && !isBusy && (
  <div className="mx-auto mb-2 flex w-full max-w-3xl items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-2.5">
    <p className="text-[11.5px] leading-5 text-[#EEE3D1]/40">
       Access to visual explanations and persistance memory and more..? Login to unlock.
    </p>
    <button
      type="button"
      onClick={() => setLoginPopupOpen(true)}
      className="shrink-0 rounded-full border border-white/[0.08] bg-transparent px-4 py-1 text-[11.5px] text-[#EEE3D1]/45 transition hover:border-[#8A0303]/20 hover:text-[#EEE3D1]/70"
    >
      Login
    </button>
  </div>
)}


{Boolean(token) &&
  !brainBalanceLoading &&
  brainUnits < 5 &&
  resetCountdown && (
    <div className="
      mx-auto mb-2 flex w-full max-w-3xl
      items-center justify-between
      rounded-xl
      border border-[#EEE3D1]/[0.08]
      bg-[#111313]
      px-3.5 py-2
    ">
      <div className="flex items-center gap-2">
        <span className="
          h-1.5 w-1.5 rounded-full
          bg-[#8A0303]
          animate-pulse
        " />

        <span className="text-[11px] text-[#EEE3D1]/55">
          Free Brain capacity resets in
        </span>
      </div>

      <span className="
        font-mono text-[11px]
        font-medium tracking-wide
        text-[#EEE3D1]/85
      ">
        {resetCountdown}
      </span>
    </div>
)}

        <form

        
        ref={attachmentMenuRef}
  onSubmit={handleSubmit}
  className={`
  relative
  isolate
  mx-auto
  flex
  w-full
  flex-col
  rounded-[24px]
  border
  border-[var(--border)]
  bg-[var(--surface)]
  px-3
  py-2
  transition-colors
  duration-200
  focus-within:border-[rgba(238,227,209,0.18)]
  ${
    isChatPage
      ? "max-w-3xl"
      : "max-w-[800px]"
  }
  md:px-4
  md:py-2.5
  ${mobileComposerOpen ? "" : "max-md:hidden"}
`}

      >
      {isChatPage && pastedContent && !isSending && (
          <div
            className="
              mb-2.5
              flex
              items-center
              gap-2.5
              border-b
              border-[var(--border)]
              pb-2.5
            "
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--surface-hover)] text-[var(--muted)]">
              <FileText size={16} strokeWidth={1.6} />
            </div>

            <div className="min-w-0 flex-1">
              <div className="text-[12px] font-medium text-[var(--foreground)]/80">
                PASTED
              </div>

              <div className="text-[11px] text-[var(--muted)]">
                {pastedContent.characterCount.toLocaleString()}{" "}
                characters Ã‚Â·{" "}
                {pastedContent.lineCount.toLocaleString()} lines
              </div>
            </div>

            <button
              type="button"
              aria-label="Remove pasted content"
              onClick={removePastedContent}
              className="
                flex
                h-7
                w-7
                shrink-0
                items-center
                justify-center
                rounded-full
                text-[var(--muted)]
                transition
                hover:bg-[var(--surface-hover)]
                hover:text-[var(--foreground)]
              "
            >
              <X size={15} strokeWidth={1.7} />
            </button>
          </div>
        )}

        {attachmentMenuOpen && (
  <div
    className="
  absolute
  bottom-full
  left-0
  z-[100]
  mb-3
  w-[280px]
  overflow-hidden
  rounded-2xl
  border
  border-[var(--border)]
  bg-[var(--surface)]
  p-2
  shadow-[0_16px_50px_rgba(0,0,0,0.55)]
"
  >
    <button
      type="button"
      onClick={() => fileInputRef.current?.click()}
      className="
        flex w-full items-center gap-3
        rounded-xl px-3 py-3
        text-left transition
        hover:bg-[var(--surface-hover)]
      "
    >
      <Paperclip size={21} strokeWidth={1.5} />

      <span>
        <span className="block text-sm text-[var(--foreground)]">
          Upload file
        </span>
        <span className="mt-1 block text-xs text-[var(--muted)]">
          PDF, image, text and more
        </span>
      </span>
    </button>

    <button
  type="button"
  onClick={openCamera}
  className="
    flex w-full items-center gap-3
    rounded-xl px-3 py-3
    text-left transition
    hover:bg-[var(--surface-hover)]
  "
>
  <Camera size={21} strokeWidth={1.5} />

  <span>
    <span className="block text-sm text-[var(--foreground)]">
      Take Image
    </span>
    <span className="mt-1 block text-xs text-[var(--muted)]">
      Camera Image Anaylizer
    </span>
  </span>
</button>

   
      

      

    <button
      type="button"
      onClick={() => {
        setAttachmentMenuOpen(false);
         router.push("/notes");
        // Note creation will be connected separately.
      }}
      className="
        flex w-full items-center gap-3
        rounded-xl px-3 py-3
        text-left transition
        hover:bg-[var(--surface-hover)]
      "
    >
      <FileText size={21} strokeWidth={1.5} />

      <span>
        <span className="block text-sm text-[var(--foreground)]">
          Add note
        </span>
        <span className="mt-1 block text-xs text-[var(--muted)]">
          Write a quick note
        </span>
      </span>
    </button>

    <button
      type="button"
      onClick={() => {
        setAttachmentMenuOpen(false);
        router.push("/projects");
      }}
      className="
        flex w-full items-center gap-3
        rounded-xl px-3 py-3
        text-left transition
        hover:bg-[var(--surface-hover)]
      "
    >
      <Folder size={21} strokeWidth={1.5} />

      <span>
        <span className="block text-sm text-[var(--foreground)]">
          Create project
        </span>
        <span className="mt-1 block text-xs text-[var(--muted)]">
          Organize your work
        </span>
      </span>
    </button>

    <div className="my-2 border-t border-[var(--border)]" />

    
  </div>
)}

{attachments.length > 0 && (
  <div className="mb-3 flex flex-wrap gap-2">
    {attachments.map((attachment) => (
      <IRAAttachmentCard
        key={attachment.id}
        name={attachment.file.name}
        size={attachment.file.size}
        previewUrl={attachment.previewUrl}
        variant="input"
        onRemove={() => removeAttachment(attachment.id)}
      />
    ))}
  </div>
)}   

      

{attachmentError && (
  <p className="mb-2 text-xs text-[var(--accent)]">
    {attachmentError}
  </p>
)}

        <textarea
          ref={textareaRef}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            resizeTextarea();
          }}
          onPaste={handlePaste}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }
          }}
          placeholder={
            isBusy
              ? "IRA is thinking..."
              : "Ask IRA anything..."
          }
          rows={1}
          disabled={false}
        className="
  min-h-[28px]
  max-h-[180px]
  w-full
  resize-none
  overflow-hidden
  !border-0
  !border-transparent
  !bg-transparent
  !outline-none
  !ring-0
  !shadow-none
  focus:!border-0
  focus:!outline-none
  focus:!ring-0
  focus:!shadow-none
  px-1
  py-1
  text-[14px]
  leading-5
  tracking-[-0.01em]
  text-[var(--foreground)]
  placeholder:text-[var(--muted)]
  disabled:cursor-not-allowed
  disabled:opacity-50
  sm:text-[15px]
"

        />

                <div className="mt-1 flex h-10 w-full items-center justify-between">
          <div className="flex h-full items-center">
            <button
              type="button"
              aria-label="Add"
              className="
                flex
                h-8
                w-8
                shrink-0
                items-center
                justify-center
                rounded-full
                text-[var(--muted)]
                transition
                hover:bg-[var(--surface-hover)]
                hover:text-[var(--foreground)]
                active:scale-95
              "
              onClick={() => {
  setAttachmentMenuOpen((current) => !current);
  setAttachmentError(null);
}}
            >
              <Paperclip size={18} strokeWidth={1.6} />
            </button>
          {token && (
  <div
  ref={brainBalanceRef}
    className="relative ml-1 flex h-8 items-center"
>
    <div className="flex h-8 items-center gap-1.5">
  <button
    type="button"
    aria-label="Brain Balance"
    aria-expanded={brainBalanceOpen}
    title={
      brainBalanceLoading
        ? "Checking Brain Balance"
        : balance
          ? `${balance.total_balance} Brain Units`
          : "Brain Balance unavailable"
    }
    onClick={() =>
      setBrainBalanceOpen((current) => !current)
    }
    className="
      relative
      flex
      h-8
      w-8
      shrink-0
      items-center
      justify-center
      rounded-full
      text-[var(--muted)]
      transition
      hover:bg-[var(--surface-hover)]
      hover:text-[var(--foreground)]
      active:scale-95
    "
  >
    <Brain
      size={17}
      strokeWidth={1.5}
      className={brainIconClass}
    />
  </button>
<button
  type="button"
  aria-label="Open Brain Balance"
  aria-expanded={brainBalanceOpen}
  onClick={() => {
  setBrainBalanceOpen(false);
  setBrainRechargeOpen(true);
}}
  className="brain-tier-premium cursor-pointer bg-transparent !border-0 !p-0 !shadow-none"
>
  {getActiveTier(user, balance)}

</button>
</div>

   {brainBalanceOpen && (
  <div
    className="
      absolute
      bottom-full
      left-0
      z-50
      mb-3
      w-64
      rounded-xl
      border
      border-[var(--border)]
      bg-[var(--surface)]
      p-4
      shadow-2xl
    "
  >
    {/* Header */}
    <div className="flex items-center justify-between">
      <div>
        <p className="text-sm font-medium text-[var(--foreground)]">
          Your IRA Brain
        </p>

        <p className="mt-0.5 text-xs text-[var(--muted)]">
          Brain Balance
         </p>
         <p className="mt-2 text-xs text-[var(--muted)]">
             Active Tier
      </p>
      <p className="mt-0.5 text-sm font-medium text-[var(--foreground)]">
  {getActiveTier(user, balance)}

</p>
      </div>

     
    </div>

    {/* Brain Capacity */}
    <div className="mt-5 flex flex-col items-center">
      <div className="relative h-28 w-28">
        <svg
          viewBox="0 0 100 100"
          className="-rotate-90 h-full w-full"
          aria-hidden="true"
        >
          {/* Background ring */}
          <circle
            cx="50"
            cy="50"
            r="40"
            fill="none"
            stroke="currentColor"
            strokeWidth="5"
            className="text-[var(--border)]"
          />

          {/* Remaining brain */}
          <circle
            cx="50"
            cy="50"
            r="40"
            fill="none"
            stroke="currentColor"
            strokeWidth="5"
            strokeLinecap="round"
            pathLength="100"
            className={brainIconClass}
            style={{
              strokeDasharray: "100",

              strokeDashoffset: String(
  100 -
    Math.min(
      Math.max(
        Number(balance?.total_balance ?? "0"),
        0
      ),
      100
    )
),
transition: "stroke-dashoffset 500ms ease",


            }}
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <Brain
            size={22}
            strokeWidth={1.4}
            className={brainIconClass}
          />

          <span className="mt-1 text-[9px] uppercase tracking-[0.14em] text-[var(--muted)]">
            IRA
          </span>
        </div>
      </div>
      {/* Brain Units */}
<p className="mt-3 text-x font-semibold text-[var(--foreground)]">
  {brainBalanceLoading
    ? "Loading..."
    : `${Number(balance?.total_balance ?? "0").toLocaleString()} BU`}
</p>

      {/* Status */}
      <p className="mt-3 text-sm font-medium text-[var(--foreground)]">
        {brainBalanceStatus === "high"
          ? "Brain optimized"
          : brainBalanceStatus === "medium"
            ? "Brain slowing down"
            : brainBalanceStatus === "low"
              ? "Brain running low"
              : "Brain needs recharge"}
      </p>

      <p className="mt-1 text-center text-xs leading-5 text-[var(--muted)]">
        {brainBalanceStatus === "high"
          ? "Your IRA Brain is ready for work."
          : brainBalanceStatus === "medium"
            ? "Your IRA Brain is starting to use more capacity."
            : brainBalanceStatus === "low"
              ? "Recharge when you're ready."
              : "Recharge your IRA Brain to continue."}
      </p>
    </div>

    {/* Recharge */}
    <button
      type="button"
      onClick={() => {
        setBrainBalanceOpen(false);
        setBrainRechargeOpen(true);
      }}
      className="
        mt-5
        flex
        w-full
        items-center
        justify-center
        rounded-lg
        border
        border-[var(--border)]
        px-3
        py-2.5
        text-sm
        font-medium
        text-[var(--foreground)]
        transition
        hover:bg-[var(--surface-hover)]
        active:scale-[0.98]
      "
    >
      Recharge your IRA Brain
    </button>
  </div>
)} 


  </div>
)}



            

            <input
  ref={imageInputRef}
  type="file"
  accept="image/png,image/jpeg,image/webp"
  multiple
  className="hidden"
  onChange={addAttachments}
/>

<input
  ref={fileInputRef}
  type="file"
  accept=".pdf,.txt,.docx,.csv,.json,.md,.png,.jpg,.jpeg,.webp"
  multiple
  className="hidden"
  onChange={addAttachments}
/>
       </div>
          <div className="flex shrink-0 items-center gap-2">

         

          <button
  type={isBusy ? "button" : "submit"}
  aria-label={isBusy ? "Stop generating" : "Send message"}
  onClick={isBusy ? stopGeneration : undefined}
  disabled={
    !isBusy &&
    (
      (!query.trim() &&
        attachments.length === 0 &&
        !pastedContent) ||
      (!token && !guestMode)
    )
  }
  className="
    flex h-8 w-8 shrink-0 items-center justify-center
    rounded-full
    bg-[var(--foreground)]
    text-[var(--background)]
    transition
    hover:opacity-85
    active:scale-95
    disabled:cursor-not-allowed
    disabled:opacity-25
  "
>
  {isBusy ? (
    <Square
      size={13}
      fill="currentColor"
      strokeWidth={1.8}
    />
  ) : (
    <ArrowUp
      size={16}
      strokeWidth={2}
    />
  )}
</button>
          </div>
        </div>
      </form>
      {/* ✅ CAMERA MODAL */}
{showCamera && (
  <div className="fixed inset-0 z-[200] flex flex-col bg-black">
    <video
      ref={videoRef}
      autoPlay
      playsInline
      muted
      className="h-full w-full flex-1 object-cover"
    />

    {/* Bottom controls */}
    <div className="flex items-center justify-center gap-6 bg-black/80 px-4 py-5">
      <button
        type="button"
        onClick={closeCamera}
        className="rounded-full border border-white/20 px-5 py-2 text-sm text-white"
      >
        Cancel
      </button>

      <button
        type="button"
        onClick={capturePhoto}
        className="h-16 w-16 rounded-full border-4 border-white bg-white/20 active:scale-95"
        aria-label="Take photo"
      >
        <span className="mx-auto block h-12 w-12 rounded-full bg-white" />
      </button>

      <span className="w-" />
    </div>
  </div>
)}
      <BrainRechargeModal
  open={brainRechargeOpen}
  onClose={() => setBrainRechargeOpen(false)}
  onPaymentSuccess={async () => {
    // Refresh the Brain Units balance.
    await refreshBalance();

    // Refresh the authenticated user's latest tier.
    if (token) {
      try {
        const updatedUser = await fetchCurrentUser(token);

        updateUser(updatedUser);
      } catch (error) {
        console.error(
          "Failed to refresh Brain Tier:",
          error
        );
      }
    }
  }}
/>
{loginPopupOpen && (
  <div className="fixed inset-0 z-[100] flex items-center justify-center px-4">
    {/* backdrop: click chesthe close */}
    <div
      className="absolute inset-0 bg-black/55 backdrop-blur-md"
      onClick={() => setLoginPopupOpen(false)}
    />

    <div className="relative z-10 w-full max-w-[440px] overflow-hidden rounded-2xl border border-[#EEE3D1]/10 bg-[#111313] px-7 py-8 shadow-[0_30px_100px_rgba(0,0,0,0.6)]">
      {/* close button */}
      <button
        type="button"
        aria-label="Close"
        onClick={() => setLoginPopupOpen(false)}
        className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full text-[#EEE3D1]/45 transition hover:bg-[#EEE3D1]/[0.06] hover:text-[#EEE3D1]"
      >
        <X size={16} />
      </button>

        <IRAAuth/>
    </div>
  </div>
)}

    </section>
  );
}


