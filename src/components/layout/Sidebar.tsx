"use client";

import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
} from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { createPortal } from "react-dom";
import {
  MessageCircle,
  Database,
  Folder,
  Network,
  Settings,
  LogOut,
  PanelLeft,
  ChevronDown,
  ChevronRight,
  ChevronsLeft,
  Plus,
  Search,
  Filter,
  Check,
  X,
  Trash2,
  MoreHorizontal,
  UserRound,
  CircleHelp,
  Bug,
  Info,
  SquarePen,
  Brain,
  FolderKanban,
  LayoutGrid,
} from "lucide-react";

import { useAuth } from "@/lib/auth/AuthProvider";
import {
  getConversations,
  getConversation,
  deleteConversation,
  type ConversationSummary,
} from "@/services/api/brainApi";
import { submitFeedback } from "@/services/api/feedbackApi";

import { useWorkspace } from "@/lib/workspace/WorkspaceContext";
import NotificationBell from "@/components/notifications/NotificationBell";
import {
  getPendingConversation,
  isConversationCompleted,
  subscribePendingConversations,
  clearCompletedConversation,
} from "@/lib/chat/pendingConversationStore";
import { useAuthModal } from "@/lib/auth/AuthModalContext";

const navigation = [
  {
    name: "New Chat",
    href: "/chat",
    icon: SquarePen,
  },
  {
    name: "Memory",
    href: "/memory",
    icon: Database,
  },

  {
    name: "Projects",
    href: "/projects",
    icon: FolderKanban,
  },
  {
    name: "Capabilities",
    href: "/capabilities",
    icon: LayoutGrid,
  },
];

type FilterMode =
  | "all"
  | "Today"
  | "Yesterday"
  | "Last 7 days"
  | "Older"
  | "unread";

const filterOptions: { key: FilterMode; label: string }[] = [
  { key: "all", label: "All conversations" },
  { key: "Today", label: "Today" },
  { key: "Yesterday", label: "Yesterday" },
  { key: "Last 7 days", label: "Last 7 days" },
  { key: "Older", label: "Older" },
  { key: "unread", label: "New replies" },
];

function parseConversationDate(
  updatedAt: string
) {
  const value = updatedAt.trim();

  if (!value) {
    return new Date(NaN);
  }

  const hasTimezone =
    /(?:Z|[+-]\d{2}:?\d{2})$/i.test(value);

  return new Date(
    hasTimezone
      ? value
      : `${value}Z`
  );
}

function formatConversationTime(updatedAt: string) {
  const date = parseConversationDate(updatedAt);
  const now = new Date();

  const sameDay =
    date.toDateString() === now.toDateString();

  if (sameDay) {
    return date.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  }

  return date.toLocaleDateString([], {
    month: "short",
    day: "numeric",
  });
}

function getConversationGroup(updatedAt: string) {
  const date =
    parseConversationDate(updatedAt);

  const now = new Date();

  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);

  const startOfYesterday = new Date(startOfToday);
  startOfYesterday.setDate(
    startOfYesterday.getDate() - 1
  );

  const sevenDaysAgo = new Date(startOfToday);
  sevenDaysAgo.setDate(
    sevenDaysAgo.getDate() - 7
  );

  if (date >= startOfToday) {
    return "Today";
  }

  if (date >= startOfYesterday) {
    return "Yesterday";
  }

  if (date >= sevenDaysAgo) {
    return "Last 7 days";
  }

  return "Older";
}

interface SidebarProps {
  onClose?: () => void;
  isMobile?: boolean;
  onWorkspaceClick?: () => void;
}

