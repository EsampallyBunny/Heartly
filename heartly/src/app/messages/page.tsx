"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { useSearchParams } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { createClient } from "@/lib/supabase/client";
import { useHeartlyCalls } from "@/components/call-provider";
import { CallHistory } from "@/components/call-history";

import {
  MessageCircle,
  Send,
  MoreHorizontal,
  Smile,
  Check,
  CheckCheck,
  Phone,
  Video,
  Search,
  X,
} from "lucide-react";

type MatchProfile = {
  match_id: string;
  profile_id: string;
  heartly_id: string;
  full_name: string;
  age: number;
  city: string;
  bio: string;
  avatar_url: string;
};

type ChatMessage = {
  id: string;
  match_id: string;
  sender_id: string;
  content: string;
  is_read: boolean | null;
  read_at: string | null;
  is_deleted: boolean;
  created_at: string;
};

type MessageReaction = {
  id: string;
  message_id: string;
  user_id: string;
  emoji: string;
};

const EMOJIS = ["❤️", "😂", "😍", "😮", "😢", "👍"];

const MESSAGE_FIELDS =
  "id, match_id, sender_id, content, is_read, read_at, is_deleted, created_at";

function relativeTime(value: string) {
  const timestamp = Date.parse(value);

  if (!Number.isFinite(timestamp)) return "";

  const seconds = Math.max(
    0,
    Math.floor((Date.now() - timestamp) / 1000)
  );

  if (seconds < 60) return "just now";

  if (seconds < 3600) {
    const minutes = Math.floor(seconds / 60);

    return `${minutes} ${
      minutes === 1 ? "minute" : "minutes"
    } ago`;
  }

  if (seconds < 86400) {
    const hours = Math.floor(seconds / 3600);

    return `${hours} ${
      hours === 1 ? "hour" : "hours"
    } ago`;
  }

  const days = Math.floor(seconds / 86400);

  if (days < 30) {
    return `${days} ${
      days === 1 ? "day" : "days"
    } ago`;
  }

  const months = Math.floor(days / 30);

  if (months < 12) {
    return `${months} ${
      months === 1 ? "month" : "months"
    } ago`;
  }

  const years = Math.floor(days / 365);

  return `${years} ${
    years === 1 ? "year" : "years"
  } ago`;
}

function formatTime(value: string) {
  return new Date(value).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function profileImage(
  url: string | null | undefined,
  name: string
) {
  if (url) {
    return (
      <img
        src={url}
        alt={name}
        style={{
          width: 46,
          height: 46,
          borderRadius: "50%",
          objectFit: "cover",
          flexShrink: 0,
        }}
      />
    );
  }

  return (
    <div
      style={{
        width: 46,
        height: 46,
        borderRadius: "50%",
        background: "#e7eee9",
        display: "grid",
        placeItems: "center",
        flexShrink: 0,
      }}
    >
      {name?.charAt(0) || "H"}
    </div>
  );
}

const menuButtonStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 8,
  width: "100%",
  padding: "9px 10px",
  border: 0,
  borderRadius: 7,
  background: "transparent",
  color: "#25332b",
  textAlign: "left",
  fontSize: 12,
  cursor: "pointer",
};

const iconCallButtonStyle: React.CSSProperties = {
  width: 40,
  height: 40,
  border: "1px solid #dce4de",
  borderRadius: "50%",
  background: "#f0f5f1",
  color: "#315b48",
  display: "grid",
  placeItems: "center",
  cursor: "pointer",
};

