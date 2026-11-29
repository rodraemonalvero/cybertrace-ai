"use client";
import PageHeader from "@/components/PageHeader";

import { useEffect, useState, useRef, type FormEvent } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

const statuses = ["interested", "applied", "interviewing", "offer_received", "rejected", "withdrawn"] as const;
type Status = typeof statuses[number];
const labels: Record<Status, string> = { interested: "Interested", applied: "Applied", interviewing: "Interviewing", offer_received: "Offer Received", rejected: "Rejected", withdrawn: "Withdrawn" };
const colors: Record<Status, string> = { interested: "text-slate-300", applied: "text-blue-400", interviewing: "text-amber-400", offer_received: "text-green-400", rejected: "text-red-400", withdrawn: "text-slate-400" };
type Application = { id: string; job_id: string | null; job_title: string; employer_name: string; job_location: string; job_apply_link: string | null; notes: string; status: Status; applied_date: string | null; interview_date: string | null; follow_up_date: string | null; next_action: string; created_at: string; updated_at: string };
type JobDraft = { job_id: string | null; job_title: string; employer_name: string; job_location: string; job_apply_link: string | null };
function safeLink(value: string | null) { try { const url = new URL(value ?? ""); return url.protocol === "https:" && !url.username && !url.password ? url.href : null; } catch { return null; } }
// Keep meaningful query parameters for unknown job sites.
function postingKey(value: string | null) {
  const safe = safeLink(value);
  if (!safe) return null;
  const u = new URL(safe);
  if (["indeed.com", "www.indeed.com", "m.indeed.com"].includes(u.hostname) && u.pathname === "/viewjob") {
    const jk = u.searchParams.getAll("jk");
    if (jk.length === 1 && /^[a-zA-Z0-9]+$/.test(jk[0])) return "https://www.indeed.com/viewjob?jk=" + jk[0];
  }
  return u.href;
}
function findDuplicate(rows: Application[], job: JobDraft, exclude?: string) {
  const key = postingKey(job.job_apply_link);
  return rows.find(a => a.id !== exclude && ((!!job.job_id && a.job_id === job.job_id) || (!!key && postingKey(a.job_apply_link) === key)));
}
function possibleDuplicate(rows: Application[], job: JobDraft, exclude?: string) {
  const norm = (v: string) => v.trim().replace(/\s+/g, " ").toLowerCase();
  return rows.find(a => a.id !== exclude && norm(a.job_title) === norm(job.job_title) && norm(a.employer_name) === norm(job.employer_name) && norm(a.job_location) === norm(job.job_location));
}
function dateLabel(value: string | null) { if (!value) return "Not set"; const d = new Date(value.length === 10 ? value + "T00:00:00" : value); return Number.isNaN(d.getTime()) ? "Not set" : d.toLocaleDateString(); }

