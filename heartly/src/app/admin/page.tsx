import { AppShell } from "@/components/app-shell";
import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";

import {
  ShieldCheck,
  Users,
  Heart,
  ThumbsUp,
} from "lucide-react";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    notFound();
  }

  const { data, error } = await supabase.rpc(
    "get_admin_overview"
  );

//   if (error || !data) {
//     notFound();
//   }
if (error || !data) {
  console.error("Admin overview error:", {
    message: error?.message,
    code: error?.code,
    details: error?.details,
    hint: error?.hint,
    data: data,
  });

  notFound();
}

  return (
    <AppShell active="Admin Access">
      <div className="page-heading">
        <div>
          <div className="eyebrow-text">
            HEARTLY CONTROL ROOM
          </div>

          <h1>Admin overview</h1>

          <p>
            Monitor your Heartly community.
          </p>
        </div>
      </div>

      <div className="admin-grid">
        <div className="admin-stat">
          <Users />
          <span>Registered members</span>
          <b>{data.registered_members}</b>
        </div>

        <div className="admin-stat">
          <Heart />
          <span>Total matches</span>
          <b>{data.total_matches}</b>
        </div>

        <div className="admin-stat">
          <ThumbsUp />
          <span>Total likes</span>
          <b>{data.total_likes}</b>
        </div>
      </div>

      <div
        className="form-card"
        style={{ marginTop: 22 }}
      >
        <ShieldCheck />

        <h3>Admin access verified</h3>

        <p className="form-note">
          Welcome to the Heartly control room.
        </p>
      </div>
    </AppShell>
  );
}