function MessagesContent() {
  const supabase = useMemo(() => createClient(), []);

  const searchParams = useSearchParams();
  const requestedUser = searchParams.get("user");

  const { startCall, busy, activeCall } =
    useHeartlyCalls();

  const [showCallHistory, setShowCallHistory] =
    useState(false);

  const [matches, setMatches] =
    useState<MatchProfile[]>([]);

  const [conversationSearch, setConversationSearch] =
    useState("");

  const [lastActivity, setLastActivity] =
    useState<Record<string, number>>({});

  const [selected, setSelected] =
    useState<MatchProfile | null>(null);

  const [messages, setMessages] =
    useState<ChatMessage[]>([]);

  const [reactions, setReactions] =
    useState<MessageReaction[]>([]);

  const [userId, setUserId] = useState("");
  const [messageText, setMessageText] = useState("");

  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [chatLoading, setChatLoading] = useState(false);
  const [error, setError] = useState("");

  const [menuMessageId, setMenuMessageId] =
    useState<string | null>(null);

  const [reactionMessageId, setReactionMessageId] =
    useState<string | null>(null);

  const [busyMessageId, setBusyMessageId] =
    useState<string | null>(null);

  const [mobileChatOpen, setMobileChatOpen] =
    useState(false);

  const [, setClock] = useState(0);

  const bottomRef = useRef<HTMLDivElement>(null);
  const selectedIdRef = useRef<string | null>(null);

  const callDisabled = busy || !!activeCall;

  useEffect(() => {
    selectedIdRef.current = selected?.match_id ?? null;
  }, [selected?.match_id]);

  // Refresh relative timestamps.

  useEffect(() => {
    const timer = window.setInterval(() => {
      setClock((value) => value + 1);
    }, 30000);

    return () => window.clearInterval(timer);
  }, []);

  const recordActivity = useCallback(
    (matchId: string, createdAt: string) => {
      const time = Date.parse(createdAt);

      if (!Number.isFinite(time)) return;

      setLastActivity((previous) => {
        if ((previous[matchId] ?? 0) >= time) {
          return previous;
        }

        return {
          ...previous,
          [matchId]: time,
        };
      });
    },
    []
  );

  const orderedMatches = useMemo(
    () =>
      [...matches].sort(
        (a, b) =>
          (lastActivity[b.match_id] ?? 0) -
          (lastActivity[a.match_id] ?? 0)
      ),
    [matches, lastActivity]
  );

  const filteredMatches = useMemo(() => {
    const normalize = (
      value: string | null | undefined
    ) =>
      (value ?? "")
        .trim()
        .toLowerCase()
        .replace(/^@+/, "");

    const term = normalize(conversationSearch);

    return orderedMatches.filter(
      (profile) =>
        !term ||
        normalize(profile.full_name).includes(term) ||
        normalize(profile.heartly_id).includes(term)
    );
  }, [orderedMatches, conversationSearch]);

  // Load current user's matches.

  const loadMatches = useCallback(async () => {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      setError("Please log in to view your messages.");
      setLoading(false);
      return;
    }

    setUserId(user.id);

    const { data, error: matchError } =
      await supabase.rpc("get_my_matches");

    if (matchError) {
      setError(matchError.message);
      setLoading(false);
      return;
    }

    const list = (data ?? []) as MatchProfile[];

    setMatches(list);

    setSelected((current) => {
      if (requestedUser) {
        const requested = list.find(
          (item) =>
            item.profile_id === requestedUser ||
            item.match_id === requestedUser
        );

        if (requested) return requested;
      }

      if (current) {
        const stillExists = list.find(
          (item) => item.match_id === current.match_id
        );

        if (stillExists) return stillExists;
      }

      return list[0] ?? null;
    });

    setLoading(false);
  }, [supabase, requestedUser]);

  useEffect(() => {
    void loadMatches();
  }, [loadMatches]);

  // Listen for activity across all conversations.

  useEffect(() => {
    if (!userId || matches.length === 0) return;

    let cancelled = false;

    const matchIds = new Set(
      matches.map((match) => match.match_id)
    );

    const refreshActivity = async () => {
      await Promise.all(
        [...matchIds].map(async (matchId) => {
          const { data, error: activityError } =
            await supabase
              .from("messages")
              .select("created_at")
              .eq("match_id", matchId)
              .order("created_at", {
                ascending: false,
              })
              .limit(1)
              .maybeSingle();

          if (cancelled) return;

          if (activityError) {
            console.error(
              "Could not load conversation activity:",
              activityError.message
            );
          } else if (data?.created_at) {
            recordActivity(matchId, data.created_at);
          }
        })
      );
    };

    const channel = supabase
      .channel(`heartly-conversation-order-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
        },
        (payload) => {
          const message = payload.new as ChatMessage;

          if (matchIds.has(message.match_id)) {
            recordActivity(
              message.match_id,
              message.created_at
            );
          }
        }
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          void refreshActivity();
        }
      });

    return () => {
      cancelled = true;
      void supabase.removeChannel(channel);
    };
  }, [supabase, userId, matches, recordActivity]);

  // Load messages and reactions.

  const loadMessages = useCallback(
    async (matchId: string) => {
      setChatLoading(true);
      setError("");

      const { data, error: messageError } =
        await supabase
          .from("messages")
          .select(MESSAGE_FIELDS)
          .eq("match_id", matchId)
          .order("created_at", {
            ascending: true,
          });

      if (selectedIdRef.current !== matchId) return;

      if (messageError) {
        setError(messageError.message);
        setChatLoading(false);
        return;
      }

      const allMessages = (data ?? []) as ChatMessage[];

      const { data: hiddenData, error: hiddenError } =
        await supabase
          .from("message_hidden")
          .select("message_id")
          .eq("user_id", userId);

      if (selectedIdRef.current !== matchId) return;

      if (hiddenError) {
        setError(hiddenError.message);
        setChatLoading(false);
        return;
      }

      const hiddenIds = new Set(
        (hiddenData ?? []).map(
          (item) => item.message_id as string
        )
      );

      const visibleMessages = allMessages.filter(
        (message) => !hiddenIds.has(message.id)
      );

      setMessages(visibleMessages);

      if (visibleMessages.length > 0) {
        const ids = visibleMessages.map(
          (message) => message.id
        );

        const { data: reactionData, error: reactionError } =
          await supabase
            .from("message_reactions")
            .select("id, message_id, user_id, emoji")
            .in("message_id", ids);

        if (selectedIdRef.current !== matchId) return;

        if (reactionError) {
          console.error(
            "Could not load reactions:",
            reactionError.message
          );
        } else {
          setReactions(
            (reactionData ?? []) as MessageReaction[]
          );
        }
      } else {
        setReactions([]);
      }

      const { error: readError } = await supabase.rpc(
        "mark_heartly_messages_read",
        {
          p_match_id: matchId,
        }
      );

      if (readError) {
        console.error(
          "Could not mark messages as read:",
          readError.message
        );
      }

      if (selectedIdRef.current === matchId) {
        setChatLoading(false);
      }
    },
    [supabase, userId]
  );

  // Subscribe to selected conversation.

  useEffect(() => {
    if (!selected || !userId) {
      setMessages([]);
      setReactions([]);
      return;
    }

    const matchId = selected.match_id;

    setMessages([]);
    setReactions([]);
    setMenuMessageId(null);
    setReactionMessageId(null);

    void loadMessages(matchId);

    const channel = supabase
      .channel(`heartly-chat-${matchId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "messages",
          filter: `match_id=eq.${matchId}`,
        },
        async (payload) => {
          if (selectedIdRef.current !== matchId) return;

          if (payload.eventType === "INSERT") {
            const incoming = payload.new as ChatMessage;

            setMessages((previous) => {
              if (
                previous.some(
                  (item) => item.id === incoming.id
                )
              ) {
                return previous;
              }

              return [...previous, incoming];
            });

            recordActivity(
              incoming.match_id,
              incoming.created_at
            );

            if (incoming.sender_id !== userId) {
              await supabase.rpc(
                "mark_heartly_messages_read",
                {
                  p_match_id: matchId,
                }
              );
            }
          }

          if (payload.eventType === "UPDATE") {
            const updated = payload.new as ChatMessage;

            setMessages((previous) =>
              previous.map((item) =>
                item.id === updated.id ? updated : item
              )
            );
          }
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "message_reactions",
        },
        () => {
          if (selectedIdRef.current === matchId) {
            void loadMessages(matchId);
          }
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [
    selected?.match_id,
    userId,
    supabase,
    loadMessages,
    recordActivity,
  ]);

  // Scroll to latest message.

  useEffect(() => {
    const container = bottomRef.current?.parentElement;

    if (container) {
      container.scrollTop = container.scrollHeight;
    }
  }, [messages]);

  // Send message.

  async function sendMessage(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (
      !selected ||
      !userId ||
      !messageText.trim() ||
      sending
    ) {
      return;
    }

    const content = messageText.trim();
    const matchId = selected.match_id;

    setSending(true);
    setError("");

    const { data, error: sendError } = await supabase
      .from("messages")
      .insert({
        match_id: matchId,
        sender_id: userId,
        content,
        is_read: false,
      })
      .select(MESSAGE_FIELDS)
      .single();

    if (sendError) {
      setError(sendError.message);
    } else if (data) {
      const sentMessage = data as ChatMessage;

      recordActivity(
        sentMessage.match_id,
        sentMessage.created_at
      );

      if (selectedIdRef.current === matchId) {
        setMessages((previous) => {
          if (
            previous.some(
              (item) => item.id === sentMessage.id
            )
          ) {
            return previous;
          }

          return [...previous, sentMessage];
        });
      }

      setMessageText("");
    }

    setSending(false);
  }

  // Unsend message for everyone.

  async function unsendMessage(message: ChatMessage) {
    if (busyMessageId) return;

    const confirmed = window.confirm(
      "Unsend this message for everyone? It will be replaced with an unsent notice."
    );

    if (!confirmed) return;

    setBusyMessageId(message.id);
    setMenuMessageId(null);
    setError("");

    const { data, error: unsendError } =
      await supabase.rpc("unsend_heartly_message", {
        p_message_id: message.id,
      });

    if (unsendError) {
      setError(unsendError.message);
    } else if (data !== false) {
      setMessages((previous) =>
        previous.map((item) =>
          item.id === message.id
            ? {
                ...item,
                content: "This message was unsent",
                is_deleted: true,
              }
            : item
        )
      );

      setReactions((previous) =>
        previous.filter(
          (reaction) =>
            reaction.message_id !== message.id
        )
      );
    } else {
      setError("This message could not be unsent.");
    }

    setBusyMessageId(null);
  }

  // Delete message for current user only.

  async function deleteForMe(message: ChatMessage) {
    if (busyMessageId || !userId) return;

    setBusyMessageId(message.id);
    setMenuMessageId(null);
    setError("");

    const { error: deleteError } = await supabase
      .from("message_hidden")
      .insert({
        message_id: message.id,
        user_id: userId,
      });

    if (deleteError && deleteError.code !== "23505") {
      setError(deleteError.message);
    } else {
      setMessages((previous) =>
        previous.filter(
          (item) => item.id !== message.id
        )
      );

      setReactions((previous) =>
        previous.filter(
          (reaction) =>
            reaction.message_id !== message.id
        )
      );
    }

    setBusyMessageId(null);
  }

  // Add or remove reaction.

  async function toggleReaction(
    messageId: string,
    emoji: string
  ) {
    if (busyMessageId || !userId) return;

    setBusyMessageId(messageId);
    setError("");

    const existing = reactions.find(
      (reaction) =>
        reaction.message_id === messageId &&
        reaction.user_id === userId
    );

    if (existing?.emoji === emoji) {
      const { error: removeError } = await supabase
        .from("message_reactions")
        .delete()
        .eq("id", existing.id)
        .eq("user_id", userId);

      if (removeError) {
        setError(removeError.message);
      } else {
        setReactions((previous) =>
          previous.filter(
            (reaction) => reaction.id !== existing.id
          )
        );
      }
    } else {
      const { data, error: reactionError } =
        await supabase
          .from("message_reactions")
          .upsert(
            {
              message_id: messageId,
              user_id: userId,
              emoji,
            },
            {
              onConflict: "message_id,user_id",
            }
          )
          .select("id, message_id, user_id, emoji")
          .single();

      if (reactionError) {
        setError(reactionError.message);
      } else if (data) {
        setReactions((previous) => [
          ...previous.filter(
            (reaction) =>
              !(
                reaction.message_id === messageId &&
                reaction.user_id === userId
              )
          ),
          data as MessageReaction,
        ]);
      }
    }

    setReactionMessageId(null);
    setBusyMessageId(null);
  }

  function renderReactions(messageId: string) {
    const messageReactions = reactions.filter(
      (reaction) => reaction.message_id === messageId
    );

    if (messageReactions.length === 0) return null;

    const grouped = EMOJIS.map((emoji) => ({
      emoji,
      count: messageReactions.filter(
        (reaction) => reaction.emoji === emoji
      ).length,
      mine: messageReactions.some(
        (reaction) =>
          reaction.emoji === emoji &&
          reaction.user_id === userId
      ),
    })).filter((item) => item.count > 0);

    return (
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 5,
          marginTop: 7,
        }}
      >
        {grouped.map((item) => (
          <button
            type="button"
            key={item.emoji}
            onClick={() =>
              void toggleReaction(messageId, item.emoji)
            }
            style={{
              border: item.mine
                ? "1px solid #315b48"
                : "1px solid #dce4de",
              borderRadius: 18,
              padding: "3px 8px",
              background: item.mine ? "#e7f0e9" : "#fff",
              cursor: "pointer",
              fontSize: 12,
            }}
          >
            {item.emoji} {item.count}
          </button>
        ))}
      </div>
    );
  }

  return (
    <AppShell active="Messages">
      <div className="page-heading">
        <div>
          <div className="eyebrow-text">SAY HELLO</div>
          <h1>Messages</h1>
          <p>Good conversations, at your own pace.</p>
        </div>

        <button
          type="button"
          onClick={() => {
            setShowCallHistory((previous) => !previous);
            setMobileChatOpen(false);
          }}
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            padding: "10px 18px",
            border: "1px solid #dce4de",
            borderRadius: 12,
            background: "#315b48",
            color: "#ffffff",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          <Phone size={18} />

          {showCallHistory
            ? "Back to Messages"
            : "Call History"}
        </button>
      </div>

      {error && (
        <div
          role="alert"
          style={{
            padding: "12px 16px",
            marginBottom: 14,
            borderRadius: 12,
            background: "#fff0f0",
            color: "#a52b2b",
            fontSize: 14,
          }}
        >
          {error}
        </div>
      )}

      {showCallHistory ? (
        <CallHistory />
      ) : (
        <div
          className={`message-panel${
            mobileChatOpen ? " mobile-chat-open" : ""
          }`}
        >
          <div className="message-list">
            <h3>Conversations</h3>

            <div
              className="conversation-search"
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "10px 12px",
                margin: "12px 0",
                borderRadius: 14,
                border: "1px solid var(--line, #dce4de)",
                background: "var(--cream, #f0f3ef)",
                color: "var(--ink, #25332b)",
              }}
            >
              <Search size={18} style={{ flexShrink: 0 }} />

              <input
                type="search"
                aria-label="Search conversations by name or Heartly ID"
                placeholder="Search conversations..."
                value={conversationSearch}
                onChange={(event) =>
                  setConversationSearch(event.target.value)
                }
                style={{
                  width: "100%",
                  minWidth: 0,
                  border: 0,
                  outline: "none",
                  background: "transparent",
                  color: "inherit",
                  fontSize: 16,
                }}
              />

              {conversationSearch && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setConversationSearch("")}
                  style={{
                    border: 0,
                    background: "transparent",
                    color: "inherit",
                    cursor: "pointer",
                    display: "flex",
                  }}
                >
                  <X size={18} />
                </button>
              )}
            </div>

            {loading ? (
              <div className="message-person">
                Loading conversations...
              </div>
            ) : filteredMatches.length === 0 ? (
              <div className="message-person">
                {conversationSearch.trim()
                  ? "No matching conversations."
                  : "No conversations yet."}

                <small>
                  {conversationSearch.trim()
                    ? "Try another name or Heartly ID."
                    : "Match with someone to start chatting."}
                </small>
              </div>
            ) : (
              filteredMatches.map((profile) => (
                <button
                  type="button"
                  key={profile.match_id}
                  onClick={() => {
                    setSelected(profile);
                    setMobileChatOpen(true);
                    setMessageText("");
                  }}
                  className="message-person"
                  style={{
                    width: "100%",
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    textAlign: "left",
                    cursor: "pointer",
                    border:
                      selected?.match_id === profile.match_id
                        ? "1px solid #315b48"
                        : "1px solid transparent",
                    background:
                      selected?.match_id === profile.match_id
                        ? "#f0f5f1"
                        : "transparent",
                  }}
                >
                  {profileImage(
                    profile.avatar_url,
                    profile.full_name
                  )}

                  <span style={{ minWidth: 0 }}>
                    <strong>{profile.full_name}</strong>
                    <small>{profile.city}</small>
                  </span>
                </button>
              ))
            )}
          </div>

          <div
            className="chat-empty"
            style={{
              display: "flex",
              flexDirection: "column",
            }}
          >
            {!selected ? (
              <div>
                <MessageCircle size={30} />
                <h3>A little hello goes a long way</h3>
                <p>Match with someone to start chatting.</p>
              </div>
            ) : (
              <>
                <div
                  className="chat-header"
                  style={{
                    width: "100%",
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    padding: "12px 16px",
                    borderBottom: "1px solid #e8ece9",
                  }}
                >
                  <button
                    type="button"
                    className="chat-mobile-back"
                    aria-label="Back to conversations"
                    onClick={() => setMobileChatOpen(false)}
                  >
                    ←
                  </button>

                  {profileImage(
                    selected.avatar_url,
                    selected.full_name
                  )}

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <strong>{selected.full_name}</strong>

                    <small style={{ display: "block" }}>
                      {selected.heartly_id}
                    </small>
                  </div>

                  {/* Audio call */}

                  <button
                    type="button"
                    disabled={callDisabled}
                    title="Audio call"
                    aria-label="Start audio call"
                    onClick={() =>
                      void startCall({
                        matchId: selected.match_id,
                        type: "audio",
                        personName: selected.full_name,
                      })
                    }
                    style={{
                      ...iconCallButtonStyle,
                      opacity: callDisabled ? 0.5 : 1,
                      cursor: callDisabled
                        ? "not-allowed"
                        : "pointer",
                    }}
                  >
                    <Phone size={19} />
                  </button>

                  {/* Video call */}

                  <button
                    type="button"
                    disabled={callDisabled}
                    title="Video call"
                    aria-label="Start video call"
                    onClick={() =>
                      void startCall({
                        matchId: selected.match_id,
                        type: "video",
                        personName: selected.full_name,
                      })
                    }
                    style={{
                      ...iconCallButtonStyle,
                      opacity: callDisabled ? 0.5 : 1,
                      cursor: callDisabled
                        ? "not-allowed"
                        : "pointer",
                    }}
                  >
                    <Video size={20} />
                  </button>
                </div>

                <div
                  className="chat-messages"
                  style={{
                    flex: 1,
                    width: "100%",
                    overflowY: "auto",
                    padding: 18,
                    display: "flex",
                    flexDirection: "column",
                    gap: 10,
                  }}
                >
                  {chatLoading ? (
                    <p>Loading messages...</p>
                  ) : messages.length === 0 ? (
                    <div
                      style={{
                        margin: "auto",
                        textAlign: "center",
                      }}
                    >
                      <MessageCircle size={30} />
                      <h3>Say hello to {selected.full_name}</h3>
                      <p>Start your conversation here.</p>
                    </div>
                  ) : (
                    messages.map((message) => {
                      const mine =
                        message.sender_id === userId;

                      return (
                        <div
                          key={message.id}
                          style={{
                            alignSelf: mine
                              ? "flex-end"
                              : "flex-start",
                            maxWidth: "85%",
                            position: "relative",
                          }}
                        >
                          <div
                            style={{
                              padding: "10px 12px",
                              borderRadius: 16,
                              background: mine
                                ? "#315b48"
                                : "#edf1ee",
                              color: mine
                                ? "#fff"
                                : "#25332b",
                              overflowWrap: "anywhere",
                              minWidth: 90,
                            }}
                          >
                            <div
                              style={{
                                display: "flex",
                                alignItems: "flex-start",
                                gap: 8,
                              }}
                            >
                              <div
                                style={{
                                  flex: 1,
                                  whiteSpace: "pre-wrap",
                                  fontStyle: message.is_deleted
                                    ? "italic"
                                    : "normal",
                                  opacity: message.is_deleted
                                    ? 0.75
                                    : 1,
                                }}
                              >
                                {message.is_deleted
                                  ? "This message was unsent"
                                  : message.content}
                              </div>

                              {!message.is_deleted && (
                                <button
                                  type="button"
                                  aria-label="Message options"
                                  onClick={() =>
                                    setMenuMessageId((current) =>
                                      current === message.id
                                        ? null
                                        : message.id
                                    )
                                  }
                                  style={{
                                    border: 0,
                                    padding: 2,
                                    background: "transparent",
                                    color: "inherit",
                                    cursor: "pointer",
                                    opacity: 0.75,
                                  }}
                                >
                                  <MoreHorizontal size={17} />
                                </button>
                              )}
                            </div>

                            <small
                              style={{
                                display: "flex",
                                justifyContent: "flex-end",
                                alignItems: "center",
                                gap: 4,
                                marginTop: 5,
                                opacity: 0.75,
                                fontSize: 10,
                              }}
                            >
                              {formatTime(message.created_at)}

                              {mine &&
                                !message.is_deleted &&
                                (message.read_at ? (
                                  <span
                                    title={`Seen ${relativeTime(
                                      message.read_at
                                    )}`}
                                    style={{
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: 3,
                                    }}
                                  >
                                    <CheckCheck size={14} />
                                    Seen {relativeTime(
                                      message.read_at
                                    )}
                                  </span>
                                ) : message.is_read ? (
                                  <>
                                    <CheckCheck size={13} />
                                    Read
                                  </>
                                ) : (
                                  <>
                                    <Check size={13} />
                                    Sent
                                  </>
                                ))}
                            </small>
                          </div>

                          {!message.is_deleted &&
                            renderReactions(message.id)}

                          {menuMessageId === message.id && (
                            <div
                              style={{
                                position: "absolute",
                                zIndex: 5,
                                top: 0,
                                right: mine ? 0 : "auto",
                                left: mine ? "auto" : 0,
                                transform: "translateY(-100%)",
                                minWidth: 165,
                                padding: 6,
                                borderRadius: 12,
                                background: "#fff",
                                boxShadow:
                                  "0 5px 24px rgba(0,0,0,.15)",
                                border: "1px solid #e8ece9",
                              }}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setMenuMessageId(null);
                                  setReactionMessageId(
                                    message.id
                                  );
                                }}
                                style={menuButtonStyle}
                              >
                                <Smile size={15} /> React
                              </button>

                              {mine && (
                                <button
                                  type="button"
                                  disabled={
                                    busyMessageId === message.id
                                  }
                                  onClick={() =>
                                    void unsendMessage(message)
                                  }
                                  style={menuButtonStyle}
                                >
                                  Unsend for everyone
                                </button>
                              )}

                              <button
                                type="button"
                                disabled={
                                  busyMessageId === message.id
                                }
                                onClick={() =>
                                  void deleteForMe(message)
                                }
                                style={menuButtonStyle}
                              >
                                Delete for me
                              </button>
                            </div>
                          )}

                          {reactionMessageId === message.id && (
                            <div
                              style={{
                                display: "flex",
                                gap: 5,
                                padding: 7,
                                marginTop: 5,
                                borderRadius: 20,
                                background: "#fff",
                                border: "1px solid #e8ece9",
                                boxShadow:
                                  "0 3px 12px rgba(0,0,0,.08)",
                              }}
                            >
                              {EMOJIS.map((emoji) => (
                                <button
                                  type="button"
                                  key={emoji}
                                  onClick={() =>
                                    void toggleReaction(
                                      message.id,
                                      emoji
                                    )
                                  }
                                  style={{
                                    border: 0,
                                    background: "transparent",
                                    fontSize: 20,
                                    cursor: "pointer",
                                  }}
                                >
                                  {emoji}
                                </button>
                              ))}

                              <button
                                type="button"
                                aria-label="Close reactions"
                                onClick={() =>
                                  setReactionMessageId(null)
                                }
                                style={{
                                  border: 0,
                                  background: "transparent",
                                  cursor: "pointer",
                                  color: "#777",
                                }}
                              >
                                ×
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}

                  <div ref={bottomRef} />
                </div>

                <form
                  className="chat-composer"
                  onSubmit={sendMessage}
                  style={{
                    width: "100%",
                    display: "flex",
                    gap: 10,
                    padding: 14,
                    borderTop: "1px solid #e8ece9",
                  }}
                >
                  <input
                    value={messageText}
                    onChange={(event) =>
                      setMessageText(event.target.value)
                    }
                    placeholder="Write a message..."
                    maxLength={5000}
                    disabled={sending}
                    style={{
                      flex: 1,
                      minWidth: 0,
                      padding: "12px 15px",
                      border: "1px solid #dce4de",
                      borderRadius: 24,
                      outline: "none",
                    }}
                  />

                  <button
                    type="submit"
                    disabled={sending || !messageText.trim()}
                    aria-label="Send message"
                    style={{
                      width: 46,
                      height: 46,
                      border: 0,
                      borderRadius: "50%",
                      background: "#315b48",
                      color: "white",
                      display: "grid",
                      placeItems: "center",
                      cursor: "pointer",
                      opacity:
                        sending || !messageText.trim()
                          ? 0.5
                          : 1,
                    }}
                  >
                    <Send size={18} />
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
}

export default function MessagesPage() {
  return (
    <Suspense
      fallback={
        <AppShell active="Messages">
          <div className="page-heading">
            <h1>Loading messages...</h1>
          </div>
        </AppShell>
      }
    >
      <MessagesContent />
    </Suspense>
  );
}