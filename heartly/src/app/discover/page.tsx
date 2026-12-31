
"use client";

import { useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { ProfileCard } from "@/components/profile-card";
import { createClient } from "@/lib/supabase/client";
import { Search, LoaderCircle, Users, X } from "lucide-react";

type DiscoverProfile = {
  id: string;
  heartly_id: string;
  full_name: string;
  age: number;
  gender: string;
  interested_in: string;
  city: string;
  bio: string;
  interests: string[] | null;
  avatar_url: string;
};

export default function DiscoverPage() {
  const [profiles, setProfiles] = useState<DiscoverProfile[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [userId, setUserId] = useState("");
  const [busyId, setBusyId] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadProfiles() {
      setLoading(true);
      setError("");

      const supabase = createClient();

      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError || !authData.user) {
        if (!cancelled) {
          setError("Please log in to discover members.");
          setLoading(false);
        }
        return;
      }

      if (!cancelled) {
        setUserId(authData.user.id);
      }

      const { data, error: discoverError } = await supabase.rpc(
        "get_discover_profiles"
      );

      if (cancelled) return;

      if (discoverError) {
        console.error("Discover error:", discoverError);
        setError(discoverError.message);
        setProfiles([]);
        setLoading(false);
        return;
      }

      setProfiles((data ?? []) as DiscoverProfile[]);
      setLoading(false);
    }

    loadProfiles();

    return () => {
      cancelled = true;
    };
  }, []);

  async function handleLike(profileId: string) {
    if (!userId || busyId) return;

    setBusyId(profileId);
    setActionMessage("");

    const supabase = createClient();

    const { error: likeError } = await supabase
      .from("likes")
      .insert({
        liker_id: userId,
        liked_id: profileId,
      });

    if (likeError && likeError.code !== "23505") {
      console.error("Like error:", likeError);
      setActionMessage("Could not send your like. Please try again.");
      setBusyId("");
      return;
    }

    setProfiles((current) =>
      current.filter((profile) => profile.id !== profileId)
    );

    setActionMessage(
      likeError
        ? "You have already liked this member."
        : "Your like was sent!"
    );

    setBusyId("");
  }

  function handlePass(profileId: string) {
    if (busyId) return;

    setProfiles((current) =>
      current.filter((profile) => profile.id !== profileId)
    );

    setActionMessage("Profile skipped.");
  }

  const filteredProfiles = useMemo(() => {
  const normalize = (value: string | null | undefined) =>
    (value ?? "")
      .trim()
      .toLowerCase()
      .replace(/^@+/, "");

  const term = normalize(search);

  if (!term) return profiles;

  return profiles.filter((profile) => {
    const name = normalize(profile.full_name);
    const heartlyId = normalize(profile.heartly_id);

    return (
      name.includes(term) ||
      heartlyId.includes(term)
    );
  });
}, [profiles, search]);

  return (
    <AppShell active="Discover">
      <div className="page-heading">
        <div>
          <div className="eyebrow-text">
            A NEW CONNECTION COULD BE CLOSE
          </div>
          <h1>Discover</h1>
          <p>Meet people who have completed their Heartly profiles.</p>
        </div>
      </div>

      <div className="discover-search">
        <Search size={19} />

        <input
          type="text"
          placeholder="Search by name or Heartly ID..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />

        {search && (
          <button
            type="button"
            onClick={() => setSearch("")}
            aria-label="Clear search"
          >
            <X size={18} />
          </button>
        )}
      </div>

      <p className="form-note" style={{ marginBottom: 20 }}>
        Your Heartly ID search works with or without the @ symbol.
      </p>

      {actionMessage && (
        <p className="form-note" style={{ marginBottom: 16 }}>
          {actionMessage}
        </p>
      )}

      {loading ? (
        <div className="discover-empty">
          <LoaderCircle className="animate-spin" size={30} />
          <p>Finding members for you...</p>
        </div>
      ) : error ? (
        <div className="discover-empty">
          <p>Could not load members.</p>
          <p className="form-note">{error}</p>
          <button
            type="button"
            className="button button-primary"
            onClick={() => window.location.reload()}
          >
            Try again
          </button>
        </div>
      ) : filteredProfiles.length === 0 ? (
        <div className="discover-empty">
          <Users size={32} />
          <h3>
            {search
              ? "No matching members found"
              : "No members to discover yet"}
          </h3>
          <p>
            {search
              ? "Try searching with another name or Heartly ID."
              : "Completed and active member profiles will appear here automatically."}
          </p>
        </div>
      ) : (
        <>
          <p className="form-note" style={{ marginBottom: 18 }}>
            {filteredProfiles.length}{" "}
            {filteredProfiles.length === 1 ? "member" : "members"} found
          </p>

          <div className="discover-wrap">
            {filteredProfiles.map((profile) => (
              <div key={profile.id}>
                <div
                  className="form-note"
                  style={{ marginBottom: 8 }}
                >
                  @{profile.heartly_id}
                </div>

                <ProfileCard
                  name={profile.full_name}
                  age={profile.age}
                  city={profile.city}
                  image={profile.avatar_url}
                  bio={profile.bio}
                  tags={profile.interests ?? []}
                  onLike={() => handleLike(profile.id)}
                  onPass={() => handlePass(profile.id)}
                  busy={busyId === profile.id}
                />
              </div>
            ))}
          </div>
        </>
      )}
    </AppShell>
  );
}
