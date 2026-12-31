
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { Heart, MessageCircle, MapPin } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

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

export default function MatchesPage() {
  const supabase = createClient();

  const [matches, setMatches] = useState<MatchProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadMatches() {
      setLoading(true);
      setError("");

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setError("Please log in to see your matches.");
        setLoading(false);
        return;
      }

      const { data, error: matchError } = await supabase.rpc(
        "get_my_matches"
      );

      if (matchError) {
        setError(matchError.message);
        setLoading(false);
        return;
      }

      setMatches(data || []);
      setLoading(false);
    }

    loadMatches();
  }, [supabase]);

  return (
    <AppShell active="Matches">
      <div className="page-heading">
        <div>
          <div className="eyebrow-text">THE FEELING IS MUTUAL</div>
          <h1>Your matches</h1>
          <p>Every good conversation starts somewhere.</p>
        </div>
        <div className="matches-total">
          <Heart size={16} fill="currentColor" />
          {matches.length} {matches.length === 1 ? "Match" : "Matches"}
        </div>
      </div>

      {loading ? (
        <div className="empty-panel">
          <p>Loading your matches...</p>
        </div>
      ) : error ? (
        <div className="empty-panel">
          <p>{error}</p>
        </div>
      ) : matches.length === 0 ? (
        <div className="empty-panel">
          <Heart size={28} />
          <h3>Your story is just getting started</h3>
          <p>
            When you and someone both like each other, you'll find
            your match here.
          </p>
        </div>
      ) : (
        <div className="matches-grid">
          {matches.map((profile) => (
            <article className="match-card" key={profile.match_id}>
              <div className="match-photo">
                {profile.avatar_url ? (
                  <img
                    src={profile.avatar_url}
                    alt={profile.full_name}
                  />
                ) : (
                  <div className="match-placeholder">
                    <Heart size={28} />
                  </div>
                )}
                <span className="match-heart">
                  <Heart size={15} fill="currentColor" />
                </span>
              </div>

              <div className="match-info">
                <h2>
                  {profile.full_name}
                  {profile.age ? `, ${profile.age}` : ""}
                </h2>

                <p className="match-city">
                  <MapPin size={14} />
                  {profile.city}
                </p>

                <p className="match-id">{profile.heartly_id}</p>

                <p className="match-bio">{profile.bio}</p>

                <Link
                  href={`/messages?user=${profile.profile_id}`}
                  className="match-message-button"
                >
                  <MessageCircle size={16} />
                  Message
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}

      <style jsx>{`
        .matches-total {
          display: flex;
          align-items: center;
          gap: 7px;
          color: #315b48;
          font-size: 13px;
          font-weight: 600;
          white-space: nowrap;
        }

        .matches-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(230px, 260px));
          gap: 20px;
          align-items: start;
          justify-content: start;
        }

        .match-card {
          width: 100%;
          overflow: hidden;
          border: 1px solid #e5ebe6;
          border-radius: 17px;
          background: #fff;
          box-shadow: 0 4px 16px rgba(28, 49, 36, 0.045);
          transition: transform 0.2s ease, box-shadow 0.2s ease;
        }

        .match-card:hover {
          transform: translateY(-3px);
          box-shadow: 0 9px 24px rgba(28, 49, 36, 0.09);
        }

        .match-photo {
          height: 190px;
          position: relative;
          overflow: hidden;
          background: #edf2ee;
        }

        .match-photo img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
        }

        .match-placeholder {
          width: 100%;
          height: 100%;
          display: grid;
          place-items: center;
          color: #315b48;
        }

        .match-heart {
          position: absolute;
          right: 12px;
          top: 12px;
          width: 32px;
          height: 32px;
          display: grid;
          place-items: center;
          border-radius: 50%;
          color: #315b48;
          background: #fff;
        }

        .match-info {
          padding: 15px;
        }

        .match-info h2 {
          margin: 0;
          color: #25332b;
          font-size: 17px;
          font-weight: 650;
        }

        .match-city {
          display: flex;
          align-items: center;
          gap: 5px;
          margin: 6px 0;
          color: #7a887e;
          font-size: 12px;
        }

        .match-id {
          margin: 8px 0;
          color: #315b48;
          font-size: 11px;
          font-weight: 600;
        }

        .match-bio {
          min-height: 34px;
          margin: 8px 0 14px;
          color: #68766d;
          font-size: 12px;
          line-height: 1.5;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }

        .match-message-button {
          width: 100%;
          min-height: 40px;
          display: flex;
          justify-content: center;
          align-items: center;
          gap: 8px;
          border-radius: 10px;
          background: #315b48;
          color: white;
          text-decoration: none;
          font-size: 13px;
          font-weight: 600;
          transition: background 0.2s ease;
        }

        .match-message-button:hover {
          background: #244735;
        }

        @media (max-width: 600px) {
          .matches-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 12px;
          }

          .match-photo {
            height: 145px;
          }

          .match-info {
            padding: 11px;
          }

          .match-info h2 {
            font-size: 14px;
          }

          .matches-total {
            font-size: 11px;
          }
        }
      `}</style>
    </AppShell>
  );
}
