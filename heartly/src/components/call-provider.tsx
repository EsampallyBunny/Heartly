"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { createClient } from "@/lib/supabase/client";
import { HeartlyCall } from "@/components/heartly-call";
import { Phone, PhoneOff, Video } from "lucide-react";

type CallType = "audio" | "video";

type CallStatus =
  | "ringing"
  | "accepted"
  | "declined"
  | "cancelled"
  | "ended"
  | "missed";

type CallRow = {
  id: string;
  match_id: string;
  caller_id: string;
  receiver_id: string;
  call_type: CallType;
  status: CallStatus;
  created_at: string;
  answered_at: string | null;
  ended_at: string | null;
};

type IncomingCall = {
  id: string;
  callerName: string;
  type: CallType;
  createdAt: string;
};

type ActiveCall = {
  id: string;
  type: CallType;
  status: "ringing" | "accepted";
  token: string;
  serverUrl: string;
  personName: string;
  answeredAt: string | null;
};

type StartCallParams = {
  matchId: string;
  type: CallType;
  personName?: string;
};

type CallContextType = {
  startCall: (params: StartCallParams) => Promise<void>;
  endCall: () => Promise<void>;
  activeCall: ActiveCall | null;
  busy: boolean;
  isCalling: boolean;
};

const CallContext = createContext<CallContextType | null>(null);

const RING_TIMEOUT = 30000;

export function useHeartlyCalls() {
  const context = useContext(CallContext);

  if (!context) {
    throw new Error(
      "useHeartlyCalls must be used inside CallProvider"
    );
  }

  return context;
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;

  if (typeof error === "string") return error;

  if (error && typeof error === "object") {
    const err = error as {
      message?: string;
      details?: string;
      hint?: string;
      code?: string;
      error?: string;
    };

    return (
      [
        err.message,
        err.error,
        err.details,
        err.hint,
        err.code,
      ]
        .filter(Boolean)
        .join(" | ") || JSON.stringify(error)
    );
  }

  return "Unknown call error";
}

function extractCallId(data: unknown): string | null {
  if (typeof data === "string") return data;

  if (Array.isArray(data)) {
    return extractCallId(data[0]);
  }

  if (data && typeof data === "object") {
    const result = data as Record<string, unknown>;

    const id =
      result.call_id ??
      result.id ??
      result.start_heartly_call;

    return typeof id === "string" ? id : null;
  }

  return null;
}