export default function Sidebar({
  onClose,
  isMobile = false,
  onWorkspaceClick,
}: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();

  const {
    token,
    logout,
    isAuthenticated,
    user,
  } = useAuth();

  const {
    openAuthModal,
  } = useAuthModal();
  const { workspaceMode } = useWorkspace();

  const displayName =
    user?.full_name?.trim() ||
    user?.email?.split("@")[0] ||
    "Account";

  const displayInitial =
    displayName.charAt(0).toUpperCase();

  const [profileOpen, setProfileOpen] =
    useState(false);

  const profileMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!profileOpen) return;

    function handleOutsideClick(event: PointerEvent) {
      const target = event.target as Node;

      if (
        profileMenuRef.current &&
        !profileMenuRef.current.contains(target)
      ) {
        setProfileOpen(false);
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
  }, [profileOpen]);

  const [signOutDialogOpen, setSignOutDialogOpen] =
    useState(false);

  const [signOutReason, setSignOutReason] =
    useState("");

  const [conversationMenuId, setConversationMenuId] =
    useState<string | null>(null);

  const longPressTimer =
    useRef<ReturnType<typeof setTimeout> | null>(null);

  const longPressTriggered =
    useRef(false);

  const [conversations, setConversations] =
    useState<ConversationSummary[]>([]);

  const [deletingConversationId, setDeletingConversationId] =
    useState<string | null>(null);

  const activeConversationId =
    searchParams.get("conversation");

  const [, setPendingVersion] =
    useState(0);

  /* ---------- SEARCH + FILTER STATE ---------- */

  const [searchOpen, setSearchOpen] =
    useState(false);

  const [searchQuery, setSearchQuery] =
    useState("");

  const [filterOpen, setFilterOpen] =
    useState(false);

  const [filterMode, setFilterMode] =
    useState<FilterMode>("all");

  const filterMenuRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!filterOpen) return;

    function handleOutsideClick(event: PointerEvent) {
      const target = event.target as Node;

      if (
        filterMenuRef.current &&
        !filterMenuRef.current.contains(target)
      ) {
        setFilterOpen(false);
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
  }, [filterOpen]);

  useEffect(() => {
    if (searchOpen) {
      searchInputRef.current?.focus();
    }
  }, [searchOpen]);

  function toggleSearch() {
    setFilterOpen(false);

    if (searchOpen) {
      setSearchOpen(false);
      setSearchQuery("");
      return;
    }

    setSearchOpen(true);
  }

  function handleNewChatClick() {
    if (!isAuthenticated) {
      openAuthModal();
      handleNavigationClose();
      return;
    }

    router.push("/chat");
    handleNavigationClose();
  }

  async function handleLogout() {
    const reason = signOutReason.trim();

    if (token && reason) {
      try {
        await submitFeedback(
          token,
          "sign_out",
          reason
        );
      } catch (error) {
        console.error(
          "Failed to submit sign-out feedback:",
          error
        );
      }
    }

    logout();
    window.location.href = "/";
  }

  function openSignOutDialog() {
    setProfileOpen(false);
    setSignOutReason("");
    setSignOutDialogOpen(true);
  }

  function cancelSignOut() {
    setSignOutDialogOpen(false);
    setSignOutReason("");
  }

  async function handleDeleteConversation(
    conversationId: string
  ) {
    if (!token) {
      return;
    }

    try {
      setDeletingConversationId(conversationId);

      await deleteConversation(
        token,
        conversationId
      );

      setConversations((current) =>
        current.filter(
          (conversation) =>
            conversation.conversation_id !==
            conversationId
        )
      );

      setConversationMenuId(null);

      // If the deleted conversation is currently open,
      // leave it immediately instead of waiting for refresh.
      if (
        pathname === "/chat" &&
        activeConversationId === conversationId
      ) {
        router.push("/chat");
        onClose?.();
      }
    } catch (error) {
      console.error(
        "Failed to delete conversation:",
        error
      );
    } finally {
      setDeletingConversationId(null);
    }
  }

  const workspaceLabel =
    workspaceMode === "private"
      ? "Private"
      : "Personal";

  function handleSettingsClick() {
    setProfileOpen(false);
    onClose?.();
  }

  function handleConversationTouchStart(
    conversationId: string
  ) {
    if (!isMobile) {
      return;
    }

    longPressTriggered.current = false;

    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
    }

    longPressTimer.current = setTimeout(() => {
      longPressTriggered.current = true;
      setConversationMenuId(conversationId);
      longPressTimer.current = null;
    }, 500);
  }

  function handleConversationTouchEnd() {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  }

  function handleConversationTouchMove() {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  }

  useEffect(() => {
    return () => {
      if (longPressTimer.current) {
        clearTimeout(longPressTimer.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!token) {
      return;
    }

    const accessToken = token;

    async function loadConversations() {
      try {
        const data =
          await getConversations(accessToken);

        setConversations(data);
      } catch (error) {
        console.error(
          "Failed to load conversations:",
          error
        );
      }
    }

    loadConversations();
  }, [token]);

  useEffect(() => {
    if (!token) return;

    async function refreshConversations() {
      try {
        const data = await getConversations(token!);
        setConversations(data);
      } catch (error) {
        console.error(
          "Failed to refresh conversations:",
          error
        );
      }
    }

    window.addEventListener(
      "ira:conversation-updated",
      refreshConversations
    );

    return () => {
      window.removeEventListener(
        "ira:conversation-updated",
        refreshConversations
      );
    };
  }, [token]);

  useEffect(() => {
    if (!token) return;

    const accessToken = token;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let inFlight = false;

    async function refresh() {
      if (inFlight) return;
      inFlight = true;

      try {
        const data = await getConversations(accessToken);
        setConversations(data);
      } catch (error) {
        console.error("Failed to refresh conversations:", error);
      } finally {
        inFlight = false;
      }
    }

    const unsubscribe = subscribePendingConversations(() => {
      setPendingVersion((v) => v + 1); // re-render for pending/completed dots

      if (timer) clearTimeout(timer);
      timer = setTimeout(refresh, 600); // debounce
    });

    return () => {
      unsubscribe();
      if (timer) clearTimeout(timer);
    };
  }, [token]);

  /* ---------- SEARCH + FILTER APPLIED ---------- */

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const visibleConversations = conversations.filter(
    (conversation) => {
      if (
        normalizedQuery &&
        !(conversation.title ?? "")
          .toLowerCase()
          .includes(normalizedQuery)
      ) {
        return false;
      }

      if (filterMode === "all") {
        return true;
      }

      if (filterMode === "unread") {
        return (
          isConversationCompleted(
            conversation.conversation_id
          ) ||
          Boolean(
            getPendingConversation(
              conversation.conversation_id
            )
          )
        );
      }

      return (
        getConversationGroup(
          conversation.updated_at
        ) === filterMode
      );
    }
  );

  const grouped = {
    Today: visibleConversations.filter(
      (conversation) =>
        getConversationGroup(
          conversation.updated_at
        ) === "Today"
    ),

    Yesterday: visibleConversations.filter(
      (conversation) =>
        getConversationGroup(
          conversation.updated_at
        ) === "Yesterday"
    ),

    "Last 7 days": visibleConversations.filter(
      (conversation) =>
        getConversationGroup(
          conversation.updated_at
        ) === "Last 7 days"
    ),

    Older: visibleConversations.filter(
      (conversation) =>
        getConversationGroup(
          conversation.updated_at
        ) === "Older"
    ),
  };

  function closeMenus() {
    setProfileOpen(false);
    setConversationMenuId(null);
    setFilterOpen(false);
  }

  function handleNavigationClose() {
    closeMenus();
    onClose?.();
  }

  return (
    <aside
      className="
        relative
        flex
        h-[100dvh]
        w-full
        flex-col
        overflow-visible
        border-r border-[#EEE3D1]/[0.11]
        bg-[linear-gradient(145deg,rgba(238,227,209,0.075)_0%,rgba(150,145,135,0.035)_34%,rgba(18,18,17,0.30)_72%,rgba(8,8,8,0.22)_100%)]
        text-[var(--foreground)]
        backdrop-blur-2xl
        shadow-[inset_-1px_0_0_rgba(238,227,209,0.06),inset_1px_0_0_rgba(255,255,255,0.025),0_0_35px_rgba(0,0,0,0.12)]
      "
    >
      {/* =====================================================
          HEADER
      ===================================================== */}

      <div
  className={`shrink-0 px-1.5 pt-5 ${
    searchOpen && isMobile ? "hidden" : ""
  }`}
>
        {isMobile ? (
          /* MOBILE DRAWER HEADER */
          <div className="flex items-center justify-between gap-3">
  <div className="min-w-0 flex-1">
    <img
  src="/irabrainword-logo.png"
  alt="IRABRAIN"
  className="h-[55px] w-auto object-contain"
/>

    
  </div>

  <div className="flex shrink-0 items-center gap-2">
    {onClose && (
      <button
        type="button"
        onClick={onClose}
        aria-label="Close sidebar"
        className="flex h-9 w-9 items-center justify-center rounded-lg text-[#EEE3D1]/65 transition hover:bg-white/[0.06] hover:text-[#EEE3D1]"
      >
        <ChevronsLeft size={18} strokeWidth={1.5} />
      </button>
    )}

   
  </div>
</div>
        ) : (
          /* DESKTOP HEADER */
          <div
            className="
              flex
              h-11
              items-center
              rounded-2xl
              border border-[#EEE3D1]/[0.12]
              bg-[linear-gradient(135deg,rgba(238,227,209,0.075),rgba(255,255,255,0.018)_48%,rgba(0,0,0,0.12))]
              shadow-[inset_0_1px_0_rgba(255,255,255,0.07),0_4px_18px_rgba(0,0,0,0.12)]
              backdrop-blur-2xl
            "
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Collapse sidebar"
              className="
                flex
                h-full
                w-11
                shrink-0
                items-center
                justify-center
                rounded-l-2xl
                text-[var(--muted)]
                transition-colors
                hover:bg-white/[0.06]
                hover:text-[var(--foreground)]
              "
            >
               <PanelLeft size={18} strokeWidth={1.5} />
            </button>

            <div
              className="
                flex
                h-full
                min-w-0
                flex-1
                items-center
              "
            >
              <button
                type="button"
                onClick={onWorkspaceClick}
                aria-label="Open workspace menu"
                className="
                  flex
                  h-full
                  min-w-0
                  flex-1
                  items-center
                  gap-2
                  px-2
                  text-left
                  text-[var(--foreground)]
                "
              >
                <span
                  className="
                    min-w-0
                    flex-1
                    truncate
                    text-[14px]
                    font-medium
                  "
                >
                  {workspaceLabel} workspace
                </span>

                <ChevronDown
                  size={15}
                  strokeWidth={1.5}
                  className="
                    shrink-0
                    text-[var(--muted)]
                  "
                />
              </button>

              <NotificationBell />
            </div>
          </div>
        )}
      </div>

      {/* =====================================================
          MAIN NAVIGATION
      ===================================================== */}

      <nav
  className={`mt-6 shrink-0 space-y-1 px-3.5 ${
    searchOpen && isMobile ? "hidden" : ""
  }`}
>
        {navigation.map((item) => {
          const Icon = item.icon;

          const activeHref =
            item.name === "New Chat" && isAuthenticated
              ? "/chat"
              : item.href;

          const active =
            pathname === activeHref ||
            (activeHref !== "/" &&
              pathname.startsWith(activeHref));

          const isNewChat = item.name === "New Chat";

          return (
            <Link
              key={item.name}
              href={
                item.name === "Chat" && isAuthenticated
                  ? "/chat"
                  : item.href
              }
              onClick={(event) => {
                if (
                  !isAuthenticated &&
                  item.name !== "Chat"
                ) {
                  event.preventDefault();
                  openAuthModal();
                  handleNavigationClose();
                  return;
                }

                handleNavigationClose();
              }}
              className={`
  relative flex h-[44px] items-center gap-3.5 rounded-xl px-3.5
  text-[14px] font-medium transition-all duration-200
  ${
    active
      ? "bg-[#EEE3D1]/[0.085] text-[#EEE3D1] shadow-[inset_2px_0_0_rgba(238,227,209,0.75)]"
      : "text-[#EEE3D1]/65 hover:bg-white/[0.045] hover:text-[#EEE3D1]"
  }
`}
            >
              <Icon
                size={22}
                strokeWidth={1.5}
                className="shrink-0"
              />

              <span className="flex-1 truncate">
                {item.name}
              </span>

              {isNewChat ? (
                <Plus
                  size={21}
                  strokeWidth={1.5}
                  className="shrink-0"
                />
              ) : (
                <ChevronRight
                  size={19}
                  strokeWidth={1.5}
                  className="shrink-0 text-[var(--muted)]"
                />
              )}
            </Link>
          );
        })}
      </nav>

      {/* =====================================================
          CONVERSATIONS
      ===================================================== */}

      <div
  className={`flex min-h-0 flex-1 flex-col border-white/[0.07] px-3.5 ${
    searchOpen && isMobile
      ? "mt-0 border-t-0 pt-[max(16px,env(safe-area-inset-top))]"
      : "mt-4 border-t pt-3"
  }`}
>
        {/* CONVERSATIONS HEADER + SEARCH / FILTER */}
        <div className="flex shrink-0 items-center justify-between gap-2 px-2">
    <div className="flex min-w-0 items-center gap-2">
    {searchOpen && isMobile && (
      <button
        type="button"
        onClick={toggleSearch}
        aria-label="Back"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] transition hover:bg-[var(--surface-hover)]"
      >
        <ChevronsLeft size={18} strokeWidth={1.5} />
      </button>
    )}

    <div className="min-w-0 truncate text-[9px] font-medium tracking-[0.22em] text-[var(--foreground)]">
      CONVERSATIONS
    </div>
  </div>

  <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={toggleSearch}
              aria-label="Search conversations"
              aria-pressed={searchOpen}
              className={`
                flex
                h-10
                w-12
                items-center
                justify-center
                rounded-lg
                text-[#EEE3D1]/55
                transition-colors
                hover:bg-white/[0.06]
                hover:text-[#EEE3D1]
                ${
                  searchOpen
                    ? "bg-[var(--surface-hover)]"
                    : "bg-[var(--surface)]"
                }
              `}
            >
              <Search
                size={19}
                strokeWidth={1.5}
              />
            </button>

            <div
              ref={filterMenuRef}
              className="relative"
            >
              <button
                type="button"
                onClick={() => setFilterOpen((open) => !open)}
                aria-label="Filter conversations"
                aria-expanded={filterOpen}
                className={`
                  relative
                  flex
                  h-10
                  w-12
                  items-center
                  justify-center
                  rounded-xl
                  border
                  border-[var(--border)]
                  text-[var(--foreground)]
                  transition
                  hover:bg-[var(--surface-hover)]
                  ${
                    filterOpen
                      ? "bg-[var(--surface-hover)]"
                      : "bg-[var(--surface)]"
                  }
                `}
              >
                <Filter
                  size={19}
                  strokeWidth={1.5}
                />

                {filterMode !== "all" && (
                  <span
                    className="
                      absolute
                      right-2
                      top-2
                      h-1.5
                      w-1.5
                      rounded-full
                      bg-[#8A0303]
                    "
                  />
                )}
              </button>

              {filterOpen && (
                <div
                  className="
                    absolute
                    right-0
                    top-full
                    z-[200]
                    mt-2
                    w-48
                    overflow-hidden
                    rounded-xl
                    border border-white/[0.08]
                    bg-[#211F1A]/95
                    p-1
                    shadow-2xl backdrop-blur-2xl
                  "
                >
                  {filterOptions.map((option) => (
                    <button
                      key={option.key}
                      type="button"
                      onClick={() => {
                        setFilterMode(option.key);
                        setFilterOpen(false);
                      }}
                      className="
                        flex
                        h-10
                        w-full
                        items-center
                        justify-between
                        rounded-lg
                        px-3
                        text-left
                        text-[13px]
                        text-[var(--foreground)]
                        transition
                        hover:bg-[var(--surface-hover)]
                      "
                    >
                      <span>{option.label}</span>

                      {filterMode === option.key && (
                        <Check
                          size={15}
                          strokeWidth={1.75}
                          className="text-[var(--muted)]"
                        />
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* SEARCH INPUT */}
        {searchOpen && (
          <div className="relative mt-3 shrink-0 px-1">
            <Search
              size={14}
              strokeWidth={1.5}
              className="
                pointer-events-none
                absolute
                left-4
                top-1/2
                -translate-y-1/2
                text-[var(--muted)]
              "
            />

            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(event) =>
                setSearchQuery(event.target.value)
              }
              onKeyDown={(event) => {
  if (event.key === "Escape") {
    setSearchQuery("");
    setSearchOpen(false);
  }

  if (event.key === "Enter") {
    event.currentTarget.blur();
  }
}}
              placeholder="Search conversations"
              aria-label="Search conversations"
              className="
                h-10
                w-full
                rounded-xl
                border border-white/[0.08]
                bg-white/[0.035]
                pl-10
                pr-10
                text-[14px]
                text-[#EEE3D1]
                outline-none
                placeholder:text-[#EEE3D1]/35
                focus:border-[#EEE3D1]/20
              "
            />

            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  searchInputRef.current?.focus();
                }}
                aria-label="Clear search"
                className="
                  absolute
                  right-3
                  top-1/2
                  flex
                  h-6
                  w-6
                  -translate-y-1/2
                  items-center
                  justify-center
                  rounded-md
                  text-[var(--muted)]
                  hover:text-[var(--foreground)]
                "
              >
                <X
                  size={15}
                  strokeWidth={1.5}
                />
              </button>
            )}
          </div>
        )}

        <div
          className="
            mt-4
            min-h-0
            flex-1
            overflow-y-auto
            overscroll-contain
            pr-1
            [scrollbar-width:none]
            [&::-webkit-scrollbar]:hidden
          "
        >
          {(
            [
              "Today",
              "Yesterday",
              "Last 7 days",
              "Older",
            ] as const
          ).map((group) => {
            const items = grouped[group];

            if (items.length === 0) {
              return null;
            }

            return (
              <div
                key={group}
                className="mb-5"
              >
                <div
                  className="
                    px-2
                    text-[13px]
                    text-[var(--muted)]
                  "
                >
                  {group}
                </div>

                <div className="mt-2 space-y-0.5">
                  {items.map(
                    (conversation) => {
                      const active =
                        pathname === "/chat" &&
                        activeConversationId ===
                          conversation.conversation_id;

                      const isPending = Boolean(
                        getPendingConversation(
                          conversation.conversation_id
                        )
                      );

                      const isCompleted =
                        isConversationCompleted(
                          conversation.conversation_id
                        );

                      return (
                        <div
                          key={conversation.conversation_id}
                          onTouchStart={() =>
                            handleConversationTouchStart(
                              conversation.conversation_id
                            )
                          }
                          onTouchEnd={handleConversationTouchEnd}
                          onTouchMove={handleConversationTouchMove}
                          onContextMenu={(event) => {
                            if (isMobile) {
                              event.preventDefault();
                            }
                          }}
                          className={`
                            group
                            relative
                            flex
                            items-center
                            rounded-xl
                            px-3
                            py-2.5 
                            text-[14px]
                            transition
                            ${
                              active
                                ? "bg-white/[0.07] text-[#EEE3D1]"
                                : "text-[#EEE3D1]/65 hover:bg-white/[0.045] hover:text-[#EEE3D1]"
                            }
                          `}
                        >
                          <Link
                            href={`/chat?conversation=${conversation.conversation_id}`}
                            onClick={async (event) => {
                              if (longPressTriggered.current) {
                                event.preventDefault();
                                event.stopPropagation();
                                longPressTriggered.current = false;
                                return;
                              }

                              if (token) {
                                try {
                                  const updatedConversation = await getConversation(
                                    conversation.conversation_id,
                                    token
                                  );

                                  setConversations((current) => [
                                    updatedConversation,
                                    ...current.filter(
                                      (item) =>
                                        item.conversation_id !==
                                        updatedConversation.conversation_id
                                    ),
                                  ]);
                                } catch (error) {
                                  console.error(
                                    "Failed to update conversation activity:",
                                    error
                                  );
                                }
                              }
                              clearCompletedConversation(
                                conversation.conversation_id
                              );

                              handleNavigationClose();
                            }}
                            className="
                              flex
                              min-w-0
                              flex-1
                              items-center
                              gap-3
                            "
                          >
                            {isPending ? (
                              <span
                                className="
                                  flex
                                  h-[19px]
                                  w-[19px]
                                  shrink-0
                                  items-center
                                  justify-center
                                  rounded-full
                                  border
                                  border-[var(--border)]
                                "
                                aria-label="IRA is working"
                              >
                                <span className="flex items-center gap-[2px]">
                                  <span className="h-[3px] w-[3px] rounded-full bg-[var(--muted)] animate-pulse" />
                                  <span className="h-[3px] w-[3px] rounded-full bg-[var(--muted)] animate-pulse [animation-delay:150ms]" />
                                  <span className="h-[3px] w-[3px] rounded-full bg-[var(--muted)] animate-pulse [animation-delay:300ms]" />
                                </span>
                              </span>
                            ) : (
                              <span className="relative flex shrink-0">
                                <MessageCircle
                                  size={19}
                                  strokeWidth={1.5}
                                />

                                {isCompleted && (
                                  <span
                                    className="
                                      absolute
                                      -right-0.5
                                      -top-0.5
                                      h-2
                                      w-2
                                      rounded-full
                                      bg-[#8A0303]
                                    "
                                    aria-label="New IRA response"
                                  />
                                )}
                              </span>
                            )}

                            <span className="truncate">
                              {conversation.title}
                            </span>
                          </Link>

                          <div className="ml-1 flex shrink-0 items-center">
                            <span
                              className="
                                mr-1
                                text-[10px]
                                text-[var(--muted)]
                              "
                            >
                              {formatConversationTime(
                                conversation.updated_at
                              )}
                            </span>

                            <button
                              type="button"
                              aria-label={`Conversation options for ${conversation.title}`}
                              onClick={(event) => {
                                event.preventDefault();
                                event.stopPropagation();

                                setConversationMenuId((current) =>
                                  current === conversation.conversation_id
                                    ? null
                                    : conversation.conversation_id
                                );
                              }}
                              className="
                                flex
                                h-8
                                w-8
                                shrink-0
                                items-center
                                justify-center
                                rounded-lg
                                text-[#EEE3D1]/45
                                opacity-0 transition-all
                                hover:bg-white/[0.08] hover:text-[#EEE3D1]
                                group-hover:opacity-100 focus:opacity-100
                              "
                            >
                              <MoreHorizontal
                                size={19}
                                strokeWidth={2}
                              />
                            </button>

                            {conversationMenuId ===
                              conversation.conversation_id && (
                              <div
                                className="
                                  absolute
                                  right-2
                                  top-full
                                  z-[100]
                                  mt-1
                                  w-32
                                  overflow-hidden
                                  rounded-xl
                                  border border-white/[0.08]
                                  bg-[#211F1A]/95
                                  shadow-[0_18px_50px_rgba(0,0,0,0.55)]
                                  backdrop-blur-2xl
                                "
                              >
                                <button
                                  type="button"
                                  onClick={(event) => {
                                    event.preventDefault();
                                    event.stopPropagation();

                                    setConversationMenuId(null);
                                    handleDeleteConversation(
                                      conversation.conversation_id
                                    );
                                  }}
                                  disabled={
                                    deletingConversationId ===
                                    conversation.conversation_id
                                  }
                                  className="
                                    flex
                                    h-9
                                    w-full
                                    items-center
                                    gap-2
                                    px-3
                                    text-left
                                    text-[12px]
                                    text-[var(--muted)]
                                    transition
                                    hover:bg-[var(--surface-hover)]
                                    hover:text-[var(--foreground)]
                                    disabled:cursor-not-allowed
                                    disabled:opacity-50
                                  "
                                >
                                  <Trash2
                                    size={14}
                                    strokeWidth={1.5}
                                  />

                                  {deletingConversationId ===
                                  conversation.conversation_id
                                    ? "Deleting..."
                                    : "Delete"}
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    }
                  )}
                </div>
              </div>
            );
          })}

          {conversations.length === 0 && (
            <p
              className="
                px-2
                py-3
                text-xs
                text-[var(--muted)]
              "
            >
              No conversations yet.
            </p>
          )}

          {conversations.length > 0 &&
            visibleConversations.length === 0 && (
              <p
                className="
                  px-2
                  py-3
                  text-xs
                  text-[var(--muted)]
                "
              >
                No matching conversations.
              </p>
            )}
        </div>
      </div>

      {/* =====================================================
          ACCOUNT
      ===================================================== */}

      <div
  ref={profileMenuRef}
  className={`relative z-20 shrink-0 px-3.5 pb-[max(12px,env(safe-area-inset-bottom))] pt-2 ${
    searchOpen ? "hidden" : ""
  }`}
>
        {/* ACCOUNT DROPDOWN */}

        {profileOpen && (
          <div
            className="
              absolute
              bottom-[calc(100%-4px)]
              left-4
              right-4
              z-[10000]
              overflow-hidden
              rounded-xl
              border
              border-[var(--border)]
              bg-[var(--surface)]
              shadow-[0_24px_70px_rgba(0,0,0,0.65)]
            "
          >
            <div
              className="
                border-b
                border-[var(--border)]
                px-4
                py-4
              "
            >
              <div className="flex items-center gap-3">
                <div
                  className="
                    flex
                    h-9
                    w-9
                    shrink-0
                    items-center
                    justify-center
                    rounded-full
                    border
                    border-[var(--border)]
                    bg-[var(--background)]
                    text-sm
                    font-medium
                  "
                >
                  {displayInitial}
                </div>

                <div className="min-w-0">
                  <p className="truncate text-[14px] font-medium">
                    {displayName}
                  </p>

                  <p className="mt-0.5 text-[12px] text-[var(--muted)]">
                    {workspaceLabel}
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-[var(--surface)] p-2">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  router.push("/profile");
                  onClose?.();
                }}
                className="flex h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-[14px] text-[#EEE3D1]/80 transition hover:bg-[#EEE3D1]/[0.07] hover:text-[#EEE3D1]"
              >
                <UserRound
                  size={17}
                  strokeWidth={1.5}
                  className="shrink-0 text-[#EEE3D1]/50"
                />

                Profile
              </button>

              <Link
                href="/settings"
                onClick={handleSettingsClick}
                className="flex h-11 items-center gap-3 rounded-xl px-3 text-[14px] text-[#EEE3D1]/80 transition hover:bg-[#EEE3D1]/[0.07] hover:text-[#EEE3D1]"
              >
                <Settings
                  size={17}
                  strokeWidth={1.5}
                  className="shrink-0 text-[#EEE3D1]/50"
                />

                Settings
              </Link>

              <Link
                href="/help"
                onClick={() => {
                  setProfileOpen(false);
                  onClose?.();
                }}
                className="flex h-11 items-center gap-3 rounded-xl px-3 text-[14px] text-[#EEE3D1]/80 transition hover:bg-[#EEE3D1]/[0.07] hover:text-[#EEE3D1]"
              >
                <CircleHelp
                  size={17}
                  strokeWidth={1.5}
                  className="shrink-0 text-[#EEE3D1]/50"
                />

                Help & Support
              </Link>

              <Link
                href="/bug-report"
                onClick={() => {
                  setProfileOpen(false);
                  onClose?.();
                }}
                className="flex h-11 items-center gap-3 rounded-xl px-3 text-[14px] text-[#EEE3D1]/80 transition hover:bg-[#EEE3D1]/[0.07] hover:text-[#EEE3D1]"
              >
                <Bug
                  size={17}
                  strokeWidth={1.5}
                  className="shrink-0 text-[#EEE3D1]/50"
                />

                Bug Report
              </Link>

              <Link
                href="/about"
                onClick={() => {
                  setProfileOpen(false);
                  onClose?.();
                }}
                className="flex h-11 items-center gap-3 rounded-xl px-3 text-[14px] text-[#EEE3D1]/80 transition hover:bg-[#EEE3D1]/[0.07] hover:text-[#EEE3D1]"
              >
                <Info
                  size={17}
                  strokeWidth={1.5}
                  className="shrink-0 text-[#EEE3D1]/50"
                />

                About IRABRAIN
              </Link>

              <div className="my-1 border-t border-[#EEE3D1]/10" />

              <button
                type="button"
                onClick={openSignOutDialog}
                className="flex h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-[14px] text-[#EEE3D1]/70 transition-colors hover:bg-[#180909] hover:text-[#EEE3D1]"
              >
                <LogOut size={18} className="text-[#8A0303]" />

                <span className="text-[#8A0303]">Sign out</span>
              </button>
            </div>
          </div>
        )}

        {/* PROFILE BUTTON */}

        <button
          type="button"
          onClick={() => {
            if (!isAuthenticated) {
              setProfileOpen(false);
              openAuthModal();
              onClose?.();
              return;
            }

            setProfileOpen((open) => !open);
          }}
          aria-label="Open account menu"
          aria-expanded={profileOpen}
          className="flex w-full items-center gap-3 border-t border-[#EEE3D1]/[0.08] bg-transparent px-1.5 py-3 text-left transition hover:bg-white/[0.025]"
        >
          {/* AVATAR */}

          <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#EEE3D1]/20 bg-gradient-to-br from-[#38342B] via-[#211F1A] to-[#11100E] text-sm font-semibold text-[#EEE3D1] shadow-[0_0_12px_rgba(238,227,209,0.12)]">
  {displayInitial}
</div>

          {/* IDENTITY */}

          <div className="min-w-0 flex-1">
            <p
              className="truncate text-[14px] font-medium leading-tight text-[#EEE3D1]/90"
            >
              {displayName}
            </p>

            <p
              className="mt-1 text-[12px] leading-tight text-[#EEE3D1]/55"
            >
              {workspaceLabel}
            </p>
          </div>

          <ChevronRight size={15} strokeWidth={1.5} className="shrink-0 text-[#EEE3D1]/35" />
        </button>
      </div>

      {signOutDialogOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="
              fixed
              inset-0
              z-[500]
              flex
              items-center
              justify-center
              bg-black/60
              px-5
              backdrop-blur-sm
            "
          >
            <div
              className="
                w-full
                max-w-md
                overflow-hidden
                rounded-2xl
                border
                border-[var(--border)]
                bg-[var(--surface)]
                shadow-[0_24px_80px_rgba(0,0,0,0.65)]
              "
            >
              <div className="px-6 pt-6">
                <h2
                  className="
                    text-lg
                    font-medium
                    text-[var(--foreground)]
                  "
                >
                  Before you go
                </h2>

                <p
                  className="
                    mt-2
                    text-sm
                    leading-6
                    text-[var(--muted)]
                  "
                >
                  What made you want to sign out of
                  your IRABRAIN?
                </p>
              </div>

              <div className="px-6 pt-5">
                <textarea
                  value={signOutReason}
                  onChange={(event) =>
                    setSignOutReason(event.target.value)
                  }
                  placeholder="Tell us what you think..."
                  rows={4}
                  className="
                    w-full
                    resize-none
                    rounded-xl
                    border
                    border-[var(--border)]
                    bg-[var(--background)]
                    px-4
                    py-3
                    text-sm
                    text-[var(--foreground)]
                    outline-none
                    placeholder:text-[var(--muted)]
                    focus:border-[var(--accent)]
                  "
                />
              </div>

              <div className="flex items-center justify-end gap-3 px-6 py-5">
                <button
                  type="button"
                  onClick={cancelSignOut}
                  className="
                    rounded-lg
                    px-4
                    py-2.5
                    text-sm
                    text-[var(--muted)]
                    transition
                    hover:bg-[var(--surface-soft)]
                    hover:text-[var(--foreground)]
                  "
                >
                  Cancel
                </button>

                {signOutReason.trim().length > 0 && (
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="
                      rounded-lg
                      border
                      border-[#8A0303]
                      bg-[#180909]
                      px-4
                      py-2.5
                      text-sm
                      text-[#EEE3D1]
                      transition-colors
                      hover:bg-[#260B0B]
                      hover:border-[#A10A0A]
                      focus-visible:outline-none
                      focus-visible:ring-1
                      focus-visible:ring-[#8A0303]
                    "
                  >
                    Sign out
                  </button>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </aside>
  );
}