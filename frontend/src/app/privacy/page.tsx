
"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import ChangePassword from "@/components/ChangePassword";

export default function PrivacyPage() {
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [createdAt, setCreatedAt] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const pending = useRef(false);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const { data, error } =
          await createClient().auth.getUser();

        if (!active) return;

        if (
          error &&
          error.name !== "AuthSessionMissingError"
        ) {
          setError(
            "Unable to verify your session. Please sign in again."
          );
        }

        setUserId(data.user?.id ?? null);
        setEmail(data.user?.email ?? "");
        setCreatedAt(data.user?.created_at ?? "");
      } catch {
        if (active) {
          setError("Unable to verify your session.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();

    return () => {
      active = false;
    };
  }, []);

  async function downloadData() {
    if (pending.current || !userId) return;

    pending.current = true;
    setBusy(true);
    setError("");
    setNotice("");

    try {
      const supabase = createClient();

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (
        authError ||
        !user ||
        user.id !== userId
      ) {
        throw new Error("Session changed");
      }

      async function readRows(
        table: string,
        order: string
      ) {
        const rows: unknown[] = [];
        const size = 100;

        for (
          let offset = 0;
          ;
          offset += size
        ) {
          const { data, error } = await supabase
            .from(table)
            .select("*")
            .eq("user_id", user!.id)
            .order(order)
            .range(offset, offset + size - 1);

          if (error || !data) {
            throw new Error("Export failed");
          }

          rows.push(...data);

          if (data.length < size) return rows;
        }
      }

      const [
        profiles,
        jobs,
        applications,
        feedback,
        roles,
      ] = await Promise.all([
        readRows("career_profiles", "user_id"),
        readRows("saved_jobs", "id"),
        readRows("job_applications", "id"),
        readRows("user_feedback", "id"),
        readRows("admin_users", "user_id"),
      ]);

      const {
        data: latest,
        error: latestError,
      } = await supabase.auth.getUser();

      if (
        latestError ||
        latest.user?.id !== user.id
      ) {
        throw new Error("Session changed");
      }

      const payload = {
        exported_at: new Date().toISOString(),
        account: {
          id: user.id,
          email: user.email,
          created_at: user.created_at,
          last_sign_in_at: user.last_sign_in_at,
          role: roles.length
            ? "administrator"
            : "member",
        },
        career_profiles: profiles,
        saved_jobs: jobs,
        job_applications: applications,
        user_feedback: feedback,
      };

      const url = URL.createObjectURL(
        new Blob(
          [JSON.stringify(payload, null, 2)],
          { type: "application/json" }
        )
      );

      const anchor =
        document.createElement("a");

      anchor.href = url;
      anchor.download =
        "cybertrace-my-data.json";

      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();

      window.setTimeout(
        () => URL.revokeObjectURL(url),
        1000
      );

      setNotice(
        "Your data has been prepared for download. Keep the file somewhere safe."
      );
    } catch {
      setError(
        "Unable to export your data. Please check your session and connection, then try again."
      );
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  const memberSince = createdAt
    ? new Date(createdAt).toLocaleDateString(
        "en-US",
        {
          month: "long",
          day: "numeric",
          year: "numeric",
        }
      )
    : "Not available";

  const disabledButton =
    "rounded-lg border border-slate-700 px-4 py-2.5 text-sm text-slate-400 opacity-60 cursor-not-allowed";

  return (
    <main className="ct-container py-8 text-slate-100">
      <div className="mx-auto max-w-4xl space-y-6">

        <Link
          href="/"
          className="ct-button-secondary inline-block"
        >
          Back to Homepage
        </Link>

        <header className="space-y-3">
          <p className="text-sm font-semibold tracking-wide text-sky-400">
            CYBERTRACE AI / SETTINGS
          </p>

          <h1 className="ct-heading text-3xl font-bold sm:text-4xl">
            Privacy &amp; Account Settings
          </h1>

          <p className="text-slate-300">
            Manage your account, security,
            subscription and personal information
            in one place.
          </p>
        </header>

        <nav
          aria-label="Account settings sections"
          className="flex flex-wrap gap-2"
        >
          {[
            ["Account", "#account"],
            ["Security", "#security"],
            ["Billing", "#billing"],
            ["My Data", "#my-data"],
            ["Privacy", "#privacy-policy"],
            ["Delete Account", "#delete-account"],
          ].map(([label, href]) => (
            <a
              key={href}
              href={href}
              className="rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300 hover:border-sky-400 hover:text-sky-400"
            >
              {label}
            </a>
          ))}
        </nav>

        {error && (
          <p
            role="alert"
            className="rounded-lg border border-red-900 bg-red-950/30 p-4 text-sm text-red-300"
          >
            {error}
          </p>
        )}

        {/* ACCOUNT INFORMATION */}

        <section
          id="account"
          className="ct-card scroll-mt-24 space-y-4 p-5 sm:p-6"
        >
          <h2 className="text-xl font-semibold">
            Account Information
          </h2>

          <p className="text-sm text-slate-300">
            View your registered account details.
          </p>

          {loading ? (
            <p role="status">
              Checking your account...
            </p>
          ) : userId ? (
            <div className="grid gap-4 sm:grid-cols-2">

              <div className="rounded-xl border border-slate-700 bg-slate-950/40 p-4">
                <p className="text-sm text-slate-400">
                  Registered email
                </p>
                <p className="mt-2 break-all font-medium">
                  {email || "Not available"}
                </p>
              </div>

              <div className="rounded-xl border border-slate-700 bg-slate-950/40 p-4">
                <p className="text-sm text-slate-400">
                  Member since
                </p>
                <p className="mt-2 font-medium">
                  {memberSince}
                </p>
              </div>

            </div>
          ) : (
            <Link
              href="/login"
              className="ct-button-primary inline-block"
            >
              Sign In
            </Link>
          )}
        </section>

        {/* ACCOUNT SECURITY */}

        <section
          id="security"
          className="ct-card scroll-mt-24 space-y-4 p-5 sm:p-6"
        >
          <h2 className="text-xl font-semibold">
            Account Security
          </h2>

          <p className="text-sm text-slate-300">
            Keep your account secure by using a
            strong, unique password.
          </p>

          {loading ? (
            <p role="status">
              Checking your account...
            </p>
          ) : userId ? (
            <ChangePassword key={userId} userId={userId} />
          ) : (
            <Link
              href="/login"
              className="ct-button-secondary inline-block"
            >
              Sign in to manage security
            </Link>
          )}
        </section>

        {/* SUBSCRIPTION AND BILLING */}

        <section
          id="billing"
          className="ct-card scroll-mt-24 space-y-4 p-5 sm:p-6"
        >
          <h2 className="text-xl font-semibold">
            Subscription &amp; Billing
          </h2>

          <p className="text-sm text-slate-300">
            Manage your membership, subscription
            and billing information.
          </p>

          <div className="rounded-xl border border-sky-900 bg-sky-950/20 p-4">
            <p className="font-medium text-sky-300">
              Subscription services coming soon
            </p>

            <p className="mt-2 text-sm leading-6 text-slate-300">
              Paid subscriptions are not available
              yet. You will be able to view available
              plans and manage your subscription
              when billing is launched.
            </p>
          </div>

          <button
            type="button"
            disabled
            className={disabledButton}
          >
            Manage Subscription
          </button>
        </section>

        {/* PERSONAL DATA */}

        <section
          id="my-data"
          className="ct-card scroll-mt-24 space-y-5 p-5 sm:p-6"
        >
          <h2 className="text-xl font-semibold">
            Personal Data Management
          </h2>

          <div className="space-y-3">
            <h3 className="font-medium">
              Your Career Profile
            </h3>

            <p className="text-sm text-slate-300">
              Review and update your saved skills,
              experience and career information.
            </p>

            <Link
              href={userId ? "/profile" : "/login"}
              className="ct-button-secondary inline-block"
            >
              Manage Career Profile
            </Link>
          </div>

          <hr className="border-slate-700" />

          <div className="space-y-3">
            <h3 className="font-medium">
              Download Your Data
            </h3>

            <p className="text-sm leading-6 text-slate-300">
              Download a copy of your account details,
              career profile, saved jobs, applications
              and feedback in JSON format.
            </p>

            <p className="text-sm text-slate-400">
              Passwords, session tokens, temporary
              browser drafts and external provider
              records are not included.
            </p>

            {loading ? (
              <p role="status">
                Checking your session...
              </p>
            ) : userId ? (
              <button
                type="button"
                onClick={downloadData}
                disabled={busy}
                className="ct-button-primary disabled:opacity-50"
              >
                {busy
                  ? "Preparing your data..."
                  : "Download My Data"}
              </button>
            ) : (
              <Link
                href="/login"
                className="ct-button-primary inline-block"
              >
                Sign in to download your data
              </Link>
            )}

            {notice && (
              <p
                role="status"
                className="text-sm text-sky-300"
              >
                {notice}
              </p>
            )}
          </div>
        </section>

        {/* PRIVACY AND AI TRANSPARENCY */}

        <section
          id="privacy-policy"
          className="ct-card scroll-mt-24 space-y-4 p-5 sm:p-6"
        >
          <h2 className="text-xl font-semibold">
            Privacy &amp; AI Transparency
          </h2>

          <p className="text-sm leading-6 text-slate-300">
            Understand what information we collect
            and how it is used. This notice describes
            the current academic prototype of
            CyberTrace AI.
          </p>

          <details className="rounded-lg border border-slate-700 p-4">
            <summary className="cursor-pointer font-medium">
              What information do we collect?
            </summary>

            <p className="mt-3 text-sm leading-6 text-slate-300">
              We collect account details, saved
              career information, bookmarked jobs,
              application notes and feedback.
              We also record operational API
              statistics such as request status,
              token counts and estimated costs.
            </p>
          </details>

          <details className="rounded-lg border border-slate-700 p-4">
            <summary className="cursor-pointer font-medium">
              How is my information used?
            </summary>

            <p className="mt-3 text-sm leading-6 text-slate-300">
              Your information helps provide career
              tools, save your progress and improve
              the platform. Authorized administrators
              may review feedback and limited account
              and operational information.
            </p>
          </details>

          <details className="rounded-lg border border-slate-700 p-4">
            <summary className="cursor-pointer font-medium">
              How does AI use my information?
            </summary>

            <p className="mt-3 text-sm leading-6 text-slate-300">
              When you use AI-powered features,
              relevant information you provide may
              be processed by Google Gemini or the
              configured local AI model.
              AI-generated results may contain errors
              and should be reviewed before use.
              Never enter passwords, API keys or
              unnecessary sensitive information
              into career tools.
            </p>
          </details>

          <details className="rounded-lg border border-slate-700 p-4">
            <summary className="cursor-pointer font-medium">
              Which external services are used?
            </summary>

            <p className="mt-3 text-sm leading-6 text-slate-300">
              Supabase provides authentication and
              database services. JSearch processes
              job search terms and filters.
              AI and hosting providers may process
              relevant requests and technical logs.
              External providers have their own
              privacy and retention practices.
            </p>
          </details>

          <details className="rounded-lg border border-slate-700 p-4">
            <summary className="cursor-pointer font-medium">
              How long is my information retained?
            </summary>

            <p className="mt-3 text-sm leading-6 text-slate-300">
              Saved records remain in your account
              until removed. Copies in backups,
              external provider systems or downloaded
              files may remain separately.
              Retention periods and provider policies
              are being reviewed before public release.
            </p>
          </details>

          <details className="rounded-lg border border-slate-700 p-4">
            <summary className="cursor-pointer font-medium">
              Can I manage or remove my information?
            </summary>

            <p className="mt-3 text-sm leading-6 text-slate-300">
              You can update your career profile
              and download your saved information.
              Permanent account deletion is currently
              undergoing security and production
              readiness testing.
              You may contact support for assistance.
            </p>
          </details>
        </section>

        {/* ACCOUNT DELETION */}

        <section
          id="delete-account"
          className="ct-card scroll-mt-24 space-y-4 border border-red-900 p-5 sm:p-6"
        >
          <p className="text-xs font-semibold uppercase tracking-wider text-red-300">
            Danger Zone
          </p>

          <h2 className="text-xl font-semibold text-red-300">
            Delete Your Account
          </h2>

          <p className="text-sm leading-6 text-slate-300">
            Permanent account deletion removes
            your account and associated saved records.
            This action cannot be undone.
          </p>

          <p className="text-sm text-slate-400">
            We recommend downloading your data
            before deleting your account.
          </p>

          <button
            type="button"
            disabled
            className="cursor-not-allowed rounded-lg border border-red-900 px-4 py-2.5 text-sm font-medium text-red-300 opacity-50"
          >
            Delete My Account
          </button>

          <p className="text-sm text-slate-400">
            Account deletion is temporarily unavailable
            while we complete production security
            and subscription safeguards.
          </p>
        </section>

        {/* SUPPORT */}

        <section className="ct-card space-y-3 p-5 sm:p-6">
          <h2 className="text-xl font-semibold">
            Need Help?
          </h2>

          <p className="text-sm text-slate-300">
            Have questions about your account,
            privacy or personal information?
            We are here to help.
          </p>

          <Link
            href="/feedback"
            className="ct-button-secondary inline-block"
          >
            Contact Support
          </Link>

          <Link
            href="/help"
            className="ml-4 inline-block text-sm text-sky-400 underline"
          >
            Help Center
          </Link>
        </section>

        <footer className="py-4 text-center text-xs text-slate-400">
          CyberTrace AI | Privacy &amp; Account Settings
        </footer>

      </div>
    </main>
  );
}

