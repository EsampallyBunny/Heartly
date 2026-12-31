"use client";

import { useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { ShieldCheck, Sun, Moon } from "lucide-react";

type Theme = "light" | "dark";

export default function SettingsPage() {
  const [theme, setTheme] = useState<Theme>("light");

  useEffect(() => {
    const savedTheme =
      document.documentElement.dataset.theme;

    if (savedTheme === "dark") {
      setTheme("dark");
    }
  }, []);

  function changeTheme(nextTheme: Theme) {
    setTheme(nextTheme);

    document.documentElement.dataset.theme = nextTheme;

    try {
      localStorage.setItem("heartly-theme", nextTheme);
    } catch {
      // Theme still works for the current session.
    }
  }

  return (
    <AppShell active="Settings">
      <div className="page-heading">
        <div>
          <div className="eyebrow-text">
            YOUR ACCOUNT, YOUR CHOICES
          </div>

          <h1>Settings & safety</h1>

          <p>
            Manage your experience and keep your boundaries.
          </p>
        </div>
      </div>

      <div className="form-card appearance-card">
        <h3>Appearance</h3>

        <p className="form-note">
          Choose your preferred theme.
        </p>

        <div className="theme-options">
          <button
            type="button"
            className={`theme-option ${
              theme === "light" ? "selected" : ""
            }`}
            aria-pressed={theme === "light"}
            onClick={() => changeTheme("light")}
          >
            <Sun size={22} />
            <span>Light mode</span>
          </button>

          <button
            type="button"
            className={`theme-option ${
              theme === "dark" ? "selected" : ""
            }`}
            aria-pressed={theme === "dark"}
            onClick={() => changeTheme("dark")}
          >
            <Moon size={22} />
            <span>Dark mode</span>
          </button>
        </div>
      </div>

      <div className="form-card">
        <h3 style={{ fontSize: 15 }}>
          Privacy and safety
        </h3>

        <p className="form-note">
          Heartly will include block and report controls,
          profile visibility settings, and account deletion.
        </p>

        <div className="safety-note">
          <ShieldCheck />

          <div>
            <b>Your comfort comes first</b>
            <span>
              You can choose who gets to connect with you.
            </span>
          </div>
        </div>

        <p className="form-note" style={{ marginTop: 20 }}>
          These controls will become active after account setup.
        </p>
      </div>
    </AppShell>
  );
}