"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  Phone,
  Video,
  PhoneMissed,
  ArrowDownLeft,
  ArrowUpRight,
} from "lucide-react";

type CallRecord = {
  id: string;
  match_id: string;
  caller_id: string;
  receiver_id: string;
  call_type: "audio" | "video";
  status: string;
  created_at: string;
  answered_at: string | null;
  ended_at: string | null;
};

type MatchProfile = {
  match_id: string;
  full_name: string;
  avatar_url: string | null;
};

function duration(call: CallRecord) {
  if (!call.answered_at || !call.ended_at) return "";

  const seconds = Math.max(
    0,
    Math.floor(
      (new Date(call.ended_at).getTime() -
        new Date(call.answered_at).getTime()) / 1000
    )
  );

  return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}

function callDate(value: string) {
  return new Date(value).toLocaleString([], {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function CallHistory() {
  const supabase = useMemo(() => createClient(), []);
  const [calls, setCalls] = useState<CallRecord[]>([]);
  const [profiles, setProfiles] = useState<MatchProfile[]>([]);
  const [userId, setUserId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    async function load() {
      const { data: { user } } = await supabase.auth.getUser();

      if (!user || cancelled) {
        if (!cancelled) setLoading(false);
        return;
      }

      setUserId(user.id);

      async function refresh() {
        const [callResult, matchResult] = await Promise.all([
          supabase
            .from("calls")
            .select(
              "id, match_id, caller_id, receiver_id, call_type, status, created_at, answered_at, ended_at"
            )
            .or(`caller_id.eq.${user!.id},receiver_id.eq.${user!.id}`)
            .order("created_at", { ascending: false })
            .limit(100),

          supabase.rpc("get_my_matches"),
        ]);

        if (cancelled) return;

        if (callResult.error) {
          setError(callResult.error.message);
        } else {
          setCalls((callResult.data ?? []) as CallRecord[]);
          setError("");
        }

        if (!matchResult.error) {
          setProfiles((matchResult.data ?? []) as MatchProfile[]);
        }

        setLoading(false);
      }

      await refresh();

      if (cancelled) return;

      channel = supabase
        .channel(`heartly-history-${user.id}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "calls",
          },
          () => void refresh()
        )
        .subscribe();
    }

    void load();

    return () => {
      cancelled = true;
      if (channel) void supabase.removeChannel(channel);
    };
  }, [supabase]);

  if (loading) return <p>Loading call history...</p>;

  if (error) return <p role="alert">{error}</p>;

  if (!calls.length) {
    return <p>No call history yet.</p>;
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {calls.map((call) => {
        const profile = profiles.find(
          (p) => p.match_id === call.match_id
        );

        const outgoing = call.caller_id === userId;
        const missed = call.status === "missed";
        const name = profile?.full_name || "Heartly match";

        return (
          <div
            key={call.id}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              padding: "14px 10px",
              borderBottom: "1px solid #8883",
            }}
          >
            {profile?.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt={name}
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: "50%",
                  objectFit: "cover",
                }}
              />
            ) : (
              <div style={{
                width: 48,
                height: 48,
                borderRadius: "50%",
                background: "#315b48",
                color: "white",
                display: "grid",
                placeItems: "center",
              }}>
                {name.charAt(0)}
              </div>
            )}

            <div style={{ flex: 1 }}>
              <strong style={{ color: missed ? "#e05252" : "inherit" }}>
                {name}
              </strong>

              <div style={{
                display: "flex",
                alignItems: "center",
                gap: 5,
                fontSize: 13,
                opacity: 0.8,
              }}>
                {outgoing
                  ? <ArrowUpRight size={15} />
                  : <ArrowDownLeft size={15} />}

                {outgoing ? "Outgoing" : "Incoming"}
                {" · "}{call.status}
              </div>

              <small>
                {callDate(call.created_at)}
                {duration(call) && ` · ${duration(call)}`}
              </small>
            </div>

            {missed ? (
              <PhoneMissed color="#e05252" size={22} />
            ) : call.call_type === "video" ? (
              <Video size={22} />
            ) : (
              <Phone size={22} />
            )}
          </div>
        );
      })}
    </div>
  );
}