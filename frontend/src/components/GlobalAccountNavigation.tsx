
"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import AccountMenu from "@/components/AccountMenu";

const excludedRoutes = [
  "/",
  "/login",
  "/register",
  "/auth",
  "/profile",
  "/admin",
  "/applications",
  "/cover-letter",
  "/import",
  "/interview",
  "/resume",
  "/saved-jobs",
];

function isExcluded(pathname: string) {
  return excludedRoutes.some(
    (route) =>
      pathname === route ||
      (route !== "/" &&
        pathname.startsWith(`${route}/`))
  );
}

export default function GlobalAccountNavigation() {
  const pathname = usePathname();

  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState("");

  const pending = useRef(false);

  const excluded = isExcluded(pathname);

  useEffect(() => {
    if (excluded) {
      setEmail("");
      setLoading(true);
      setError("");
      return;
    }

    let active = true;
    let revision = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const supabase = createClient();

    async function loadAccount() {
      const currentRevision = ++revision;

      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (!active || currentRevision !== revision) {
          return;
        }

        if (authError || !user || !user.email) {
          setEmail("");
        } else {
          setEmail(user.email);
        }
      } catch {
        if (active && currentRevision === revision) {
          setEmail("");
        }
      } finally {
        if (active && currentRevision === revision) {
          setLoading(false);
        }
      }
    }

    void loadAccount();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (!active) return;

      revision += 1;

      if (timer) {
        clearTimeout(timer);
      }

      if (event === "SIGNED_OUT") {
        setEmail("");
        setLoading(false);
        return;
      }

      timer = setTimeout(() => {
        if (active) {
          void loadAccount();
        }
      }, 0);
    });

    return () => {
      active = false;
      revision += 1;

      if (timer) {
        clearTimeout(timer);
      }

      subscription.unsubscribe();
    };
  }, [excluded]);

  async function handleSignOut() {
    if (pending.current || signingOut) return;

    const confirmed = window.confirm(
      "Sign out of CyberTrace AI? Make sure you have saved or downloaded any work you want to keep."
    );

    if (!confirmed) return;

    pending.current = true;
    setSigningOut(true);
    setError("");

    try {
      const supabase = createClient();

      const { error: signOutError } =
        await supabase.auth.signOut({
          scope: "local",
        });

      if (signOutError) {
        throw signOutError;
      }

      setEmail("");

      window.location.replace("/");
    } catch {
      setError(
        "Unable to sign out. Please try again."
      );

      setSigningOut(false);
      pending.current = false;
    }
  }

  if (excluded || loading || !email) {
    return null;
  }

  return (
    <div className="relative z-50 border-b border-[var(--border)] bg-background text-foreground">
      <div className="ct-container">
        <div className="flex flex-wrap items-center justify-between gap-3 py-3">
          <Link
            href="/"
            className="flex min-w-0 items-center gap-3"
            aria-label="CyberTrace AI homepage"
          >
            <Image
              src="/cybertrace-icon.png"
              alt=""
              width={40}
              height={40}
              className="shrink-0"
            />

            <span className="text-xl font-bold">
              CyberTrace{" "}
              <span className="text-sky-400">
                AI
              </span>
            </span>
          </Link>

          <div className="flex w-full min-w-0 justify-start lg:w-auto lg:justify-end">
            <AccountMenu
              key={email}
              email={email}
              onSignOut={handleSignOut}
              signingOut={signingOut}
              disabled={signingOut}
            />
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="pb-3 text-sm text-red-300"
          >
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
