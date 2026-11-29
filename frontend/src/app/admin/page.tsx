"use client";
import PageHeader from "@/components/PageHeader";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

type Access = "loading" | "guest" | "denied" | "allowed" | "error";
const sections = [
  ["Platform Settings", "Manage membership options and usage limits."],
];

export default function AdminPage() {
  const [access, setAccess] = useState<Access>("loading");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const supabase = createClient();
    let active = true;
    let revision = 0;
    async function verify() {
      const current = ++revision;
      const update = (value: Access) => {
        if (active && current === revision) setAccess(value);
      };
      update("loading");
      try {
        const { data: { user }, error } = await supabase.auth.getUser();
        if (!user) { update(error && error.name !== "AuthSessionMissingError" ? "error" : "guest"); return; }
        if (error) { update("error"); return; }
        const result = await supabase.from("admin_users").select("user_id").eq("user_id", user.id).maybeSingle();
        if (result.error) { update("error"); return; }
        update(result.data?.user_id === user.id ? "allowed" : "denied");
      } catch { update("error"); }
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") { ++revision; setAccess("guest"); }
      else if (event === "SIGNED_IN" || event === "USER_UPDATED" || event === "TOKEN_REFRESHED") {
        ++revision; setAccess("loading");
        clearTimeout(timer); timer = setTimeout(() => { if (active) void verify(); }, 0);
      }
    });
    void verify();
    const onFocus = () => { void verify(); };
    window.addEventListener("focus", onFocus);
    return () => { active = false; ++revision; clearTimeout(timer); subscription.unsubscribe(); window.removeEventListener("focus", onFocus); };
  }, [attempt]);

  return (
    <main className="min-h-screen bg-[#080F1E] text-slate-100"><PageHeader backLabel="Back to Homepage" />
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        
        {access !== "allowed" ? (
          <section className="ct-card mx-auto max-w-lg p-8 text-center" aria-live="polite">
            <h1 className="mb-3 text-2xl font-bold">{access === "loading" ? "Verifying access" : access === "guest" ? "Sign-in required" : access === "denied" ? "Access denied" : "Unable to verify access"}</h1>
            <p className="mb-6 text-slate-300">{access === "loading" ? "Checking your administrator permissions." : access === "guest" ? "Please sign in with an authorized administrator account." : access === "denied" ? "This page is restricted to authorized administrators." : "Your permissions could not be confirmed. Please try again."}</p>
            {access === "guest" && <Link href="/login" className="ct-button-primary">Sign in</Link>}
            {access === "error" && <button className="ct-button-primary" onClick={() => setAttempt(n => n + 1)}>Retry</button>}
            {access === "denied" && <Link href="/" className="ct-button-primary">Return to Homepage</Link>}
          </section>
        ) : (
          <>
            <section className="mb-8">
              <p className="mb-2 text-sm font-semibold text-sky-400">Administrator access verified</p>
              <h1 className="text-3xl font-bold sm:text-4xl">Admin Dashboard</h1>
              <p className="mt-3 text-slate-300">Manage your platform in one place.</p>
            </section>
            <section className="ct-card mb-8 p-5">
              <h2 className="font-semibold">Access status</h2>
              <p className="mt-2 text-emerald-400">Authorized administrator</p>
              <p className="mt-2 text-sm text-slate-300">User management is read-only. Account details are restricted to authorized administrators.</p>
            </section>
            <UserManagement />
            <UsageManagement />
            <FeedbackManagement />
            <h2 className="mb-4 text-xl font-semibold">Platform management</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              {sections.map(([title, description]) => (
                <section key={title} className="ct-card p-5">
                  <h3 className="text-lg font-semibold">{title}</h3>
                  <p className="mt-2 text-sm text-slate-300">{description}</p>
                  <p className="mt-4 text-xs font-medium text-slate-400">Pending implementation</p>
                </section>
              ))}
            </div>
          </>
        )}
      </div>
    </main>
  );
}


