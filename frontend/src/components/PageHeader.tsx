"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import AccountMenu from "@/components/AccountMenu";
import useNavigationGuard from "@/hooks/useNavigationGuard";

type PageHeaderProps = {
  profileLink?: boolean;
  backHref?: string;
  backLabel?: string;
  unsaved?: boolean;
  busy?: boolean;
};

export default function PageHeader({
  profileLink = false,
  backHref = "/",
  backLabel = "Back to Home",
  unsaved = false,
  busy = false,
}: PageHeaderProps) {
  const [email, setEmail] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);
  const guard = useNavigationGuard({ unsaved, busy: busy || signingOut });

  useEffect(() => {
    let active = true;
    let revision = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const supabase = createClient();

    async function loadAccount() {
      const currentRevision = ++revision;
      try {
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (!active || currentRevision !== revision) return;
        setEmail(authError ? "" : user?.email ?? "");
      } catch {
        if (active && currentRevision === revision) setEmail("");
      }
    }

    void loadAccount();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (!active) return;
      revision += 1;
      if (timer) clearTimeout(timer);
      if (event === "SIGNED_OUT") {
        setEmail("");
        return;
      }
      timer = setTimeout(() => {
        if (active) void loadAccount();
      }, 0);
    });

    return () => {
      active = false;
      revision += 1;
      if (timer) clearTimeout(timer);
      subscription.unsubscribe();
    };
  }, []);

  function canNavigate() {
    if (pending.current) {
      window.alert("Please wait until the current operation is complete.");
      return false;
    }
    return guard.canNavigate();
  }

  async function handleSignOut() {
    if (!canNavigate()) return;
    if (!window.confirm("Sign out of CyberTrace AI?")) return;
    pending.current = true;
    setSigningOut(true);
    setError("");
    try {
      const supabase = createClient();
      const { error: signOutError } = await supabase.auth.signOut({ scope: "local" });
      if (signOutError) throw signOutError;
      guard.allowNextExit();
      setEmail("");
      window.location.replace("/");
    } catch {
      guard.resetExitPermission();
      setError("Unable to sign out. Please try again.");
      pending.current = false;
      setSigningOut(false);
    }
  }

  return (
    <header className="relative z-50 border-b border-[var(--border)] bg-background text-foreground">
      <div className="ct-container">
        <div className="flex flex-wrap items-center justify-between gap-4 py-5">
          <Link href="/" className="flex min-w-0 items-center gap-3 text-lg font-bold"
            onClick={(event) => { if (!canNavigate()) event.preventDefault(); }}>
            <Image src="/cybertrace-icon.png" alt="" width={40} height={40} className="shrink-0" />
            <span>CyberTrace{" "}<span className="text-sky-400">AI</span></span>
          </Link>
          <div className="flex w-full min-w-0 flex-wrap items-center gap-3 lg:w-auto lg:justify-end">
            <Link href={backHref} className="ct-button-secondary"
              onClick={(event) => { if (!canNavigate()) event.preventDefault(); }}>
              {backLabel}
            </Link>
            {profileLink && <Link href="/profile" className="ct-button-secondary" onClick={(event) => { if (!canNavigate()) event.preventDefault(); }}>My Profile</Link>}
            {email && (
              <AccountMenu key={email} email={email} onSignOut={handleSignOut}
                signingOut={signingOut} disabled={busy || signingOut} beforeNavigate={canNavigate} />
            )}
          </div>
        </div>
        {error && <p role="alert" className="pb-3 text-sm text-red-300">{error}</p>}
      </div>
    </header>
  );
}
