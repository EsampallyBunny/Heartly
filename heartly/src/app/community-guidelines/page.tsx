
import Link from "next/link";
import { Brand } from "@/components/brand";

export default function CommunityGuidelinesPage() {
  return (
    <main className="auth-page">
      <div className="auth-top">
        <Brand />
        <Link href="/register">Back to registration</Link>
      </div>

      <section className="auth-card">
        <div className="eyebrow">THE HEARTLY COMMUNITY</div>
        <h1>
          Community
          <br />
          <em>Guidelines.</em>
        </h1>

        <p className="auth-sub">
          Heartly is for adults looking to build genuine connections.
          Help us keep it welcoming and safe.
        </p>

        <h3>1. Adults only</h3>
        <p>You must be at least 18 years old to create or use a Heartly account.</p>

        <h3>2. Be respectful</h3>
        <p>Treat every member with respect. Harassment, hate speech, threats, bullying and discrimination are not allowed.</p>

        <h3>3. Be genuine</h3>
        <p>Use your own identity and accurate information. Do not impersonate others or create misleading profiles.</p>

        <h3>4. Respect consent and boundaries</h3>
        <p>Do not pressure, threaten or repeatedly contact someone who has said no. Respect other members&apos; choices and privacy.</p>

        <h3>5. Keep content appropriate</h3>
        <p>Do not share illegal, exploitative, threatening or non-consensual content. Never share another person&apos;s private images or information without permission.</p>

        <h3>6. No scams or spam</h3>
        <p>Do not use Heartly to scam, defraud, advertise deceptively or solicit money from other members.</p>

        <h3>7. Report concerns</h3>
        <p>Report suspicious profiles, abusive messages or unsafe behaviour. Do not retaliate; use the platform&apos;s reporting tools.</p>

        <h3>8. Enforcement</h3>
        <p>Heartly may review reports and restrict, suspend or remove accounts that violate these guidelines.</p>

        <p className="auth-sub">
          By creating an account, you confirm that you are 18 or older and
          agree to follow these guidelines.
        </p>

        <Link className="button button-dark auth-submit" href="/register">
          Back to create account
        </Link>
      </section>
    </main>
  );
}