type Stats = { total_users: number; users_with_profiles: number; new_users_7_days: number; total_admins: number };
type Account = { user_id: string; email: string | null; created_at: string; last_sign_in_at: string | null; email_verified: boolean; is_admin: boolean; has_profile: boolean };
const PAGE_SIZE = 25;
function dateLabel(value: string | null) {
  if (!value) return "Never";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Unavailable" : date.toLocaleString();
}
function UserManagement() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [rows, setRows] = useState<Account[]>([]);
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [hasNext, setHasNext] = useState(false);
  useEffect(() => {
    let active = true;
    const supabase = createClient();
    async function load() {
      setLoading(true); setError(""); setRows([]); setStats(null); setHasNext(false);
      try {
        const [overview, accounts] = await Promise.all([
          supabase.rpc("get_admin_statistics"),
          supabase.rpc("get_admin_users", { p_limit: PAGE_SIZE + 1, p_offset: page * PAGE_SIZE, p_search: search }),
        ]);
        if (!active) return;
        if (overview.error || accounts.error || !overview.data || !Array.isArray(accounts.data)) throw new Error("Unable to load");
        setStats(overview.data as Stats);
        const result = accounts.data as Account[];
        setRows(result.slice(0, PAGE_SIZE)); setHasNext(result.length > PAGE_SIZE);
      } catch { if (active) { setStats(null); setRows([]); setError("Unable to load administrative data. Verify your access and retry."); } }
      finally { if (active) setLoading(false); }
    }
    void load();
    return () => { active = false; };
  }, [search, page, attempt]);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setPage(0); setSearch(draft.trim()); setAttempt(n => n + 1);
  }
  return (
    <section className="mb-8" aria-labelledby="user-management-heading">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 id="user-management-heading" className="text-xl font-semibold">User Management</h2>
        <button className="ct-button-secondary" disabled={loading} onClick={() => setAttempt(n => n + 1)}>Refresh data</button>
      </div>
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {([ ["Registered users", stats?.total_users], ["Users with career profiles", stats?.users_with_profiles], ["New users · Last 7 days", stats?.new_users_7_days], ["Administrators", stats?.total_admins] ] as const).map(([label, value]) => (
          <div key={label} className="ct-card p-4"><p className="text-3xl font-bold text-sky-400">{value ?? "—"}</p><p className="mt-2 text-sm text-slate-300">{label}</p></div>
        ))}
      </div>
      <div className="ct-card p-5">
        <h3 className="text-lg font-semibold">Registered accounts</h3>
        <p className="mt-1 text-sm text-slate-300">Search and review account information. Read-only access.</p>
        <form onSubmit={submit} className="my-5 flex flex-wrap items-end gap-2">
          <div className="min-w-0 flex-1"><label htmlFor="admin-search" className="ct-label">Search by email</label><input id="admin-search" type="search" className="ct-input w-full" value={draft} maxLength={200} onChange={e => setDraft(e.target.value)} placeholder="Enter email address" /></div>
          <button type="submit" className="ct-button-primary" disabled={loading}>Search</button>
          <button type="button" className="ct-button-secondary" onClick={() => { setDraft(""); setSearch(""); setPage(0); setAttempt(n => n + 1); }}>Clear</button>
        </form>
        {loading ? <p role="status">Loading accounts…</p> : error ? <p role="alert" className="text-red-300">{error}</p> : rows.length === 0 ? <p role="status" className="text-slate-300">No matching accounts.</p> : (
          <div className="space-y-3">
            {rows.map(account => <article key={account.user_id} className="rounded-xl border border-slate-700 bg-[#111C2D] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2"><h4 className="min-w-0 break-all font-semibold">{account.email || "No email available"}</h4><span className={account.is_admin ? "text-sky-400" : "text-slate-300"}>{account.is_admin ? "Administrator" : "Regular user"}</span></div>
              <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2"><p>Registered: {dateLabel(account.created_at)}</p><p>Last sign-in: {dateLabel(account.last_sign_in_at)}</p><p className={account.email_verified ? "text-emerald-400" : "text-amber-300"}>{account.email_verified ? "Email verified" : "Email not verified"}</p><p className="text-slate-300">{account.has_profile ? "Career profile created" : "No career profile"}</p></div>
            </article>)}
          </div>
        )}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3"><button className="ct-button-secondary" disabled={loading || page === 0} onClick={() => setPage(n => n - 1)}>Previous</button><span className="text-sm text-slate-300">Page {page + 1}</span><button className="ct-button-secondary" disabled={loading || !hasNext || !!error} onClick={() => setPage(n => n + 1)}>Next</button></div>
      </div>
    </section>
  );
}

