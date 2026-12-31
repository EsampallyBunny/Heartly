
"use client";

import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { createClient } from "@/lib/supabase/client";
import {
  HeartHandshake,
  LoaderCircle,
  MapPin,
  Heart,
  X,
} from "lucide-react";

type InterestedProfile = {
  like_id: string;
  profile_id: string;
  heartly_id: string;
  full_name: string;
  age: number;
  city: string;
  bio: string;
  interests: string[] | null;
  avatar_url: string;
};

export default function InterestedPage() {
  const [profiles, setProfiles] = useState<InterestedProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadInterestedProfiles = useCallback(async () => {
    setLoading(true);
    setError("");

    const supabase = createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      setError("Please log in to continue.");
      setLoading(false);
      return;
    }

    const { data, error: queryError } = await supabase.rpc(
      "get_my_interested_profiles"
    );

    if (queryError) {
      console.error("Interested profiles error:", queryError);
      setError(queryError.message);
      setLoading(false);
      return;
    }

    setProfiles((data ?? []) as InterestedProfile[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadInterestedProfiles();
  }, [loadInterestedProfiles]);

  async function acceptInterest(profile: InterestedProfile) {
    setProcessing(profile.like_id);
    setError("");
    setMessage("");

    const supabase = createClient();

    const { data, error: acceptError } = await supabase.rpc(
      "accept_heartly_interest",
      {
        p_like_id: profile.like_id,
      }
    );

    if (acceptError || !data) {
      console.error("Accept interest error:", acceptError);
      setError(
        acceptError?.message || "Unable to accept this interest. Please try again."
      );
      setProcessing(null);
      return;
    }

    setProfiles((current) =>
      current.filter((item) => item.like_id !== profile.like_id)
    );

    setMessage(`You and ${profile.full_name} are now connected!`);
    setProcessing(null);
  }

  async function rejectInterest(profile: InterestedProfile) {
    const confirmed = window.confirm(
      `Remove ${profile.full_name} from your Interested section?`
    );

    if (!confirmed) return;

    setProcessing(profile.like_id);
    setError("");
    setMessage("");

    const supabase = createClient();

    const { data, error: rejectError } = await supabase.rpc(
      "reject_heartly_interest",
      {
        p_like_id: profile.like_id,
      }
    );

    if (rejectError || !data) {
      console.error("Reject interest error:", rejectError);
      setError(
        rejectError?.message || "Unable to reject this interest. Please try again."
      );
      setProcessing(null);
      return;
    }

    setProfiles((current) =>
      current.filter((item) => item.like_id !== profile.like_id)
    );

    setMessage("Interest removed successfully.");
    setProcessing(null);
  }

  return (
    <AppShell active="Interested">
      <div className="page-heading">
        <div>
          <div className="eyebrow-text">WHO LIKES YOU</div>
          <h1>Interested</h1>
          <p>People who have shown interest in your profile.</p>
        </div>
      </div>

      {message && (
        <p style={{ color: "#315d4b", marginBottom: 18 }}>{message}</p>
      )}

      {error && (
        <p style={{ color: "#a33b3b", marginBottom: 18 }}>{error}</p>
      )}

      {loading ? (
        <div className="discover-empty">
          <LoaderCircle className="animate-spin" size={30} />
          <p>Finding people interested in you...</p>
        </div>
      ) : profiles.length === 0 ? (
        <div className="discover-empty">
          <HeartHandshake size={36} />
          <h3>No new interests yet</h3>
          <p>When someone likes your profile, they will appear here.</p>
        </div>
      ) : (
        <>
          <p className="form-note" style={{ marginBottom: 20 }}>
            {profiles.length}{" "}
            {profiles.length === 1 ? "person is" : "people are"} interested in you.
          </p>

          <div className="interested-grid">
            {profiles.map((profile) => (
              <article className="interested-card" key={profile.like_id}>
                <div className="interested-photo">
                  <img src={profile.avatar_url} alt={profile.full_name} />
                  <span className="interested-badge">
                    <Heart size={13} fill="currentColor" />
                    Likes you
                  </span>
                </div>

                <div className="interested-content">
                  <h3>
                    {profile.full_name}, {profile.age}
                  </h3>

                  <p className="interested-city">
                    <MapPin size={14} />
                    {profile.city}
                  </p>

                  <p className="interested-bio">{profile.bio}</p>

                  <div className="interested-tags">
                    {(profile.interests ?? []).map((interest) => (
                      <span key={interest}>{interest}</span>
                    ))}
                  </div>

                  <p className="interested-id">@{profile.heartly_id}</p>

                  <div className="interested-actions">
                    <button
                      type="button"
                      className="reject-button"
                      onClick={() => rejectInterest(profile)}
                      disabled={processing === profile.like_id}
                    >
                      {processing === profile.like_id ? (
                        <LoaderCircle size={17} className="animate-spin" />
                      ) : (
                        <X size={17} />
                      )}
                      Reject
                    </button>

                    <button
                      type="button"
                      className="accept-button"
                      onClick={() => acceptInterest(profile)}
                      disabled={processing === profile.like_id}
                    >
                      {processing === profile.like_id ? (
                        <LoaderCircle size={17} className="animate-spin" />
                      ) : (
                        <Heart size={17} fill="currentColor" />
                      )}
                      Accept
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      <style jsx>{`
        .interested-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
          gap: 22px;
        }

        .interested-card {
          overflow: hidden;
          border: 1px solid #e7e9e4;
          border-radius: 16px;
          background: white;
        }

        .interested-photo {
          height: 260px;
          position: relative;
          background: #f1f3ef;
        }

        .interested-photo img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }

        .interested-badge {
          position: absolute;
          top: 12px;
          left: 12px;
          display: flex;
          align-items: center;
          gap: 5px;
          padding: 7px 11px;
          border-radius: 20px;
          background: white;
          color: #a33b3b;
          font-size: 12px;
          font-weight: 600;
        }

        .interested-content {
          padding: 17px;
        }

        .interested-content h3 {
          margin: 0;
          color: #263b30;
          font-size: 19px;
        }

        .interested-city {
          display: flex;
          align-items: center;
          gap: 5px;
          margin: 7px 0;
          color: #818981;
          font-size: 13px;
        }

        .interested-bio {
          margin: 12px 0;
          color: #657067;
          font-size: 14px;
          line-height: 1.5;
        }

        .interested-tags {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
        }

        .interested-tags span {
          padding: 5px 9px;
          border-radius: 20px;
          background: #f0f4ef;
          color: #47624f;
          font-size: 11px;
        }

        .interested-id {
          margin: 13px 0;
          color: #879087;
          font-size: 12px;
        }

        .interested-actions {
          display: flex;
          gap: 9px;
        }

        .interested-actions button {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
          flex: 1;
          padding: 11px 8px;
          border-radius: 9px;
          font-size: 13px;
          font-weight: 600;
          cursor: pointer;
        }

        .reject-button {
          border: 1px solid #eadada;
          background: #fff8f8;
          color: #a33b3b;
        }

        .accept-button {
          border: 1px solid #315d4b;
          background: #315d4b;
          color: white;
        }

        .interested-actions button:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }
      `}</style>
    </AppShell>
  );
}