function localDateTime(value: string | null | undefined) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export default function ApplicationsPage() {
  const owner = useRef<string | null>(null);
  const savingLock = useRef(false);
  const [formOpen, setFormOpen] = useState(false);
  const [draft, setDraft] = useState<JobDraft | null>(null);
  const [editing, setEditing] = useState<Application | null>(null);
  const [actionError, setActionError] = useState("");
  async function changeApplication(a: Application, status?: Status) {
    if (savingLock.current || !owner.current || formOpen) return;
    if (status === a.status) return;
    if (!status && !window.confirm(`Delete the application for ${a.job_title} at ${a.employer_name}? This cannot be undone.`)) return;
    const expectedOwner = owner.current;
    savingLock.current = true; setSaving(true); setActionError(""); setNotice("");
    try {
      const supabase = createClient();
      const {data: {user}, error: authError} = await supabase.auth.getUser();
      if (authError || !user || user.id !== expectedOwner || owner.current !== expectedOwner) throw new Error("Your session changed. Sign in again.");
      const table = supabase.from("job_applications");
      const query = status ? table.update({status}) : table.delete();
      const {data, error} = await query.eq("user_id", user.id).eq("id", a.id).eq("updated_at", a.updated_at).select("id").maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("Application changed or is no longer available. Refresh and try again.");
      if (owner.current === expectedOwner) { setNotice(status ? "Application status updated." : "Application deleted."); setRetry(n => n + 1); }
    } catch (err) { if (owner.current === expectedOwner) setActionError(err instanceof Error ? err.message : "Unable to update application. Please try again."); }
    finally { savingLock.current = false; setSaving(false); }
  }
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");
  async function saveApplication(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingLock.current || !owner.current) return;
    const expectedOwner = owner.current;
    const form = new FormData(event.currentTarget);
    const read = (key: string) => String(form.get(key) ?? "").trim();
    setFormError(""); setNotice("");
    const title = read("job_title"), employer = read("employer_name");
    if (!title || !employer || title.length > 300 || employer.length > 300) { setFormError("Enter a valid job title and company name."); return; }
    const status = read("status") as Status;
    if (!statuses.includes(status)) { setFormError("Choose a valid status."); return; }
    let link: string | null = null;
    if (read("job_apply_link")) {
      try { const url = new URL(read("job_apply_link")); if (url.protocol !== "https:" || url.username || url.password) throw new Error(); link = url.href; }
      catch { setFormError("Enter a valid HTTPS job posting URL, or leave it blank."); return; }
    }
    const date = read("interview_date");
    const hour = read("interview_hour"), minute = read("interview_minute"), period = read("interview_period");
    let interview: Date | null = null;
    if (date || hour || minute || period) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^(?:[1-9]|1[0-2])$/.test(hour) || !/^[0-5]\d$/.test(minute) || !["AM", "PM"].includes(period)) {
        setFormError("Select an interview date, hour, minute and AM/PM, or clear all four fields."); return;
      }
      const h24 = Number(hour) % 12 + (period === "PM" ? 12 : 0);
      const local = `${date}T${String(h24).padStart(2, "0")}:${minute}`;
      interview = new Date(local);
      if (Number.isNaN(interview.getTime()) || localDateTime(interview.toISOString()) !== local) {
        setFormError("Choose a valid interview date and local time."); return;
      }
    }
    savingLock.current = true; setSaving(true);
    try {
      const supabase = createClient();
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user || user.id !== expectedOwner || owner.current !== expectedOwner) throw new Error("Your session changed. Sign in again before saving.");
      const payload = {
        job_title: title, employer_name: employer,
        job_location: read("job_location"), job_apply_link: link, status,
        applied_date: read("applied_date") || null,
        interview_date: interview ? interview.toISOString() : null,
        follow_up_date: read("follow_up_date") || null,
        next_action: read("next_action"), notes: read("notes")
      };
      // Refresh account-owned records before checking, rather than relying on stale UI state.
      const latest: Application[] = [];
      for (let offset = 0; ; offset += 500) {
        const {data, error} = await supabase.from("job_applications").select("id,job_id,job_title,employer_name,job_location,job_apply_link,status").eq("user_id", user.id).order("id").range(offset, offset + 499);
        if (error) throw error;
        latest.push(...((data ?? []) as Application[]));
        if (!data || data.length < 500) break;
      }
      if (owner.current !== expectedOwner) return;
      const candidate: JobDraft = {...payload, job_id: editing?.job_id ?? draft?.job_id ?? null};
      const duplicate = findDuplicate(latest, candidate, editing?.id);
      if (duplicate) {
        setFormError(`Already tracked: ${duplicate.job_title} at ${duplicate.employer_name} (${labels[duplicate.status]}). No duplicate was saved. Cancel to view your applications.`);
        return;
      }
      const similar = possibleDuplicate(latest, candidate, editing?.id);
      if (similar && !window.confirm(`A similar application already exists: ${similar.job_title} at ${similar.employer_name}. Save only if this is a different opportunity. Continue?`)) return;
      const table = supabase.from("job_applications");
      const result = editing
        ? await table.update(payload).eq("user_id", user.id).eq("id", editing.id).eq("updated_at", editing.updated_at).select("id").maybeSingle()
        : await table.insert({...payload, user_id: user.id, job_id: draft?.job_id ?? null}).select("id").single();
      if (result.error?.code === "23505") throw new Error("This job is already tracked. Cancel and refresh to view the existing application.");
      if (result.error) throw result.error;
      if (!result.data) throw new Error("Application changed or is no longer available. Refresh and try again.");
      if (owner.current === expectedOwner) {
        setFormOpen(false); setEditing(null); setDraft(null); setNotice(editing ? "Application updated successfully." : "Application saved successfully.");
        setSearch(""); setFilter("all"); setSort("newest"); setRetry(n => n + 1);
      }
    } catch (err) { if (owner.current === expectedOwner) setFormError(err instanceof Error ? err.message : "Unable to save application. Please try again."); }
    finally { savingLock.current = false; setSaving(false); }
  }
  const [rows, setRows] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [signedIn, setSignedIn] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [sort, setSort] = useState("newest");
  useEffect(() => {
    const supabase = createClient();
    let active = true;
    let revision = 0;
    async function load() {
      const current = ++revision;
      setRows([]); setLoading(true); setError(""); setSignedIn(false);
      try {
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (!active || current !== revision) return;
        if (authError && authError.name !== "AuthSessionMissingError") throw authError;
        if (owner.current !== (user?.id ?? null)) { setFormOpen(false); setEditing(null); setDraft(null); setActionError(""); setFormError(""); setNotice(""); }
        owner.current = user?.id ?? null;
        if (!user) return;
        setSignedIn(true);
        const applications: Application[] = [];
        for (let offset = 0; ; offset += 500) {
          const { data, error: queryError } = await supabase.from("job_applications").select("id,job_id,job_title,employer_name,job_location,job_apply_link,notes,status,applied_date,interview_date,follow_up_date,next_action,created_at,updated_at").eq("user_id", user.id).order("created_at", { ascending: false }).order("id").range(offset, offset + 499);
          if (!active || current !== revision) return;
          if (queryError) throw queryError;
          applications.push(...((data ?? []) as Application[]));
          if (!data || data.length < 500) break;
        }
        setRows(applications);
        if (new URLSearchParams(window.location.search).get("from") === "job") {
          const key = "cybertrace:job:/applications";
          try {
            const raw = sessionStorage.getItem(key);
            sessionStorage.removeItem(key);
            const url = new URL(window.location.href);
            url.searchParams.delete("from");
            window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
            if (!raw) throw new Error();
            const item = JSON.parse(raw);
            if (item.user_id !== user.id || typeof item.created_at !== "number" || !Number.isFinite(item.created_at) || Date.now() - item.created_at > 30 * 60 * 1000 || item.created_at > Date.now() + 5000 || typeof item.job_title !== "string") throw new Error();
            const jobId = typeof item.job_id === "string" && item.job_id.trim() ? item.job_id : null;
            const incoming: JobDraft = {job_id: jobId, job_title: item.job_title.slice(0,300), employer_name: typeof item.employer_name === "string" ? item.employer_name.slice(0,300) : "", job_location: typeof item.job_location === "string" ? item.job_location.slice(0,300) : "", job_apply_link: typeof item.job_apply_link === "string" ? safeLink(item.job_apply_link) : null};
            const existing = findDuplicate(applications, incoming);
            if (existing) {
              setDraft(null); setEditing(null); setFormOpen(false);
              setSearch(""); setFilter("all");
              setNotice(`Already Tracked: ${existing.job_title} at ${existing.employer_name} (${labels[existing.status]}). No duplicate application was created. View your existing application below.`);
            } else {
              setEditing(null);
              setDraft(incoming);
              setFormOpen(true); setNotice(possibleDuplicate(applications, incoming) ? "Possible duplicate: a similar job is already tracked. Review before saving a distinct opportunity." : "Job details imported. Review and save to start tracking.");
            }
          } catch { setActionError("Job transfer expired or is unavailable. Add the application manually."); }
        }
      } catch { if (active && current === revision) setError("Unable to load applications. Please try again."); }
      finally { if (active && current === revision) setLoading(false); }
    }
    void load();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" || (owner.current && session?.user.id !== owner.current)) {
        owner.current = null; setRows([]); setSignedIn(false); setFormOpen(false); setEditing(null); setDraft(null); setActionError(""); setNotice(""); setFormError("");
      }
      if (event === "SIGNED_OUT" || event === "SIGNED_IN" || event === "INITIAL_SESSION") {
        if (event === "SIGNED_IN" && session?.user.id === owner.current) return;
        window.setTimeout(() => { if (active) void load(); }, 0);
      }
    });
    return () => { active = false; subscription.unsubscribe(); };
  }, [retry]);
  const visible = rows.filter(a => (filter === "all" || a.status === filter) && [a.job_title, a.employer_name, a.job_location].join(" ").toLowerCase().includes(search.trim().toLowerCase())).sort((a,b) => sort === "company" ? a.employer_name.localeCompare(b.employer_name) : sort === "oldest" ? a.created_at.localeCompare(b.created_at) : b.created_at.localeCompare(a.created_at));
  return <main className="min-h-screen bg-background text-foreground">
    <PageHeader backHref="/#jobs" backLabel="Back to Find Jobs" unsaved={formOpen} busy={saving} />
    <div className="ct-container space-y-6 py-10">
      <div><p className="text-xs font-semibold uppercase tracking-widest text-sky-400">Career management</p><h1 className="ct-heading mt-2 text-3xl sm:text-4xl">My Applications</h1><p className="mt-2 ct-muted">Track your career opportunities in one place.</p></div>
      {loading ? <p role="status" className="ct-card">Loading your applications...</p> : error ? <div role="alert" className="ct-card"><p className="text-red-300">{error}</p><button className="ct-button-secondary mt-3" onClick={() => setRetry(n => n + 1)}>Retry</button></div> : !signedIn ? <div className="ct-card"><p>Sign in to view your applications.</p><Link href="/login" className="ct-button-primary mt-4 inline-block">Sign in</Link></div> : <>
        <section aria-label="Application statistics" className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7"><div className="ct-card"><p className="text-3xl font-bold text-sky-400">{rows.length}</p><p className="text-sm ct-muted">Total</p></div>{statuses.map(s => <div key={s} className="ct-card"><p className={`text-3xl font-bold ${colors[s]}`}>{rows.filter(a => a.status === s).length}</p><p className="text-sm ct-muted">{labels[s]}</p></div>)}</section>
        <div className="ct-card flex flex-wrap items-center justify-between gap-3"><p className="text-sm ct-muted">Track opportunities from any employer or job website.</p><button type="button" disabled={saving} aria-expanded={formOpen} onClick={() => { setFormOpen(v => !v); setEditing(null); setDraft(null); setFormError(""); setNotice(""); setActionError(""); }} className="ct-button-primary">{formOpen ? "Close form" : "+ Add Application"}</button></div>
        {notice && <p role="status" className="text-green-300">{notice}</p>}
        {actionError && <p role="alert" className="text-red-300">{actionError}</p>}
        {formOpen && <section className="ct-card space-y-4" id="application-form" aria-label={editing ? "Edit application" : "Add application"}>
          <h2 className="text-xl font-semibold">{editing ? "Edit Application" : "Add Application"}</h2>
          <p className="text-sm ct-muted">Only job title and company are required. Dates are optional; interview time uses your device's local time zone.</p>
          {draft && <p className="rounded-lg border border-sky-800 p-3 text-sm text-sky-300">Imported from a job listing. Review the details before saving. This does not submit an application.</p>}
          <form key={editing?.id ?? (draft ? "imported" : "new")} onSubmit={saveApplication}>
            <fieldset disabled={saving} className="grid gap-4 md:grid-cols-2">
              {([{name:"job_title",label:"Job title *",placeholder:"SOC Analyst Intern",max:300,required:true},{name:"employer_name",label:"Company name *",placeholder:"Example Technology Company",max:300,required:true},{name:"job_location",label:"Location",placeholder:"San Jose, CA",max:300,required:false},{name:"job_apply_link",label:"Job posting URL",placeholder:"https://...",max:2048,required:false}]).map(f => <div key={f.name}><label htmlFor={f.name} className="ct-label">{f.label}</label><input id={f.name} name={f.name} className="ct-input" type={f.name === "job_apply_link" ? "url" : "text"} defaultValue={String((editing ?? draft)?.[f.name as "job_title" | "employer_name" | "job_location" | "job_apply_link"] ?? "")} placeholder={f.placeholder} maxLength={f.max} required={f.required}/></div>)}
              <div><label htmlFor="entry_status" className="ct-label">Application status</label><select id="entry_status" name="status" defaultValue={editing?.status ?? "interested"} className="ct-input bg-slate-900">{statuses.map(s => <option key={s} value={s}>{labels[s]}</option>)}</select></div>
              <div><label htmlFor="applied_date" className="ct-label">Date applied</label><input id="applied_date" name="applied_date" type="date" defaultValue={editing?.applied_date ?? ""} className="ct-input [color-scheme:dark]"/></div>
              <div><label htmlFor="follow_up_date" className="ct-label">Follow-up date</label><input id="follow_up_date" name="follow_up_date" type="date" defaultValue={editing?.follow_up_date ?? ""} className="ct-input [color-scheme:dark]"/></div>
              <div className="md:col-span-2 rounded-xl border border-slate-700 p-4 space-y-3">
                <h3 className="font-semibold text-sky-300">Interview Schedule (optional)</h3>
                <div><label htmlFor="interview_date" className="ct-label">Interview date</label><input id="interview_date" name="interview_date" type="date" defaultValue={localDateTime(editing?.interview_date).slice(0,10)} className="ct-input [color-scheme:dark]"/></div>
                <div className="grid grid-cols-3 gap-3">
                  <div><label htmlFor="interview_hour" className="ct-label">Hour</label><select id="interview_hour" name="interview_hour" className="ct-input bg-slate-900" defaultValue={editing?.interview_date ? String(Number(localDateTime(editing.interview_date).slice(11,13)) % 12 || 12) : ""}><option value="">Hour</option>{Array.from({length:12},(_,i)=>i+1).map(h=><option key={h} value={h}>{h}</option>)}</select></div>
                  <div><label htmlFor="interview_minute" className="ct-label">Minute</label><select id="interview_minute" name="interview_minute" className="ct-input bg-slate-900" defaultValue={localDateTime(editing?.interview_date).slice(14,16)}><option value="">Minute</option>{Array.from({length:60},(_,i)=>String(i).padStart(2,"0")).map(m=><option key={m} value={m}>{m}</option>)}</select></div>
                  <div><label htmlFor="interview_period" className="ct-label">AM / PM</label><select id="interview_period" name="interview_period" className="ct-input bg-slate-900" defaultValue={editing?.interview_date ? Number(localDateTime(editing.interview_date).slice(11,13)) >= 12 ? "PM" : "AM" : ""}><option value="">AM / PM</option><option value="AM">AM</option><option value="PM">PM</option></select></div>
                </div>
                <p className="text-xs ct-muted">Uses your device's local time zone. Leave all four fields blank if no interview is scheduled.</p>
                <button type="button" className="ct-button-secondary text-sm" onClick={e=>{const form=e.currentTarget.form; for(const name of ["interview_date","interview_hour","interview_minute","interview_period"]){const field=form?.elements.namedItem(name); if(field instanceof HTMLInputElement || field instanceof HTMLSelectElement) field.value="";}}}>Clear interview schedule</button>
              </div>
              <div className="md:col-span-2"><label htmlFor="next_action" className="ct-label">Next action</label><input id="next_action" name="next_action" defaultValue={editing?.next_action ?? ""} maxLength={1000} className="ct-input" placeholder="Follow up with recruiter"/></div>
              <div className="md:col-span-2"><label htmlFor="notes" className="ct-label">Personal notes</label><textarea id="notes" name="notes" defaultValue={editing?.notes ?? ""} maxLength={10000} rows={4} className="ct-input" placeholder="Interview details or application notes..."/><p className="mt-1 text-xs ct-muted">Stored in your account. Avoid passwords and sensitive identifiers.</p></div>
              <div className="flex flex-wrap gap-3 md:col-span-2"><button type="button" className="ct-button-secondary" onClick={() => { setFormOpen(false); setEditing(null); setDraft(null); setFormError(""); }}>Cancel</button><button type="submit" className="ct-button-primary">{saving ? "Saving..." : editing ? "Save Changes" : "Save Application"}</button></div>
            </fieldset>
            {formError && <p role="alert" className="mt-3 text-red-300">{formError}</p>}
          </form>
        </section>}
        <section className="ct-card grid gap-4 md:grid-cols-3"><div><label htmlFor="search" className="ct-label">Search applications</label><input id="search" className="ct-input" value={search} onChange={e => setSearch(e.target.value)} placeholder="Job title, company or location" /></div><div><label htmlFor="status" className="ct-label">Status</label><select id="status" className="ct-input bg-slate-900" value={filter} onChange={e => setFilter(e.target.value)}><option value="all">All statuses</option>{statuses.map(s => <option key={s} value={s}>{labels[s]}</option>)}</select></div><div><label htmlFor="sort" className="ct-label">Sort by</label><select id="sort" className="ct-input bg-slate-900" value={sort} onChange={e => setSort(e.target.value)}><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="company">Company A–Z</option></select></div></section>
        <p role="status" className="text-sm ct-muted">{visible.length} of {rows.length} applications</p>
        {visible.length === 0 ? <section className="ct-card py-12 text-center"><h2 className="text-xl font-semibold">{rows.length ? "No matching applications" : "No applications yet"}</h2><p className="mt-2 ct-muted">{rows.length ? "Try another search or status filter." : "Your tracked opportunities will appear here."}</p>{rows.length ? <button className="ct-button-secondary mt-4" onClick={() => { setSearch(""); setFilter("all"); }}>Clear filters</button> : <Link href="/#jobs" className="ct-button-secondary mt-4 inline-block">Explore jobs</Link>}</section> : <section className="grid gap-4 md:grid-cols-2">{visible.map(a => <article key={a.id} className="ct-card min-w-0 space-y-3"><div className="flex flex-wrap items-start justify-between gap-2"><h2 className="break-words text-xl font-semibold text-sky-300">{a.job_title}</h2><span className={`rounded-full border border-slate-700 px-3 py-1 text-xs ${colors[a.status]}`}>{labels[a.status]}</span></div><p className="break-words font-medium">{a.employer_name}</p><p className="text-sm ct-muted">{a.job_location || "Location not specified"}</p><div className="grid gap-2 border-t border-slate-700 pt-3 text-sm sm:grid-cols-3"><p>Applied: {dateLabel(a.applied_date)}</p><p>Interview: {a.interview_date ? new Date(a.interview_date).toLocaleString() : "Not set"}</p><p>Follow-up: {dateLabel(a.follow_up_date)}</p></div>{a.next_action && <p className="whitespace-pre-wrap break-words text-sm">Next action: {a.next_action}</p>}{a.notes && <details className="rounded-lg border border-slate-700 p-3"><summary className="cursor-pointer text-sm text-sky-300">Personal notes</summary><p className="mt-2 whitespace-pre-wrap break-words text-sm">{a.notes}</p></details>}{safeLink(a.job_apply_link) && <a href={safeLink(a.job_apply_link)!} target="_blank" rel="noopener noreferrer" className="ct-button-secondary inline-block">View job posting ↗</a>}
          <div className="space-y-3 border-t border-slate-700 pt-3">
            <label className="ct-label" htmlFor={`quick-${a.id}`}>Update application status</label>
            <select id={`quick-${a.id}`} className="ct-input bg-slate-900" value={a.status} disabled={saving || formOpen} onChange={e => void changeApplication(a, e.target.value as Status)}>{statuses.map(s => <option key={s} value={s}>{labels[s]}</option>)}</select>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={saving || formOpen} className="ct-button-primary disabled:opacity-50" onClick={() => { setEditing(a); setFormOpen(true); setFormError(""); setNotice(""); setActionError(""); window.requestAnimationFrame(() => document.getElementById("application-form")?.scrollIntoView({behavior:"smooth",block:"start"})); }}>Edit Application</button>
              <button type="button" disabled={saving || formOpen} className="rounded-lg border border-red-800 px-4 py-2 text-red-300 hover:bg-red-950 disabled:opacity-50" onClick={() => void changeApplication(a)}>Delete</button>
            </div>
          </div></article>)}</section>}
      </>}
    </div>
  </main>;
}