type ProviderUsage = {
  provider: string; total_requests: number; requests_today: number; requests_this_month: number;
  successful_requests: number; failed_requests: number; input_tokens: number | null;
  output_tokens: number | null; estimated_monthly_cost_usd: number | null;
  monthly_unpriced_requests: number; average_duration_ms: number | null;
};
type UsageActivity = { provider: string; feature: string; model: string | null; status: string; duration_ms: number | null; created_at: string };
type UsageOverview = { tracking_started_at: string | null; total_requests: number; successful_requests: number; failed_requests: number; providers: ProviderUsage[]; recent_activity: UsageActivity[] };
function usageNumber(value: number | null | undefined) { return value == null ? "—" : value.toLocaleString(); }
function usageCost(value: number | null | undefined) { return value == null ? "Not configured" : `$${value.toFixed(6)}`; }
function UsageManagement() {
  const [data, setData] = useState<UsageOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true); setError(""); setData(null);
      try {
        const result = await createClient().rpc("get_admin_api_usage");
        if (!active) return;
        if (result.error || !result.data || !Array.isArray(result.data.providers) || !Array.isArray(result.data.recent_activity)) throw new Error("Unable to load usage");
        setData(result.data as UsageOverview);
      } catch { if (active) setError("Unable to load usage statistics. Verify your access and retry."); }
      finally { if (active) setLoading(false); }
    }
    void load();
    return () => { active = false; };
  }, [attempt]);
  const gemini = data?.providers.find(p => p.provider === "gemini");
  const jsearch = data?.providers.find(p => p.provider === "jsearch");
  const ollama = data?.providers.find(p => p.provider === "ollama");
  const used = jsearch?.requests_this_month ?? 0;
  const percent = used / 200 * 100;
  const cost = gemini?.estimated_monthly_cost_usd;
  const completeCost = cost != null && gemini?.monthly_unpriced_requests === 0;
  const budgetPercent = completeCost ? cost / 10 * 100 : null;
  const successRate = data && data.total_requests > 0 ? `${(100 * data.successful_requests / data.total_requests).toFixed(1)}%` : "—";
  return (
    <section className="mb-8" aria-labelledby="usage-heading">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 id="usage-heading" className="text-xl font-semibold">API Usage &amp; Costs</h2>
        <button className="ct-button-secondary" disabled={loading} onClick={() => setAttempt(n => n + 1)}>Refresh usage</button>
      </div>
      {loading ? <p role="status">Loading usage statistics…</p> : error ? <p role="alert" className="text-red-300">{error}</p> : data && <>
        <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[["Recorded requests", usageNumber(data.total_requests)], ["Successful", usageNumber(data.successful_requests)], ["Failed", usageNumber(data.failed_requests)], ["Recorded success rate", successRate]].map(([label, value]) => <div key={label} className="ct-card p-4"><p className="text-2xl font-bold text-sky-400">{value}</p><p className="mt-2 text-sm text-slate-300">{label}</p></div>)}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <article className="ct-card p-5">
            <h3 className="text-lg font-semibold">Google Gemini</h3>
            <dl className="mt-4 space-y-2 text-sm">
              <UsageLine label="Requests today" value={usageNumber(gemini?.requests_today ?? 0)} />
              <UsageLine label="Requests this month" value={usageNumber(gemini?.requests_this_month ?? 0)} />
              <UsageLine label="Recorded input tokens (all time)" value={usageNumber(gemini?.input_tokens)} />
              <UsageLine label="Recorded output tokens (all time)" value={usageNumber(gemini?.output_tokens)} />
              <UsageLine label="Monthly budget target" value="$5–$10" />
              <UsageLine label="Estimated monthly spending" value={cost == null ? "Not configured" : usageCost(cost) + (completeCost ? "" : " (partial)")} />
              <UsageLine label="Actual provider balance" value="Not connected" />
            </dl>
            {budgetPercent != null && budgetPercent >= 75 && <p className="mt-3 text-amber-300 text-sm">Recorded estimated spending has reached {budgetPercent >= 100 ? "100% or more" : budgetPercent >= 90 ? "90%" : "75%"} of the $10 upper budget target.</p>}
            {!completeCost && <p className="mt-3 text-xs text-slate-400">Pricing or cost records are incomplete. Cost warnings are unavailable.</p>}
            <a className="ct-button-secondary mt-4 inline-block" href="https://aistudio.google.com/" target="_blank" rel="noopener noreferrer">Open Gemini Console</a>
          </article>
          <article className="ct-card p-5">
            <h3 className="text-lg font-semibold">JSearch</h3>
            <dl className="mt-4 space-y-2 text-sm">
              <UsageLine label="Requests today" value={usageNumber(jsearch?.requests_today ?? 0)} />
              <UsageLine label="Recorded requests this month" value={`${used} / 200`} />
              <UsageLine label="Configured plan" value="Free · 200 requests/month" />
            </dl>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-700" role="progressbar" aria-label="Recorded JSearch usage against configured allowance" aria-valuemin={0} aria-valuemax={200} aria-valuenow={Math.min(used, 200)}><div className={`h-full rounded-full ${percent >= 90 ? "bg-amber-400" : "bg-blue-600"}`} style={{width: `${Math.min(percent, 100)}%`}} /></div>
            <p className="mt-2 text-xs text-slate-300">{percent.toFixed(1)}% recorded. Actual provider usage may be higher; billing cycles may differ.</p>
            {percent >= 75 && <p className="mt-3 text-sm text-amber-300">Recorded usage has reached {percent >= 100 ? "100% or more" : percent >= 90 ? "90%" : "75%"} of the configured allowance.</p>}
            <a className="ct-button-secondary mt-4 inline-block" href="https://app.openwebninja.com/" target="_blank" rel="noopener noreferrer">Open JSearch Console</a>
          </article>
        </div>
        {ollama && <article className="ct-card mt-4 p-5"><h3 className="font-semibold">Local Ollama</h3><p className="mt-2 text-sm text-slate-300">{ollama.requests_today} recorded today · {ollama.requests_this_month} this month</p></article>}
        <article className="ct-card mt-4 p-5">
          <h3 className="font-semibold">Recent API activity</h3>
          {data.recent_activity.length === 0 ? <p className="mt-3 text-sm text-slate-300">No recorded requests yet.</p> : <div className="mt-3 overflow-x-auto"><table className="w-full text-left text-sm"><thead className="text-slate-300"><tr>{["Provider", "Feature", "Duration", "Status", "Time (UTC)"].map(label => <th key={label} scope="col" className="p-2">{label}</th>)}</tr></thead><tbody>{data.recent_activity.map((r,i) => <tr key={`${r.created_at}-${i}`} className="border-t border-slate-700"><td className="p-2 capitalize">{r.provider}</td><td className="p-2">{r.feature.replace(/_/g, " ")}</td><td className="p-2 whitespace-nowrap">{r.duration_ms == null ? "—" : `${(r.duration_ms / 1000).toFixed(2)}s`}</td><td className={`p-2 capitalize ${r.status === "success" ? "text-emerald-400" : "text-red-300"}`}>{r.status}</td><td className="p-2 whitespace-nowrap">{new Date(r.created_at).toISOString().slice(0,19).replace("T", " ")}</td></tr>)}</tbody></table></div>}
        </article>
        <p className="mt-3 text-xs text-slate-400">First recorded request: {data.tracking_started_at ? new Date(data.tracking_started_at).toISOString().slice(0,10) + " (UTC)" : "None yet"}. Daily and monthly counts use UTC. Earlier or unlogged usage is excluded. Warnings are informational, not spending controls. Provider consoles are authoritative for billing.</p>
      </>}
    </section>
  );
}
function UsageLine({label, value}: {label: string; value: string}) {
  return <div className="flex flex-wrap justify-between gap-2"><dt className="text-slate-300">{label}</dt><dd className="font-medium">{value}</dd></div>;
}

