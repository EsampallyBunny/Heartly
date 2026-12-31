"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Brand } from "./brand";

import {
  Compass,
  Heart,
  HeartHandshake,
  Users,
  MessageCircle,
  UserRound,
  Settings,
  ShieldCheck,
  LogOut,
  ChevronDown,
  MoreHorizontal,
  X,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";

const items = [
  { href: "/discover", label: "Discover", icon: Compass },
  { href: "/liked", label: "Liked", icon: Heart },
  { href: "/interested", label: "Interested", icon: HeartHandshake },
  { href: "/matches", label: "Matches", icon: Users },
  { href: "/messages", label: "Messages", icon: MessageCircle },
  { href: "/profile", label: "My profile", icon: UserRound },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppShell({
  children,
  active,
}: {
  children: React.ReactNode;
  active: string;
}) {
  const router = useRouter();
  const pathname = usePathname();

  const [userName, setUserName] = useState("Your account");
  const [email, setEmail] = useState("");
  const [avatar, setAvatar] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [ready, setReady] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  // Admin access
  const [isAdmin, setIsAdmin] = useState(false);

  const [interestedCount, setInterestedCount] = useState(0);
  const [matchesCount, setMatchesCount] = useState(0);
  const [unreadCount, setUnreadCount] = useState(0);

  // Load account details
  useEffect(() => {
    let activeRequest = true;

    async function loadAccount() {
      const supabase = createClient();

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!activeRequest) return;

      if (!user) {
        router.replace("/login");
        return;
      }

      setIsAdmin(false);

      // Check existing admin verification
      const { data: adminData, error: adminError } =
        await supabase.rpc("get_admin_overview");

      if (!activeRequest) return;

      setIsAdmin(!adminError && adminData != null);

      const { data: profile } = await supabase
        .from("profiles")
        .select(
          "full_name,date_of_birth,gender,interested_in,city,bio,interests,avatar_url"
        )
        .eq("id", user.id)
        .maybeSingle();

      if (!activeRequest) return;

      setEmail(user.email || "");

      setUserName(
        profile?.full_name ||
          user.user_metadata?.full_name ||
          "Your account"
      );

      setAvatar(profile?.avatar_url || "");

      const complete = Boolean(
        profile?.full_name?.trim() &&
          profile?.date_of_birth &&
          profile?.gender &&
          profile?.interested_in &&
          profile?.city?.trim() &&
          profile?.bio?.trim() &&
          profile?.interests?.length &&
          profile?.avatar_url
      );

      setPending(!complete);
      setReady(true);

      if (
        !complete &&
        pathname !== "/profile" &&
        pathname !== "/admin"
      ) {
        router.replace("/profile?complete=1");
      }
    }

    loadAccount();

    return () => {
      activeRequest = false;
    };
  }, [pathname, router]);

  // Load navigation counts
  useEffect(() => {
    let activeRequest = true;

    async function loadCounts() {
      const supabase = createClient();

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user || !activeRequest) return;

      const [
        { data: interested, error: interestedError },
        { data: matches, error: matchesError },
        { data: unread, error: unreadError },
      ] = await Promise.all([
        supabase.rpc("get_my_interested_profiles"),
        supabase.rpc("get_my_matches"),
        supabase.rpc("get_my_unread_message_count"),
      ]);

      if (!activeRequest) return;

      if (!interestedError) {
        setInterestedCount(interested?.length ?? 0);
      }

      if (!matchesError) {
        setMatchesCount(matches?.length ?? 0);
      }

      if (!unreadError) {
        setUnreadCount(Number(unread ?? 0));
      }
    }

    loadCounts();

    const interval = window.setInterval(loadCounts, 5000);

    function handleFocus() {
      loadCounts();
    }

    window.addEventListener("focus", handleFocus);

    return () => {
      activeRequest = false;
      window.clearInterval(interval);
      window.removeEventListener("focus", handleFocus);
    };
  }, []);

  async function logout() {
    if (loggingOut) return;

    setLoggingOut(true);

    const supabase = createClient();
    await supabase.auth.signOut();

    setIsAdmin(false);
    setMenuOpen(false);

    router.replace("/login");
    router.refresh();
  }

  function navigateTo(href: string) {
    setMenuOpen(false);
    router.push(href);
  }

  function getCount(label: string) {
    if (label === "Interested") return interestedCount;
    if (label === "Matches") return matchesCount;
    if (label === "Messages") return unreadCount;

    return 0;
  }

  function CountBadge({ count }: { count: number }) {
    if (count <= 0) return null;

    return (
      <span className="notification-count">
        {count > 99 ? "99+" : count}
      </span>
    );
  }

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <Brand />

        <div className="side-label">YOUR SPACE</div>

        <nav className="side-nav">
          {items.map((item) => {
            const Icon = item.icon;
            const count = getCount(item.label);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={
                  active === item.label
                    ? "side-link active"
                    : "side-link"
                }
              >
                <Icon size={19} />
                {item.label}

                {count > 0 && <CountBadge count={count} />}

                {item.label === "My profile" && pending && (
                  <span className="side-count">!</span>
                )}
              </Link>
            );
          })}

          {/* Admin only */}
          {isAdmin && (
            <>
              <div className="side-label admin-label">
                ADMINISTRATION
              </div>

              <Link
                href="/admin"
                className={
                  pathname === "/admin"
                    ? "side-link active"
                    : "side-link"
                }
              >
                <ShieldCheck size={19} />
                Admin Access
              </Link>
            </>
          )}
        </nav>

        <div className="sidebar-bottom">
          <div className="safety-note">
            <ShieldCheck size={18} />

            <div>
              <b>Your safety matters</b>
              <span>You&apos;re in control, always.</span>
            </div>
          </div>

          <div style={{ position: "relative" }}>
            <button
              type="button"
              onClick={() => setMenuOpen(!menuOpen)}
              aria-expanded={menuOpen}
              style={{
                width: "100%",
                display: "flex",
                alignItems: "center",
                gap: 12,
                padding: "18px 0",
                background: "transparent",
                border: 0,
                borderTop: "1px solid #e7e9e4",
                cursor: "pointer",
                textAlign: "left",
                color: "inherit",
              }}
            >
              {avatar ? (
                <img
                  src={avatar}
                  alt=""
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: "50%",
                    objectFit: "cover",
                  }}
                />
              ) : (
                <div className="avatar avatar-small">
                  {userName.charAt(0).toUpperCase()}
                </div>
              )}

              <span style={{ flex: 1, minWidth: 0 }}>
                <b style={{ display: "block" }}>
                  Your account
                </b>

                <span
                  style={{
                    display: "block",
                    fontSize: 12,
                    color: "#858b84",
                    marginTop: 3,
                  }}
                >
                  {pending
                    ? "Profile incomplete"
                    : "Heartly member"}
                </span>
              </span>

              <ChevronDown size={17} />
            </button>

            {menuOpen && (
              <div
                style={{
                  position: "absolute",
                  bottom: "100%",
                  left: 0,
                  right: 0,
                  background: "white",
                  border: "1px solid #e5e8e2",
                  borderRadius: 12,
                  padding: 14,
                  boxShadow: "0 8px 30px rgba(0,0,0,.09)",
                  zIndex: 20,
                }}
              >
                <div
                  style={{
                    fontWeight: 600,
                    overflowWrap: "anywhere",
                  }}
                >
                  {userName}
                </div>

                <div
                  style={{
                    fontSize: 12,
                    color: "#858b84",
                    margin: "5px 0 14px",
                    overflowWrap: "anywhere",
                  }}
                >
                  {email}
                </div>

                <Link
                  href="/profile"
                  onClick={() => setMenuOpen(false)}
                  className="side-link"
                  style={{ padding: "10px 5px" }}
                >
                  <UserRound size={17} />
                  View profile
                </Link>

                {isAdmin && (
                  <Link
                    href="/admin"
                    onClick={() => setMenuOpen(false)}
                    className="side-link"
                    style={{ padding: "10px 5px" }}
                  >
                    <ShieldCheck size={17} />
                    Admin Access
                  </Link>
                )}

                <button
                  type="button"
                  onClick={logout}
                  disabled={loggingOut}
                  className="side-link"
                  style={{
                    width: "100%",
                    border: 0,
                    background: "transparent",
                    color: "#a33b3b",
                    padding: "10px 5px",
                    cursor: "pointer",
                  }}
                >
                  <LogOut size={17} />
                  {loggingOut ? "Logging out..." : "Log out"}
                </button>
              </div>
            )}
          </div>
        </div>
      </aside>

      <main className="app-main">
        <div className="mobile-top">
          <Brand />
        </div>

        {ready ? (
          children
        ) : (
          <div className="page-heading">
            <p>Loading your Heartly account...</p>
          </div>
        )}

        <nav
          className="mobile-bottom-nav"
          aria-label="Mobile navigation"
        >
          {items.slice(0, 4).map((item) => {
            const Icon = item.icon;
            const isActive = active === item.label;
            const count = getCount(item.label);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`mobile-nav-item${
                  isActive ? " selected" : ""
                }`}
                aria-current={isActive ? "page" : undefined}
              >
                <span className="mobile-icon-wrap">
                  <Icon
                    size={21}
                    strokeWidth={isActive ? 2.5 : 2}
                  />

                  {count > 0 && (
                    <CountBadge count={count} />
                  )}
                </span>

                <span>{item.label}</span>
              </Link>
            );
          })}

          <button
            type="button"
            className={`mobile-nav-item${
              menuOpen ? " selected" : ""
            }`}
            onClick={() => setMenuOpen(!menuOpen)}
            aria-expanded={menuOpen}
          >
            {menuOpen ? (
              <X size={21} />
            ) : (
              <MoreHorizontal size={21} />
            )}

            <span>More</span>
          </button>

          {menuOpen && (
            <div className="mobile-more-menu">
              <button
                type="button"
                onClick={() => navigateTo("/messages")}
              >
                <MessageCircle size={18} />
                Messages

                {unreadCount > 0 && (
                  <CountBadge count={unreadCount} />
                )}
              </button>

              <button
                type="button"
                onClick={() => navigateTo("/settings")}
              >
                <Settings size={18} />
                Settings
              </button>

              <button
                type="button"
                onClick={() => navigateTo("/profile")}
              >
                <UserRound size={18} />
                My profile
              </button>

              {/* Admin only */}
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => navigateTo("/admin")}
                >
                  <ShieldCheck size={18} />
                  Admin Access
                </button>
              )}

              <button
                type="button"
                onClick={logout}
                disabled={loggingOut}
                style={{ color: "#a33b3b" }}
              >
                <LogOut size={18} />
                {loggingOut ? "Logging out..." : "Log out"}
              </button>
            </div>
          )}
        </nav>
      </main>

      <style jsx>{`
        .admin-label {
          margin-top: 20px;
        }

        .notification-count {
          margin-left: auto;
          min-width: 21px;
          height: 21px;
          padding: 0 6px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          border-radius: 20px;
          background: #d94d59;
          color: white;
          font-size: 11px;
          line-height: 1;
          font-weight: 700;
        }

        .mobile-icon-wrap {
          position: relative;
          display: inline-flex;
        }

        .mobile-icon-wrap .notification-count {
          position: absolute;
          top: -9px;
          right: -14px;
          min-width: 17px;
          height: 17px;
          padding: 0 4px;
          font-size: 9px;
        }

        .mobile-bottom-nav,
        .mobile-more-menu {
          display: none;
        }

        @media (max-width: 760px) {
          .mobile-bottom-nav {
            position: fixed;
            z-index: 1000;
            bottom: 0;
            left: 0;
            right: 0;
            min-height: 66px;
            padding: 7px 5px
              calc(7px + env(safe-area-inset-bottom));
            display: flex;
            align-items: center;
            justify-content: space-around;
            background: rgba(255, 255, 255, 0.97);
            border-top: 1px solid #e8ebe6;
            box-shadow: 0 -5px 22px rgba(25, 40, 30, 0.07);
            backdrop-filter: blur(14px);
          }

          .mobile-nav-item {
            flex: 1;
            min-width: 0;
            border: 0;
            background: transparent;
            color: #858d86;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 4px;
            padding: 5px 1px;
            font-size: 10px;
            font-weight: 500;
            text-decoration: none;
            cursor: pointer;
          }

          .mobile-nav-item.selected {
            color: #315d4b;
            font-weight: 700;
          }

          .mobile-more-menu {
            display: flex;
            flex-direction: column;
            position: absolute;
            right: 10px;
            bottom: calc(100% + 10px);
            width: 190px;
            padding: 8px;
            border: 1px solid #e5e8e2;
            border-radius: 14px;
            background: white;
            box-shadow: 0 8px 30px rgba(0, 0, 0, 0.13);
          }

          .mobile-more-menu button {
            display: flex;
            align-items: center;
            gap: 11px;
            width: 100%;
            padding: 12px;
            border: 0;
            border-radius: 9px;
            background: transparent;
            color: #35443b;
            text-align: left;
            font-size: 14px;
            cursor: pointer;
          }

          .mobile-more-menu button:hover {
            background: #f2f5f0;
          }

          .app-main {
            padding-bottom: calc(
              90px + env(safe-area-inset-bottom)
            );
          }
        }
      `}</style>
    </div>
  );
}