"use client";

import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { createClient } from "@/lib/supabase/client";
import { Heart, LoaderCircle, MapPin, Trash2 } from "lucide-react";

type LikedProfile = {
  like_id: string;
  profile_id: string;
  heartly_id: string;
  full_name: string;
  age: number;
  city: string;
  bio: string;
  interests: string[] | null;
  avatar_url: string | null;
};

export default function LikedPage() {
  const [profiles, setProfiles] = useState<LikedProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [removing, setRemoving] = useState<string | null>(null);
  const [error, setError] = useState("");

  const loadLikedProfiles = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const supabase = createClient();

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        setError("Please log in to view your liked profiles.");
        return;
      }

      const { data, error: queryError } = await supabase.rpc(
        "get_my_liked_profiles"
      );

      if (queryError) {
        console.error("Liked profiles error:", queryError);
        setError(queryError.message);
        return;
      }

      setProfiles((data ?? []) as LikedProfile[]);
    } catch (err) {
      console.error("Failed to load liked profiles:", err);
      setError("Could not load your liked profiles.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLikedProfiles();
  }, [loadLikedProfiles]);

  async function removeLike(profile: LikedProfile) {
    if (removing) return;

    const confirmed = window.confirm(
      `Remove ${profile.full_name} from your liked profiles?`
    );

    if (!confirmed) return;

    setRemoving(profile.like_id);
    setError("");

    try {
      const supabase = createClient();

      const { data: removed, error: deleteError } = await supabase.rpc(
        "unlike_heartly_member",
        { p_like_id: profile.like_id }
      );

      if (deleteError) {
        setError(deleteError.message);
        return;
      }

      if (!removed) {
        await loadLikedProfiles();
        setError("This like was already removed.");
        return;
      }

      setProfiles((current) =>
        current.filter((item) => item.like_id !== profile.like_id)
      );
    } catch (err) {
      console.error("Unlike error:", err);
      setError("Could not remove this like.");
    } finally {
      setRemoving(null);
    }
  }

  return (
    <AppShell active="Liked">
      <div className="page-heading">
        <div>
          <div className="eyebrow-text">YOUR CONNECTIONS</div>
          <h1>Liked</h1>
          <p>People you&apos;ve shown interest in.</p>
        </div>
      </div>

      {loading ? (
        <div className="discover-empty">
          <LoaderCircle className="animate-spin" size={30} />
          <p>Loading your liked profiles...</p>
        </div>
      ) : error && profiles.length === 0 ? (
        <div className="discover-empty">
          <p>Could not load your liked profiles.</p>
          <p className="form-note">{error}</p>

          <button
            type="button"
            className="button button-primary"
            onClick={loadLikedProfiles}
          >
            Try again
          </button>
        </div>
      ) : profiles.length === 0 ? (
        <div className="discover-empty">
          <Heart size={36} />
          <h3>You haven&apos;t liked anyone yet</h3>
          <p>Visit Discover and like a profile to see it here.</p>
        </div>
      ) : (
        <>
          <p className="form-note" style={{ marginBottom: 20 }}>
            {profiles.length}{" "}
            {profiles.length === 1 ? "person" : "people"} liked
          </p>

          {error && (
            <p className="form-note" style={{ color: "#a33b3b" }}>
              {error}
            </p>
          )}

          <div className="liked-grid">
            {profiles.map((profile) => (
              <article className="liked-card" key={profile.like_id}>
                <div className="liked-photo">
                  {profile.avatar_url ? (
                    <img
                      src={profile.avatar_url}
                      alt={profile.full_name}
                    />
                  ) : (
                    <div className="liked-placeholder">
                      <Heart size={32} />
                    </div>
                  )}
                </div>

                <div className="liked-content">
                  <h3>
                    {profile.full_name}
                    {profile.age ? `, ${profile.age}` : ""}
                  </h3>

                  <p className="liked-city">
                    <MapPin size={14} />
                    {profile.city}
                  </p>

                  <p className="liked-bio">{profile.bio}</p>

                  <div className="liked-tags">
                    {(profile.interests ?? []).map((interest, index) => (
                      <span key={`${interest}-${index}`}>
                        {interest}
                      </span>
                    ))}
                  </div>

                  <p className="liked-id">@{profile.heartly_id}</p>

                  <button
                    type="button"
                    className="liked-remove"
                    onClick={() => removeLike(profile)}
                    disabled={removing !== null}
                  >
                    {removing === profile.like_id ? (
                      <LoaderCircle size={16} className="animate-spin" />
                    ) : (
                      <Trash2 size={16} />
                    )}

                    {removing === profile.like_id ? "Removing..." : "Unlike"}
                  </button>
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      <style jsx>{`
        .liked-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
          gap: 22px;
        }

        .liked-card {
          overflow: hidden;
          border: 1px solid #e7e9e4;
          border-radius: 16px;
          background: white;
        }

        .liked-photo {
          width: 100%;
          height: 260px;
          background: #f1f3ef;
        }

        .liked-photo img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
        }

        .liked-placeholder {
          width: 100%;
          height: 100%;
          display: grid;
          place-items: center;
          color: #47624f;
        }

        .liked-content {
          padding: 17px;
        }

        .liked-content h3 {
          margin: 0;
          color: #263b30;
          font-size: 19px;
        }

        .liked-city {
          display: flex;
          align-items: center;
          gap: 5px;
          margin: 7px 0;
          color: #818981;
          font-size: 13px;
        }

        .liked-bio {
          margin: 12px 0;
          color: #657067;
          font-size: 14px;
          line-height: 1.5;
        }

        .liked-tags {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
        }

        .liked-tags span {
          padding: 5px 9px;
          border-radius: 20px;
          background: #f0f4ef;
          color: #47624f;
          font-size: 11px;
        }

        .liked-id {
          margin: 13px 0;
          color: #879087;
          font-size: 12px;
        }

        .liked-remove {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          width: 100%;
          padding: 11px;
          border: 1px solid #eadada;
          border-radius: 9px;
          background: #fff8f8;
          color: #a33b3b;
          font-size: 13px;
          font-weight: 600;
          cursor: pointer;
        }

        .liked-remove:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        @media (max-width: 600px) {
          .liked-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </AppShell>
  );
}