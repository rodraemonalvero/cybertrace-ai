
"use client";

import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  useId,
  type MouseEvent,
} from "react";
import { createClient } from "@/lib/supabase/client";

type AccountMenuProps = {
  email: string;
  onSignOut: () => void | Promise<void>;
  signingOut?: boolean;
  disabled?: boolean;
  beforeNavigate?: () => boolean;
};

export default function AccountMenu({
  email,
  onSignOut,
  signingOut = false,
  disabled = false,
  beforeNavigate,
}: AccountMenuProps) {
  const [open, setOpen] = useState(false);
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<
    "checking" | "admin" | "member" | "unknown"
  >("checking");

  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  const blocked = disabled || signingOut;

  useEffect(() => {
    let active = true;

    async function loadAccount() {
      setFullName("");
      setRole("checking");

      try {
        const supabase = createClient();

        const {
          data: { user },
          error,
        } = await supabase.auth.getUser();

        if (!active) return;

        if (error || !user || user.email !== email) {
          setRole("unknown");
          return;
        }

        const [profile, administrator] =
          await Promise.all([
            supabase
              .from("career_profiles")
              .select("full_name")
              .eq("user_id", user.id)
              .maybeSingle(),

            supabase
              .from("admin_users")
              .select("user_id")
              .eq("user_id", user.id)
              .maybeSingle(),
          ]);

        if (!active) return;

        if (
          !profile.error &&
          typeof profile.data?.full_name === "string"
        ) {
          setFullName(profile.data.full_name.trim());
        }

        if (administrator.error) {
          setRole("unknown");
        } else {
          setRole(
            administrator.data ? "admin" : "member"
          );
        }
      } catch {
        if (active) setRole("unknown");
      }
    }

    void loadAccount();

    return () => {
      active = false;
    };
  }, [email]);

  useEffect(() => {
    function outside(event: PointerEvent) {
      if (
        !root.current?.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    document.addEventListener("pointerdown", outside);

    return () => {
      document.removeEventListener(
        "pointerdown",
        outside
      );
    };
  }, []);

  const initial = (
    fullName || email || "U"
  ).charAt(0).toUpperCase();

  const roleLabel =
    role === "admin"
      ? "Administrator"
      : role === "member"
        ? "Member"
        : role === "checking"
          ? "Checking account..."
          : "Role unavailable";

  const links = [
    {
      href: "/profile",
      label: "My Career Profile",
    },
    {
      href: "/#career-overview",
      label: "Career Overview",
    },
    {
      href: "/privacy#account",
      label: "Account Settings",
    },
    {
      href: "/privacy#billing",
      label: "Subscription & Billing",
    },
    {
      href: "/privacy#security",
      label: "Privacy & Security",
    },
    {
      href: "/help",
      label: "Help & Support",
    },
    {
      href: "/feedback",
      label: "Feedback & Suggestions",
    },
  ];

  const linkClass =
    "block w-full rounded-lg px-3 py-2.5 text-left text-sm text-slate-200 hover:bg-slate-800 hover:text-sky-300 focus-visible:outline-2 focus-visible:outline-sky-400";

  const disabledLinkClass =
    "block w-full cursor-not-allowed rounded-lg px-3 py-2.5 text-left text-sm text-slate-400 opacity-50";

  function close() {
    setOpen(false);
  }

  function handleNavigation(
    event: MouseEvent<HTMLAnchorElement>
  ) {
    if (blocked) {
      event.preventDefault();
      return;
    }

    if (
      beforeNavigate &&
      !beforeNavigate()
    ) {
      event.preventDefault();
      return;
    }

    close();
  }

  async function handleSignOut() {
    if (blocked) return;

    close();
    await onSignOut();
  }

  return (
    <div
      ref={root}
      className="relative min-w-0 max-w-full text-sm"
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          close();
          trigger.current?.focus();
        }
      }}
    >
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-label={`My Account, ${email}`}
        onClick={() => setOpen((current) => !current)}
        className="ct-button-secondary max-w-full"
      >
        <span
          aria-hidden="true"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-white"
        >
          {initial}
        </span>

        <span className="min-w-0 text-left">
          <span className="block max-w-36 truncate text-sm font-medium">
            {fullName || "My Account"}
          </span>

          <span className="block max-w-36 truncate text-xs ct-muted">
            {email}
          </span>
        </span>

        <svg
          aria-hidden="true"
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className={`shrink-0 ${
            open ? "rotate-180" : ""
          }`}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open && (
        <div
          id={panelId}
          className="absolute left-0 right-auto top-full z-50 mt-2 w-72 max-w-[calc(100vw-2rem)] max-h-[65dvh] overflow-y-auto overscroll-contain rounded-xl border border-[var(--border)] bg-surface p-2 shadow-xl lg:left-auto lg:right-0"
        >
          <div className="flex items-start gap-3 px-3 py-4">
            <span
              aria-hidden="true"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary font-semibold text-white"
            >
              {initial}
            </span>

            <div className="min-w-0 flex-1">
              <p className="break-words font-semibold">
                {fullName || "My Account"}
              </p>

              <p className="mt-1 break-all text-xs ct-muted">
                {email}
              </p>

              <p className="mt-1 text-xs font-medium text-sky-400">
                {roleLabel}
              </p>
            </div>
          </div>

          {blocked && (
            <p
              role="status"
              className="border-t border-[var(--border)] px-3 py-3 text-xs text-sky-300"
            >
              {signingOut
                ? "Signing out of your account..."
                : "Please wait for the current operation to finish."}
            </p>
          )}

          <div className="border-t border-[var(--border)] py-2">
            {links.map((item) =>
              blocked ? (
                <span
                  key={item.href}
                  role="link"
                  aria-disabled="true"
                  className={disabledLinkClass}
                >
                  {item.label}
                </span>
              ) : (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={handleNavigation}
                  className={linkClass}
                >
                  {item.label}
                </Link>
              )
            )}
          </div>

          {role === "admin" && (
            <div className="border-t border-[var(--border)] py-2">
              {blocked ? (
                <span
                  role="link"
                  aria-disabled="true"
                  className={disabledLinkClass}
                >
                  Admin Dashboard
                </span>
              ) : (
                <Link
                  href="/admin"
                  onClick={handleNavigation}
                  className={`${linkClass} font-medium text-sky-400`}
                >
                  Admin Dashboard
                </Link>
              )}
            </div>
          )}

          <div className="border-t border-[var(--border)] pt-2">
            <button
              type="button"
              disabled={blocked}
              onClick={() => void handleSignOut()}
              className={`${linkClass} flex items-center gap-3 text-red-300 hover:bg-red-950/30 hover:text-red-200 disabled:cursor-not-allowed disabled:opacity-50`}
            >
              <svg
                aria-hidden="true"
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M10 17l5-5-5-5" />
                <path d="M15 12H3" />
                <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
              </svg>

              {signingOut
                ? "Signing out..."
                : "Sign Out"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