type FeedbackStatus = "new" | "in_review" | "resolved";
type FeedbackEntry = { id: string; rating: number; category: string; message: string; status: FeedbackStatus; created_at: string; updated_at: string };
const feedbackCategories: Record<string, string> = {general:"General feedback", bug:"Bug report", feature:"Feature suggestion", ai:"AI response quality", jobs:"Job search experience", usability:"Ease of use"};
const feedbackStatuses: Record<FeedbackStatus, string> = {new:"New", in_review:"In Review", resolved:"Resolved"};
function FeedbackManagement() {
  const [rows, setRows] = useState<FeedbackEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true); setError(""); setRows([]);
      try {
        const result = await createClient().rpc("get_admin_feedback");
        if (!active) return;
        if (result.error || !Array.isArray(result.data)) throw new Error("Unable to load feedback");
        setRows(result.data as FeedbackEntry[]);
      } catch { if (active) setError("Unable to load feedback. Verify your access and retry."); }
      finally { if (active) setLoading(false); }
    }
    void load();
    return () => { active = false; };
  }, [attempt]);
  async function updateStatus(id: string, status: FeedbackStatus) {
    if (saving || loading) return;
    setSaving(id); setNotice(""); setError("");
    try {
      const result = await createClient().rpc("update_admin_feedback_status", {p_feedback_id:id, p_status:status});
      if (result.error || result.data !== true) throw new Error("Update failed");
      setNotice("Feedback status updated successfully.");
      setAttempt(n => n + 1);
    } catch { setError("Unable to update feedback status. Refresh and try again."); }
    finally { setSaving(null); }
  }
  const average = rows.length ? (rows.reduce((sum, row) => sum + row.rating, 0) / rows.length).toFixed(1) + " / 5" : "—";
  return <section className="mb-8" aria-labelledby="feedback-heading">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <h2 id="feedback-heading" className="text-xl font-semibold">Feedback &amp; Suggestions</h2>
      <button className="ct-button-secondary" disabled={loading || !!saving} onClick={() => {setNotice(""); setAttempt(n => n + 1);}}>Refresh feedback</button>
    </div>
    <p className="mb-4 text-sm text-slate-300">Statistics and records cover the latest 100 submissions only.</p>
    {notice && <p role="status" className="mb-3 text-emerald-400">{notice}</p>}
    {error && <p role="alert" className="mb-3 text-red-300">{error}</p>}
    {loading ? <p role="status">Loading feedback…</p> : <>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[["Feedback shown", rows.length], ["Average rating", average], ["New", rows.filter(r => r.status === "new").length], ["Resolved", rows.filter(r => r.status === "resolved").length]].map(([label,value]) => <div key={label} className="ct-card p-4"><p className="text-2xl font-bold text-sky-400">{error && !rows.length ? "—" : value}</p><p className="mt-2 text-sm text-slate-300">{label}</p></div>)}
      </div>
      <div className="ct-card p-5">
        <h3 className="mb-4 text-lg font-semibold">Recent feedback</h3>
        {!rows.length && !error && <p className="text-slate-300">No feedback submitted yet.</p>}
        <div className="space-y-4">
          {rows.map(row => <article key={row.id} className="rounded-xl border border-slate-700 bg-[#111C2D] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-amber-300" aria-label={`${row.rating} out of 5 stars`}>{"★".repeat(row.rating)}{"☆".repeat(5-row.rating)}</span><span className={row.status === "resolved" ? "text-emerald-400" : row.status === "in_review" ? "text-amber-300" : "text-sky-400"}>{feedbackStatuses[row.status]}</span></div>
            <h4 className="mt-2 font-semibold">{feedbackCategories[row.category] ?? row.category}</h4>
            <p className="mt-1 text-xs text-slate-400">Submitted: {dateLabel(row.created_at)} · Updated: {dateLabel(row.updated_at)}</p>
            <p className="my-4 whitespace-pre-wrap break-words text-sm text-slate-100">{row.message}</p>
            <label className="ct-label" htmlFor={`feedback-${row.id}`}>Review status</label>
            <select id={`feedback-${row.id}`} className="ct-input w-full sm:max-w-xs" value={row.status} disabled={!!saving || loading} onChange={e => void updateStatus(row.id, e.target.value as FeedbackStatus)}>
              <option value="new">New</option><option value="in_review">In Review</option><option value="resolved">Resolved</option>
            </select>
            {saving === row.id && <p role="status" className="mt-2 text-sm">Saving status…</p>}
          </article>)}
        </div>
      </div>
    </>}
  </section>;
}
