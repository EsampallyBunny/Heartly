
"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Brand } from "@/components/brand";
import { createClient } from "@/lib/supabase/client";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [dob, setDob] = useState("");
  const [password, setPassword] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function isAdult(value: string) {
    const birth = new Date(`${value}T00:00:00`);
    if (Number.isNaN(birth.getTime())) return false;

    const today = new Date();
    let age = today.getFullYear() - birth.getFullYear();
    if (
      today.getMonth() < birth.getMonth() ||
      (today.getMonth() === birth.getMonth() &&
        today.getDate() < birth.getDate())
    ) age--;

    return age >= 18;
  }

  async function register(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!isAdult(dob)) {
      setError("You must be at least 18 years old.");
      return;
    }

    if (!agreed) {
      setError("Please accept the Community Guidelines.");
      return;
    }

    setLoading(true);

    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: name.trim(),
            date_of_birth: dob,
          },
        },
      });

      if (error) throw error;

      if (data.session) {
        router.replace("/discover");
        router.refresh();
      } else {
        router.push(`/verify-email?email=${encodeURIComponent(email.trim())}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed.");
    } finally {
      setLoading(false);
    }
  }

  async function googleSignup() {
    setError("");
    setLoading(true);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=/discover`,
        },
      });

      if (error) throw error;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Google sign-up failed.");
      setLoading(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-top">
        <Brand />
        <Link href="/">Back to home</Link>
      </div>

      <section className="auth-card">
        <div className="eyebrow">YOUR NEXT CHAPTER</div>
        <h1>Start with<br /><em>a hello.</em></h1>
        <p className="auth-sub">
          Create your Heartly account. You must be 18 or older to join.
        </p>

        <form onSubmit={register}>
          <label className="field">
            <span>Your name</span>
            <input value={name} onChange={(e) => setName(e.target.value)}
              placeholder="What should we call you?" required />
          </label>

          <label className="field">
            <span>Email address</span>
            <input type="email" value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com" required />
          </label>

          <label className="field">
            <span>Date of birth</span>
            <input type="date" value={dob}
              onChange={(e) => setDob(e.target.value)}
              max={new Date().toISOString().split("T")[0]} required />
          </label>

          <label className="field">
            <span>Password</span>
            <input type="password" value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              minLength={8} autoComplete="new-password" required />
          </label>

          <label className="guidelines-agreement">
            <input type="checkbox" checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)} required />
            <span>
              I confirm I am 18 or older and agree to the{" "}
              <Link href="/community-guidelines" target="_blank">
                Community Guidelines
              </Link>.
            </span>
          </label>

          {error && <p role="alert" className="form-error">{error}</p>}

          <button className="button button-dark auth-submit"
            type="submit" disabled={loading}>
            {loading ? "Creating account..." : "Create my account ↗"}
          </button>
        </form>

        <div className="auth-divider">or continue with</div>

        <button className="social-button" type="button"
          onClick={googleSignup} disabled={loading}>
          <GoogleIcon /> Continue with Google
        </button>

        <p className="auth-foot">
          Already have an account? <Link href="/login">Log in</Link>
        </p>
      </section>
    </main>
  );
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.25 5.48-4.73 7.18l7.64 5.92c4.47-4.13 7.13-10.2 7.13-17.57z"/>
      <path fill="#FBBC05" d="M10.53 28.59a14.4 14.4 0 0 1 0-9.18l-7.98-6.19a24 24 0 0 0 0 21.56l7.98-6.19z"/>
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.91-5.78l-7.64-5.92c-2.13 1.43-4.86 2.28-8.27 2.28-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
    </svg>
  );
}
