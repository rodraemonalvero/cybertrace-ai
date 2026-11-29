
"use client";

import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

export default function ChangePassword({
  userId,
}: {
  userId: string;
}) {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [visible, setVisible] = useState(false);
  const [nonce, setNonce] = useState("");
  const [needsCode, setNeedsCode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const pending = useRef(false);

  const requirements = [
    {
      label: "At least 12 characters",
      valid: password.length >= 12,
    },
    {
      label: "One uppercase letter",
      valid: /[A-Z]/.test(password),
    },
    {
      label: "One lowercase letter",
      valid: /[a-z]/.test(password),
    },
    {
      label: "One number",
      valid: /[0-9]/.test(password),
    },
    {
      label: "One symbol",
      valid: /[^A-Za-z0-9\s]/.test(password),
    },
  ];

  const strong = requirements.every(
    (item) => item.valid
  );

  const matches =
    password.length > 0 && password === confirm;

  const canSubmit =
    Boolean(current) &&
    strong &&
    matches &&
    current !== password &&
    (!needsCode || Boolean(nonce.trim())) &&
    !busy;

  function clearFields() {
    setCurrent("");
    setPassword("");
    setConfirm("");
    setNonce("");
    setNeedsCode(false);
    setVisible(false);
  }

  function cancel() {
    if (pending.current) return;

    clearFields();
    setError("");
    setNotice("");
    setOpen(false);
  }

  async function updatePassword(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!canSubmit || pending.current) return;

    pending.current = true;
    setBusy(true);
    setError("");
    setNotice("");

    try {
      const supabase = createClient();

      const {
        data: identity,
        error: identityError,
      } = await supabase.auth.getUser();

      if (
        identityError ||
        !identity.user ||
        identity.user.id !== userId
      ) {
        clearFields();
        setError(
          "Your session has changed. Please sign in again."
        );
        return;
      }

      const { error: updateError } =
        await supabase.auth.updateUser({
          password,
          current_password: current,
          ...(needsCode
            ? { nonce: nonce.trim() }
            : {}),
        });

      if (updateError) {
        if (
          updateError.code ===
          "reauthentication_needed"
        ) {
          const { error: codeError } =
            await supabase.auth.reauthenticate();

          if (codeError) {
            setError(
              "Unable to request a verification code. Please try again later."
            );
            return;
          }

          setNeedsCode(true);
          setNonce("");
          setNotice(
            "Check your email for a verification code, then enter it below."
          );
          return;
        }

        if (
          updateError.code ===
          "reauthentication_not_valid"
        ) {
          setNonce("");
          setError(
            "The verification code is invalid or expired. Cancel and try again."
          );
          return;
        }

        if (
          updateError.code === "weak_password"
        ) {
          setError(
            "Your new password does not meet the security requirements."
          );
          return;
        }

        if (
          updateError.code === "same_password"
        ) {
          setError(
            "Choose a password different from your current password."
          );
          return;
        }

        if (updateError.status === 429) {
          setError(
            "Too many attempts. Please wait before trying again."
          );
          return;
        }

        setError(
          "Unable to change your password. Check your current password and try again."
        );
        return;
      }

      clearFields();
      setOpen(false);

      setNotice(
        "Your password has been changed successfully."
      );
    } catch {
      setError(
        "Unable to complete the request. Please check your connection."
      );
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  const inputClass =
    "mt-2 w-full rounded-lg border border-slate-700 bg-slate-950/50 px-4 py-3 text-slate-100 outline-none focus:border-sky-400 disabled:opacity-50";

  return (
    <div className="space-y-4">
      {!open ? (
        <button
          type="button"
          className="ct-button-secondary"
          onClick={() => {
            setNotice("");
            setError("");
            setOpen(true);
          }}
        >
          Change Password
        </button>
      ) : (
        <form
          onSubmit={updatePassword}
          className="space-y-5 rounded-xl border border-slate-700 bg-slate-950/30 p-4 sm:p-5"
        >
          <h3 className="text-lg font-semibold">
            Change Your Password
          </h3>

          <div>
            <label
              htmlFor="current-password"
              className="text-sm font-medium"
            >
              Current password
            </label>

            <input
              id="current-password"
              type={visible ? "text" : "password"}
              autoComplete="current-password"
              value={current}
              onChange={(e) =>
                setCurrent(e.target.value)
              }
              placeholder="Enter current password"
              disabled={busy}
              required
              className={inputClass}
            />
          </div>

          <div>
            <label
              htmlFor="new-password"
              className="text-sm font-medium"
            >
              New password
            </label>

            <input
              id="new-password"
              type={visible ? "text" : "password"}
              autoComplete="new-password"
              value={password}
              onChange={(e) =>
                setPassword(e.target.value)
              }
              placeholder="Create a strong password"
              minLength={12}
              disabled={busy}
              required
              className={inputClass}
            />
          </div>

          <div className="space-y-2 rounded-lg border border-slate-700 p-4">
            <p className="text-sm font-medium">
              Password requirements
            </p>

            {requirements.map((item) => (
              <p
                key={item.label}
                className={`text-sm ${
                  item.valid
                    ? "text-sky-300"
                    : "text-slate-400"
                }`}
              >
                {item.valid ? "\u2713" : "\u25CB"}{" "}
                {item.label}
              </p>
            ))}
          </div>

          <div>
            <label
              htmlFor="confirm-new-password"
              className="text-sm font-medium"
            >
              Confirm new password
            </label>

            <input
              id="confirm-new-password"
              type={visible ? "text" : "password"}
              autoComplete="new-password"
              value={confirm}
              onChange={(e) =>
                setConfirm(e.target.value)
              }
              placeholder="Re-enter new password"
              disabled={busy}
              required
              className={inputClass}
            />

            {confirm && (
              <p
                className={`mt-2 text-sm ${
                  matches
                    ? "text-sky-300"
                    : "text-red-300"
                }`}
              >
                {matches
                  ? "Passwords match."
                  : "Passwords do not match."}
              </p>
            )}

            {current &&
              password &&
              current === password && (
                <p className="mt-2 text-sm text-red-300">
                  Your new password must be different
                  from your current password.
                </p>
              )}
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-300">
            <input
              type="checkbox"
              checked={visible}
              onChange={(e) =>
                setVisible(e.target.checked)
              }
              disabled={busy}
              className="accent-sky-500"
            />
            Show passwords
          </label>

          {needsCode && (
            <div className="rounded-lg border border-sky-800 p-4">
              <label
                htmlFor="password-code"
                className="text-sm font-medium"
              >
                Email verification code
              </label>

              <p className="mt-2 text-sm text-slate-300">
                Enter the verification code sent
                to your registered email.
              </p>

              <input
                id="password-code"
                type="text"
                autoComplete="one-time-code"
                inputMode="numeric"
                value={nonce}
                onChange={(e) =>
                  setNonce(e.target.value)
                }
                disabled={busy}
                required
                className={inputClass}
              />
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={!canSubmit}
              className="ct-button-primary disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy
                ? "Updating..."
                : "Update Password"}
            </button>

            <button
              type="button"
              onClick={cancel}
              disabled={busy}
              className="ct-button-secondary disabled:opacity-50"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-red-900 p-3 text-sm text-red-300"
        >
          {error}
        </p>
      )}

      {notice && (
        <p
          role="status"
          className="rounded-lg border border-sky-800 p-3 text-sm text-sky-300"
        >
          {notice}
        </p>
      )}
    </div>
  );
}
