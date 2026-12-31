
"use client";
import { Suspense } from "react";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Brand } from "@/components/brand";

function VerifyEmailContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialEmail = searchParams.get("email") || "";

  const [email, setEmail] = useState(initialEmail);
  const [token, setToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function verify(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token: token.trim(),
        type: "signup",
      });

      if (error) throw error;

      setMessage("Email verified successfully!");
      router.replace("/discover");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verification failed.");
    } finally {
      setLoading(false);
    }
  }

  async function resendCode() {
    setLoading(true);
    setError("");
    setMessage("");

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: email.trim(),
      });

      if (error) throw error;
      setMessage("A new verification code has been sent to your email.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not resend code.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-top">
        <Brand />
        <Link href="/register">Back to registration</Link>
      </div>

      <section className="auth-card">
        <div className="eyebrow">ONE LAST STEP</div>
        <h1>Check your<br /><em>inbox.</em></h1>
        <p className="auth-sub">
          Enter the six-digit verification code sent to your email address.
        </p>

        <form onSubmit={verify}>
          <label className="field">
            <span>Email address</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>

          <label className="field">
            <span>Six-digit verification code</span>
            <input
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              pattern="[0-9]{6}"
              placeholder="000000"
              value={token}
              onChange={(e) => setToken(e.target.value.replace(/\D/g, ""))}
              required
            />
          </label>

          {error && <p role="alert" className="form-error">{error}</p>}
          {message && <p role="status" className="form-success">{message}</p>}

          <button
            className="button button-dark auth-submit"
            type="submit"
            disabled={loading}
          >
            {loading ? "Verifying..." : "Verify email ↗"}
          </button>
        </form>

        <button
          type="button"
          className="social-button"
          onClick={resendCode}
          disabled={loading || !email}
        >
          Resend verification code
        </button>
      </section>
    </main>
  );
}
export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="auth-page">
          Loading...
        </div>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  );
}