export function CallProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = useMemo(() => createClient(), []);

  const [incoming, setIncoming] =
    useState<IncomingCall | null>(null);

  const [active, setActive] =
    useState<ActiveCall | null>(null);

  const [minimized, setMinimized] = useState(false);
  const [busy, setBusy] = useState(false);

  const [userId, setUserId] =
    useState<string | null>(null);

  const activeRef = useRef<ActiveCall | null>(null);
  const incomingRef = useRef<IncomingCall | null>(null);
  const busyRef = useRef(false);

  const updateActive = useCallback(
    (value: ActiveCall | null) => {
      activeRef.current = value;
      setActive(value);
    },
    []
  );

  const updateIncoming = useCallback(
    (value: IncomingCall | null) => {
      incomingRef.current = value;
      setIncoming(value);
    },
    []
  );

  const updateBusy = useCallback((value: boolean) => {
    busyRef.current = value;
    setBusy(value);
  }, []);

  // Authentication

  useEffect(() => {
    let mounted = true;

    async function getUser() {
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();

      if (error) {
        console.error(
          "Authentication error:",
          getErrorMessage(error)
        );
      }

      if (mounted) {
        setUserId(user?.id ?? null);
      }
    }

    void getUser();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (!mounted) return;

        setUserId(session?.user?.id ?? null);

        if (!session) {
          updateActive(null);
          updateIncoming(null);
          setMinimized(false);
        }
      }
    );

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [supabase, updateActive, updateIncoming]);

  // Get matched person's name

  const getPersonName = useCallback(
    async (matchId: string): Promise<string> => {
      try {
        const { data, error } =
          await supabase.rpc("get_my_matches");

        if (error || !Array.isArray(data)) {
          return "Heartly User";
        }

        const match = data.find(
          (item: Record<string, unknown>) =>
            item.match_id === matchId ||
            item.id === matchId
        );

        if (!match) return "Heartly User";

        return String(
          match.full_name ??
            match.other_name ??
            match.other_full_name ??
            match.name ??
            "Heartly User"
        );
      } catch {
        return "Heartly User";
      }
    },
    [supabase]
  );

  // Request LiveKit credentials

  const getToken = useCallback(
    async (callId: string) => {
      const response = await fetch("/api/livekit/token", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ callId }),
        cache: "no-store",
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          data?.error ||
            `LiveKit token request failed (${response.status})`
        );
      }

      const token = data?.token;

      const serverUrl =
        data?.serverUrl || data?.url || data?.wsUrl;

      if (!token || !serverUrl) {
        throw new Error(
          "LiveKit token or server URL is missing."
        );
      }

      return { token, serverUrl };
    },
    []
  );

  // Finish a call using the appropriate RPC.
  // If its status changed during the request, try ending it.

  const finishCall = useCallback(
    async (callId: string, ringing: boolean) => {
      const { data, error } = await supabase.rpc(
        ringing
          ? "cancel_heartly_call"
          : "end_heartly_call",
        { p_call_id: callId }
      );

      if (error) {
        throw new Error(getErrorMessage(error));
      }

      if (data === true) return;

      const { data: row, error: readError } = await supabase
        .from("calls")
        .select("status")
        .eq("id", callId)
        .maybeSingle();

      if (readError) {
        throw new Error(getErrorMessage(readError));
      }

      if (row?.status === "accepted") {
        const result = await supabase.rpc(
          "end_heartly_call",
          { p_call_id: callId }
        );

        if (result.error) {
          throw new Error(getErrorMessage(result.error));
        }

        if (!result.data) {
          throw new Error("Could not end the call.");
        }
      } else if (row?.status === "ringing") {
        throw new Error("Could not cancel the call.");
      }
    },
    [supabase]
  );

  // Handle incoming calls and database status changes

  const handleCallUpdate = useCallback(
    async (call: CallRow) => {
      if (!userId) return;

      if (
        call.receiver_id === userId &&
        call.status === "ringing"
      ) {
        if (
          activeRef.current ||
          busyRef.current ||
          incomingRef.current
        ) {
          return;
        }

        const created = new Date(call.created_at).getTime();

        if (
          Number.isFinite(created) &&
          Date.now() - created >= RING_TIMEOUT
        ) {
          return;
        }

        const callerName = await getPersonName(call.match_id);

        if (
          activeRef.current ||
          busyRef.current ||
          incomingRef.current
        ) {
          return;
        }

        updateIncoming({
          id: call.id,
          callerName,
          type: call.call_type,
          createdAt: call.created_at,
        });

        return;
      }

      if (
        incomingRef.current?.id === call.id &&
        call.status !== "ringing"
      ) {
        updateIncoming(null);
      }

      const current = activeRef.current;

      if (!current || current.id !== call.id) return;

      if (
        call.status === "accepted" &&
        current.status !== "accepted"
      ) {
        updateActive({
          ...current,
          status: "accepted",
          answeredAt: call.answered_at,
        });
      }

      if (
        call.status === "declined" ||
        call.status === "cancelled" ||
        call.status === "ended" ||
        call.status === "missed"
      ) {
        updateActive(null);
        setMinimized(false);
      }
    },
    [
      userId,
      getPersonName,
      updateActive,
      updateIncoming,
    ]
  );

  // Supabase Realtime subscription

  useEffect(() => {
    if (!userId) return;

    const channel = supabase
      .channel(`heartly-calls-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "calls",
        },
        (payload) => {
          if (
            payload.eventType === "INSERT" ||
            payload.eventType === "UPDATE"
          ) {
            const call = payload.new as CallRow;

            if (
              call.caller_id === userId ||
              call.receiver_id === userId
            ) {
              void handleCallUpdate(call);
            }
          }
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [supabase, userId, handleCallUpdate]);

  // Poll incoming calls if Realtime misses an event

  useEffect(() => {
    if (!userId) return;

    let cancelled = false;

    async function checkIncoming() {
      if (
        activeRef.current ||
        incomingRef.current ||
        busyRef.current
      ) {
        return;
      }

      const { data, error } = await supabase
        .from("calls")
        .select("*")
        .eq("receiver_id", userId)
        .eq("status", "ringing")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!cancelled && !error && data) {
        await handleCallUpdate(data as CallRow);
      }
    }

    void checkIncoming();

    const timer = window.setInterval(() => {
      void checkIncoming();
    }, 5000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [supabase, userId, handleCallUpdate]);

  // Start audio or video call

  const startCall = useCallback(
    async ({
      matchId,
      type,
      personName,
    }: StartCallParams) => {
      if (
        busyRef.current ||
        activeRef.current ||
        incomingRef.current
      ) {
        return;
      }

      if (!matchId || !userId) {
        window.alert("Please log in and select a match.");
        return;
      }

      if (type !== "audio" && type !== "video") {
        window.alert("Invalid call type.");
        return;
      }

      updateBusy(true);

      let callId: string | null = null;

      try {
        const { data, error } = await supabase.rpc(
          "start_heartly_call",
          {
            p_match_id: matchId,
            p_call_type: type,
          }
        );

        if (error) {
          throw new Error(
            `Supabase: ${getErrorMessage(error)}`
          );
        }

        callId = extractCallId(data);

        if (!callId) {
          throw new Error("Invalid call ID returned.");
        }

        const credentials = await getToken(callId);

        const name =
          personName?.trim() ||
          (await getPersonName(matchId));

        updateActive({
          id: callId,
          type,
          status: "ringing",
          token: credentials.token,
          serverUrl: credentials.serverUrl,
          personName: name,
          answeredAt: null,
        });

        setMinimized(false);
      } catch (error) {
        const message = getErrorMessage(error);

        console.error("Start call error:", message);

        if (callId) {
          try {
            await finishCall(callId, true);
          } catch (cleanupError) {
            console.error(
              "Call cleanup error:",
              getErrorMessage(cleanupError)
            );
          }
        }

        window.alert(
          `Unable to start call.\n\n${message}`
        );
      } finally {
        updateBusy(false);
      }
    },
    [
      supabase,
      userId,
      getToken,
      getPersonName,
      finishCall,
      updateActive,
      updateBusy,
    ]
  );

  // Accept incoming call

  const acceptCall = useCallback(async () => {
    const call = incomingRef.current;

    if (!call || busyRef.current) return;

    updateBusy(true);

    let accepted = false;

    try {
      const { data, error } = await supabase.rpc(
        "accept_heartly_call",
        { p_call_id: call.id }
      );

      if (error) {
        throw new Error(getErrorMessage(error));
      }

      if (!data) {
        throw new Error(
          "This call is no longer available."
        );
      }

      accepted = true;

      const credentials = await getToken(call.id);

      updateActive({
        id: call.id,
        type: call.type,
        status: "accepted",
        token: credentials.token,
        serverUrl: credentials.serverUrl,
        personName: call.callerName,
        answeredAt: new Date().toISOString(),
      });

      setMinimized(false);
    } catch (error) {
      const message = getErrorMessage(error);

      console.error("Accept call error:", message);

      // Prevent a failed connection from leaving
      // the database stuck in accepted status.

      if (accepted) {
        try {
          await finishCall(call.id, false);
        } catch (cleanupError) {
          console.error(
            "Call cleanup error:",
            getErrorMessage(cleanupError)
          );
        }
      }

      window.alert(
        `Unable to accept call.\n\n${message}`
      );
    } finally {
      updateIncoming(null);
      updateBusy(false);
    }
  }, [
    supabase,
    getToken,
    finishCall,
    updateActive,
    updateIncoming,
    updateBusy,
  ]);

  // Decline incoming call

  const declineCall = useCallback(async () => {
    const call = incomingRef.current;

    if (!call || busyRef.current) return;

    updateBusy(true);

    try {
      const { error } = await supabase.rpc(
        "decline_heartly_call",
        { p_call_id: call.id }
      );

      if (error) {
        throw new Error(getErrorMessage(error));
      }

      updateIncoming(null);
    } catch (error) {
      console.error(
        "Decline call error:",
        getErrorMessage(error)
      );
    } finally {
      updateBusy(false);
    }
  }, [supabase, updateIncoming, updateBusy]);

  // Incoming call timeout

  useEffect(() => {
    if (!incoming) return;

    const call = incoming;
    const created = new Date(call.createdAt).getTime();

    const elapsed = Number.isFinite(created)
      ? Date.now() - created
      : 0;

    const remaining = Math.max(
      0,
      RING_TIMEOUT - elapsed
    );

    const timer = window.setTimeout(() => {
      if (
        incomingRef.current?.id !== call.id ||
        busyRef.current
      ) {
        return;
      }

      // The caller handles the database cancellation.
      updateIncoming(null);
    }, remaining);

    return () => window.clearTimeout(timer);
  }, [incoming, updateIncoming]);

  // End or cancel active call

  const endCall = useCallback(async () => {
    const call = activeRef.current;

    if (!call || busyRef.current) return;

    updateBusy(true);

    try {
      await finishCall(
        call.id,
        call.status === "ringing"
      );

      updateActive(null);
      setMinimized(false);
    } catch (error) {
      const message = getErrorMessage(error);

      console.error("End call error:", message);

      window.alert(
        `Unable to end call.\n\n${message}`
      );
    } finally {
      updateBusy(false);
    }
  }, [finishCall, updateActive, updateBusy]);

  // Automatically cancel unanswered outgoing calls

  useEffect(() => {
    if (!active || active.status !== "ringing") {
      return;
    }

    const callId = active.id;

    const timer = window.setTimeout(() => {
      const current = activeRef.current;

      if (
        current?.id === callId &&
        current.status === "ringing"
      ) {
        void endCall();
      }
    }, RING_TIMEOUT);

    return () => window.clearTimeout(timer);
  }, [active?.id, active?.status, endCall]);

  // Check active call status

  useEffect(() => {
    if (!active?.id) return;

    const callId = active.id;
    let cancelled = false;

    async function checkStatus() {
      const { data, error } = await supabase
        .from("calls")
        .select("*")
        .eq("id", callId)
        .maybeSingle();

      if (!cancelled && !error && data) {
        await handleCallUpdate(data as CallRow);
      }
    }

    void checkStatus();

    const timer = window.setInterval(() => {
      void checkStatus();
    }, 2000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [active?.id, supabase, handleCallUpdate]);

  const contextValue = useMemo(
    () => ({
      startCall,
      endCall,
      activeCall: active,
      busy,
      isCalling: busy,
    }),
    [startCall, endCall, active, busy]
  );

  return (
    <CallContext.Provider value={contextValue}>
      {children}

      {/* Incoming call notification */}

      {incoming && !active && (
        <div
          role="status"
          aria-label="Incoming call"
          className="fixed left-1/2 top-4 z-[9999] w-[calc(100%-24px)] max-w-md -translate-x-1/2 rounded-2xl border border-white/15 bg-zinc-900 p-4 text-white shadow-2xl"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-pink-600">
              {incoming.type === "video" ? (
                <Video size={22} />
              ) : (
                <Phone size={22} />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">
                {incoming.callerName}
              </p>

              <p className="text-xs text-zinc-300">
                Incoming {incoming.type} call
              </p>
            </div>

            <button
              type="button"
              disabled={busy}
              aria-label="Reject call"
              onClick={() => void declineCall()}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-red-600 text-white hover:bg-red-700"
            >
              <PhoneOff size={19} />
            </button>

            <button
              type="button"
              disabled={busy}
              aria-label="Accept call"
              onClick={() => void acceptCall()}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-green-600 text-white hover:bg-green-700"
            >
              <Phone size={19} />
            </button>
          </div>
        </div>
      )}

      {/* Keep LiveKit mounted during minimization */}

      {active && (
        <HeartlyCall
          key={active.id}
          callType={active.type}
          callStatus={active.status}
          token={active.token}
          serverUrl={active.serverUrl}
          otherPersonName={active.personName}
          answeredAt={active.answeredAt}
          minimized={minimized}
          onEnd={() => void endCall()}
          onMinimize={() => setMinimized(true)}
          onRestore={() => setMinimized(false)}
        />
      )}
    </CallContext.Provider>
  );
}