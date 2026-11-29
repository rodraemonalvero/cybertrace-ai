"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

const categories = [
  ["general", "General feedback"],
  ["bug", "Bug report"],
  ["feature", "Feature suggestion"],
  ["ai", "AI response quality"],
  ["jobs", "Job search experience"],
  ["usability", "Ease of use"],
];
const ratings = ["Very poor", "Poor", "Average", "Good", "Excellent"];

export default function FeedbackPage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [rating, setRating] = useState(0);
  const [category, setCategory] = useState("general");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);

  useEffect(() => {
    let active = true;
    async function checkUser() {
      try {
        const { data, error } = await createClient().auth.getUser();
        if (active) {
          setUserId(data.user?.id ?? null);
          if (error && error.name !== "AuthSessionMissingError") {
            setError("Unable to verify your session. Please sign in again.");
          }
        }
      } catch {
        if (active) setError("Unable to verify your session. Please try again.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void checkUser();
    return () => { active = false; };
  }, []);

  async function submitFeedback(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current || !userId || success) return;
    setError("");
    const cleaned = message.trim();
    if (rating < 1 || rating > 5 || cleaned.length < 10 || cleaned.length > 2000 || !categories.some(([value]) => value === category)) {
      setError("Select a rating and category, and enter 10–2,000 characters of feedback.");
      return;
    }
    pending.current = true;
    setSaving(true);
    try {
      const supabase = createClient();
      const { data, error: authError } = await supabase.auth.getUser();
      if (authError || !data.user || data.user.id !== userId) {
        setError("Your session has changed. Please refresh or sign in again.");
        return;
      }
      const { error: insertError } = await supabase.from("user_feedback").insert({
        user_id: data.user.id, rating, category, message: cleaned,
      });
      if (insertError) {
        setError(
          insertError.code === "P0001" &&
          insertError.message.startsWith("Daily feedback limit reached.")
            ? "You can submit up to three feedback messages per day. Please try again after midnight UTC."
            : "Unable to submit feedback. Please try again."
        );
        return;
      }
      setSuccess(true);
      setMessage("");
    } catch {
      setError("Unable to confirm submission. Please check your connection before trying again.");
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  return (
    <main className="ct-container mx-auto min-h-screen max-w-3xl px-4 py-10 text-slate-100">
      <Link href="/" className="ct-button-secondary inline-block mb-6">Back to Homepage</Link>
      <p className="text-sm font-semibold text-sky-400">CYBERTRACE AI · USER FEEDBACK</p>
      <h1 className="mt-2 text-3xl font-bold sm:text-4xl">Help us improve CyberTrace AI</h1>
      <p className="mt-3 text-slate-300">Share your experience and help us build a better career platform.</p>
      <section className="ct-card mt-8 p-5 sm:p-8">
        {loading ? <p role="status">Checking your session...</p> : !userId ? (
          <div className="space-y-4">
            <h2 className="text-xl font-semibold">Sign in to submit feedback</h2>
            <p className="text-slate-300">A registered account is required to submit feedback.</p>
            {error && <p role="alert" className="text-red-300">{error}</p>}
            <Link href="/login" className="ct-button-primary inline-block">Sign in</Link>
          </div>
        ) : success ? (
          <div role="status" className="space-y-4">
            <h2 className="text-xl font-semibold text-emerald-400">Thank you for your feedback!</h2>
            <p className="text-slate-300">Your feedback has been submitted for administrator review.</p>
            <Link href="/" className="ct-button-primary inline-block">Return to Homepage</Link>
          </div>
        ) : (
          <form onSubmit={submitFeedback} className="space-y-6">
            <fieldset disabled={saving}>
              <legend className="ct-label mb-3">Overall experience (required)</legend>
              <div className="flex flex-wrap gap-2">
                {ratings.map((label, index) => {
                  const value = index + 1;
                  return <label key={value} className="relative cursor-pointer rounded-lg focus-within:ring-2 focus-within:ring-sky-400">
                    <input type="radio" name="rating" value={value} checked={rating === value} onChange={() => setRating(value)} required className="sr-only" aria-label={`${value} star${value === 1 ? "" : "s"}: ${label}`} />
                    <span aria-hidden="true" className={`block px-2 py-1 text-4xl ${value <= rating ? "text-yellow-400" : "text-slate-400"}`}>{value <= rating ? "★" : "☆"}</span>
                  </label>;
                })}
              </div>
              <p className="mt-2 text-sm text-slate-300">{rating ? `${rating}/5 — ${ratings[rating - 1]}` : "Select a rating from 1 to 5 stars."}</p>
            </fieldset>
            <div>
              <label htmlFor="category" className="ct-label">Feedback category</label>
              <select id="category" className="ct-input mt-2 w-full bg-slate-900 text-slate-100" value={category} onChange={e => setCategory(e.target.value)} disabled={saving}>
                {categories.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="feedback-message" className="ct-label">Your feedback (required)</label>
              <textarea id="feedback-message" className="ct-input mt-2 w-full" rows={6} minLength={10} maxLength={2000} required value={message} onChange={e => setMessage(e.target.value)} disabled={saving} placeholder="Tell us what works well or what we can improve..." aria-describedby="feedback-count feedback-privacy" />
              <p id="feedback-count" className="mt-1 text-right text-xs text-slate-300">{message.length}/2000 characters · Minimum 10</p>
            </div>
            <p id="feedback-privacy" className="rounded-lg border border-slate-700 p-3 text-sm text-slate-300">Your feedback is linked to your account and available to authorized administrators. Please do not include passwords, API keys, or sensitive personal information.</p>
            {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
            <button type="submit" disabled={saving || rating === 0 || message.trim().length < 10} className="ct-button-primary w-full disabled:cursor-not-allowed disabled:opacity-50">{saving ? "Submitting..." : "Submit feedback"}</button>
          </form>
        )}
      </section>
    </main>
  );
}
