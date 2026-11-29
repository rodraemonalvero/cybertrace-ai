"use client";
import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { createClient } from "@/lib/supabase/client";
import AccountMenu from "@/components/AccountMenu";
const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000").replace(/\/$/, "");

const LOCAL_JOBS = /^http:\/\/(127\.0\.0\.1|localhost):8000$/.test(API_BASE_URL);
type Job = {
  job_id?: string | null; job_title: string; employer_name?: string | null;
  job_location?: string | null; job_publisher?: string | null;
  job_description?: string | null; job_employment_type?: string | null;
  job_is_remote?: boolean | null; job_min_salary?: number | null;
  job_max_salary?: number | null; job_salary_period?: string | null;
  job_apply_link?: string | null; job_apply_is_direct?: boolean | null;
};
type JobSearchResponse = { jobs?: Job[]; query?: string; cached?: boolean; detail?: unknown };
function cleanDescription(value: string) {
  return value.replace(/\\r\\n|\\n|\\r/g, "\n").replace(/\r\n?/g, "\n").trim();
}
function salaryLabel(job: Job) {
  const fmt = (n: number) => new Intl.NumberFormat("en-US", {style: "currency", currency: "USD", maximumFractionDigits: 2}).format(n);
  const low = typeof job.job_min_salary === "number" ? fmt(job.job_min_salary) : "";
  const high = typeof job.job_max_salary === "number" ? fmt(job.job_max_salary) : "";
  if (!low && !high) return "Salary not listed";
  return (low && high ? `${low} – ${high}` : low ? `From ${low}` : `Up to ${high}`) + (job.job_salary_period ? ` / ${job.job_salary_period.toLowerCase()}` : "");
}
function safeApplyLink(value?: string | null) {
  try { const url = new URL(value ?? ""); return url.protocol === "https:" && !url.username && !url.password ? url.href : null; } catch { return null; }
}

type CareerAnalysis = {
  qualification_details?: { label: string; kind: string; status: string; job_evidence: string; profile_evidence: string; reason: string }[];
  job_requirements: string[];
  matching_qualifications: string[];
  related_experience: string[];
  unverified_requirements: string[];
  recommendations: string[];
  networking_message: string;
};
type ChatMessage = { role: "user" | "assistant"; content: string };
type ChatResponse = {
  status?: string;
  model?: string;
  reply?: string;
  detail?: string | { msg?: string }[];
};
type AnalysisResponse = {
  status: string;
  message: string;
  model?: string;
  report: string | null;
  analysis?: CareerAnalysis;
  detail?: string;
};
function ReportCard({
  title,
  description,
  items,
  emptyMessage,
  color,
}: {
  title: string;
  description: string;
  items: string[];
  emptyMessage: string;
  color: "green" | "blue" | "amber" | "purple";
}) {
  const styles = {
    green: "border-green-800 bg-green-950/30",
    blue: "border-blue-800 bg-blue-950/30",
    amber: "border-amber-800 bg-amber-950/30",
    purple: "border-purple-800 bg-purple-950/30",
  };
  return (
    <section
      className={`rounded-xl border p-5 ${styles[color]}`}
    >
      <h3 className="text-lg font-semibold text-slate-100">
        {title}
      </h3>
      <p className="mt-1 text-sm text-slate-300">
        {description}
      </p>
      {items.length > 0 ? (
        <ul className="mt-4 space-y-2">
          {items.map((item, index) => (
            <li
              key={`${item}-${index}`}
              className="rounded-lg bg-slate-900 px-3 py-2 text-sm text-slate-200"
            >
              {item}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-sm italic text-slate-400">
          {emptyMessage}
        </p>
      )}
    </section>
  );
}
function CareerNavigation({ signedIn }: { signedIn: boolean }) {
  const [open, setOpen] = useState<string | null>(null);
  const [mobile, setMobile] = useState(false);
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    function outside(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) { setOpen(null); setMobile(false); }
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, []);
  function close() { setOpen(null); setMobile(false); }
  const linkClass = "block rounded-lg px-3 py-2.5 text-sm text-slate-200 hover:bg-slate-800 hover:text-sky-300 focus-visible:outline-2 focus-visible:outline-sky-400";
  const groups = [
    { id: "jobs", label: "My Jobs", links: [["/saved-jobs", "Saved Jobs"], ["/applications", "Application Tracker"]] },
    { id: "tools", label: "Career Tools", links: [["/resume", "Résumé Builder"], ["/cover-letter", "Cover Letter Generator"], ["/interview", "Interview Preparation"], ["#readiness", "Qualification Analysis"]] },
    { id: "profile", label: "My Profile", links: [[signedIn ? "/profile" : "/login", signedIn ? "Edit Career Profile" : "Sign in to your profile"], ["/import?source=resume", "Upload Résumé"], ["/import?source=linkedin", "Import LinkedIn Profile"], ["/import?source=indeed", "Import Indeed Résumé"]] },
  ];
  function group(index: number) {
    const item = groups[index];
    return <div className="relative" key={item.id}>
      <button id={`nav-button-${item.id}`} type="button" aria-expanded={open === item.id} aria-controls={`nav-panel-${item.id}`} onClick={() => setOpen(open === item.id ? null : item.id)} className={`${linkClass} flex w-full items-center justify-between gap-2 whitespace-nowrap`}>
        {item.label}<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={open === item.id ? "rotate-180" : ""}><path d="m6 9 6 6 6-6"/></svg>
      </button>
      <div id={`nav-panel-${item.id}`} hidden={open !== item.id} className="mt-1 rounded-xl border border-slate-700 bg-[#111c2d] p-2 lg:absolute lg:right-0 lg:top-full lg:z-40 lg:w-64 lg:shadow-xl">
        {item.links.map(([href, label]) => <Link key={href} href={href} onClick={close} className={linkClass}>{label}</Link>)}
      </div>
    </div>;
  }
  return <nav ref={root} aria-label="Main navigation" className="order-last w-full lg:order-none lg:w-auto" onKeyDown={event => {
    if (event.key !== "Escape") return;
    if (open) { document.getElementById(`nav-button-${open}`)?.focus(); setOpen(null); }
    else if (mobile) { setMobile(false); document.getElementById("career-mobile-menu")?.focus(); }
  }}>
    <button id="career-mobile-menu" type="button" aria-expanded={mobile} aria-controls="career-nav-links" onClick={() => { setMobile(!mobile); setOpen(null); }} className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-700 bg-[#18283f] px-4 py-3 text-sm font-medium text-slate-100 hover:border-sky-400 focus-visible:outline-2 focus-visible:outline-sky-400 lg:hidden"><span>Menu</span><span aria-hidden="true">{mobile ? "✕" : "☰"}</span></button>
    <div id="career-nav-links" className={`${mobile ? "flex" : "hidden"} mt-2 flex-col gap-1 lg:mt-0 lg:flex lg:flex-row lg:items-center`}>
      <a href="#jobs" onClick={close} className={linkClass}>Find Jobs</a>
      {group(0)}{group(1)}
      <a href="#assistant" onClick={close} className={linkClass}>AI Assistant</a>
      {group(2)}
      <a href="/help" onClick={close} className={linkClass}>Help</a>
    </div>
  </nav>;
}

export default function Home() {
  const router = useRouter();
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [bookmarkOwner, setBookmarkOwner] = useState<string | null>(null);
  const [bookmarksReady, setBookmarksReady] = useState(false);
  const [bookmarkBusy, setBookmarkBusy] = useState(false);
  const [bookmarkMessage, setBookmarkMessage] = useState("");
  const [bookmarkError, setBookmarkError] = useState("");
  async function toggleBookmark(job: Job) {
    if (!LOCAL_JOBS || bookmarkBusy || signingOut || !bookmarksReady || !job.job_id?.trim()) return;
    setBookmarkBusy(true); setBookmarkError(""); setBookmarkMessage("");
    try {
      const supabase = createClient();
      const {data: {user}, error: authError} = await supabase.auth.getUser();
      if (authError || !user || user.id !== bookmarkOwner) throw new Error("Sign in again to manage saved jobs.");
      const id = job.job_id;
      const removing = savedIds.has(id);
      if (removing) {
        const {error} = await supabase.from("saved_jobs").delete().eq("user_id", user.id).eq("job_id", id);
        if (error) throw error;
      } else {
        const {error} = await supabase.from("saved_jobs").insert({
          user_id: user.id, job_id: id, job_title: job.job_title,
          employer_name: job.employer_name ?? "", job_location: job.job_location ?? "",
          job_description: "", job_apply_link: safeApplyLink(job.job_apply_link)
        });
        if (error && error.code !== "23505") throw error;
      }
      setSavedIds(previous => { const next = new Set(previous); if (removing) next.delete(id); else next.add(id); return next; });
      setBookmarkMessage(removing ? "Job removed from your saved jobs." : "Job saved to your account.");
    } catch (err) { setBookmarkError(err instanceof Error ? err.message : "Unable to update saved jobs. Please try again."); }
    finally { setBookmarkBusy(false); }
  }
  async function trackApplication(job: Job) {
    if (signingOut) return;
    try {
      const {data: {user}, error} = await createClient().auth.getUser();
      if (error || !user) { router.push("/login"); return; }
      sessionStorage.setItem("cybertrace:job:/applications", JSON.stringify({
        user_id: user.id, job_id: job.job_id || null,
        job_title: (job.job_title || "").slice(0,300),
        employer_name: (job.employer_name || "").slice(0,300),
        job_location: (job.job_location || "").slice(0,300),
        job_apply_link: safeApplyLink(job.job_apply_link), created_at: Date.now()
      }));
      router.push("/applications?from=job");
    } catch { setJobsError("Unable to transfer job details. Open My Applications and enter them manually."); }
  }
  function openCareerTool(job: Job, path: "/resume" | "/cover-letter" | "/interview") {
    try {
      sessionStorage.setItem("cybertrace:job:" + path, JSON.stringify({
        job_title: job.job_title || "", employer_name: job.employer_name || "",
        job_description: cleanDescription(job.job_description || ""),
        created_at: Date.now()
      }));
      router.push(path + "?from=job");
    } catch { setMatchError("Unable to transfer job details. Open the career tool and enter them manually."); }
  }
  const [jobResults, setJobResults] = useState<JobSearchResponse | null>(null);
  const [jobsLoading, setJobsLoading] = useState(false);
  const [jobsError, setJobsError] = useState("");
  async function handleJobSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (jobsLoading || !LOCAL_JOBS) return;
    const form = new FormData(event.currentTarget);
    const title = String(form.get("keywords") ?? "").trim();
    const location = String(form.get("location") ?? "").trim();
    setJobsError("");
    setJobResults(null);
    if (!title) { setJobsError("Enter a job title or keyword."); return; }
    setJobsLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/jobs/search`, {
        method: "POST", headers: {"Content-Type": "application/json"},
        body: JSON.stringify({title, location, employment_type: String(form.get("employment_type") ?? "ALL"), remote_only: form.get("remote_only") === "on", date_posted: "all"}),
      });
      const data: JobSearchResponse = await response.json();
      if (!response.ok || !Array.isArray(data.jobs)) throw new Error(typeof data.detail === "string" ? data.detail : "Unable to retrieve job listings.");
      setJobResults(data);
    } catch (err) { setJobsError(err instanceof Error ? err.message : "Job search failed."); }
    finally { setJobsLoading(false); }
  }
  const [applicationCount, setApplicationCount] = useState<number | null>(null);
  const [applicationCountError, setApplicationCountError] = useState(false);
  const [hasProfile, setHasProfile] = useState<boolean | null>(null);
  const [accountLoading, setAccountLoading] = useState(true);
  const [accountEmail, setAccountEmail] = useState<string | null>(null);
  const [accountError, setAccountError] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  useEffect(() => {
    const supabase = createClient();
    let active = true;
    let revision = 0;
    async function checkAccount() {
      const current = ++revision;
      setApplicationCount(null); setApplicationCountError(false); setHasProfile(null);
      setBookmarksReady(false);
      setBookmarkOwner(null);
      setSavedIds(new Set());
      setBookmarkMessage(""); setBookmarkError("");
      const { data, error } = await supabase.auth.getUser();
      if (!active || current !== revision) return;
      setAccountEmail(error ? null : data.user?.email ?? null);
      setAccountError(error && error.name !== "AuthSessionMissingError" ? "Unable to verify your login session." : "");
      setAccountLoading(false);
      if (!error && data.user) {
        const owner = data.user.id;
        const [applications, profile] = await Promise.all([
          supabase.from("job_applications").select("id", { count: "exact", head: true }).eq("user_id", owner),
          supabase.from("career_profiles").select("user_id").eq("user_id", owner).maybeSingle(),
        ]);
        if (!active || current !== revision) return;
        setApplicationCountError(!!applications.error || applications.count === null);
        setApplicationCount(applications.error ? null : applications.count);
        setHasProfile(profile.error ? null : !!profile.data);
        const ids = new Set<string>();
        for (let offset = 0; ; offset += 500) {
          const {data: rows, error: savedError} = await supabase.from("saved_jobs").select("job_id").eq("user_id", owner).order("job_id").range(offset, offset + 499);
          if (!active || current !== revision) return;
          if (savedError) { setBookmarkError("Unable to load saved jobs. Refresh to retry."); return; }
          for (const row of rows ?? []) if (typeof row.job_id === "string") ids.add(row.job_id);
          if (!rows || rows.length < 500) break;
        }
        setSavedIds(ids); setBookmarkOwner(owner); setBookmarksReady(true);
      }
    }
    void checkAccount();
    const { data: { subscription } } = supabase.auth.onAuthStateChange(() => {
      window.setTimeout(() => { if (active) void checkAccount(); }, 0);
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);
  async function handleSignOut() {
    if (loading || matchPending || chatLoading || bookmarkBusy) return;
    setSigningOut(true);
    setAccountError("");
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      setAccountEmail(null);
      setApplicationCount(null); setApplicationCountError(false); setHasProfile(null);
      setSavedIds(new Set()); setBookmarkOwner(null); setBookmarksReady(false); setBookmarkMessage(""); setBookmarkError("");
      setSelectedJob("");
      setMatchError("");
      setAnalysis(null);
      setReport("");
      setNetworkingMessage("");
      setChatHistory([]);
      setSkills("");
      setExperience("");
      setJobDescription("");
    } catch (err) {
      setAccountError(err instanceof Error ? err.message : "Sign out failed.");
    } finally {
      setSigningOut(false);
    }
  }
  const [skills, setSkills] = useState("");
  const [experience, setExperience] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [analysis, setAnalysis] =
    useState<CareerAnalysis | null>(null);
  const [report, setReport] = useState("");
  const [networkingMessage, setNetworkingMessage] =
    useState("");
  const [model, setModel] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [copyStatus, setCopyStatus] = useState("");
  const [chatInput, setChatInput] = useState("");
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState("");
  const [chatModel, setChatModel] = useState("");
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileStatus, setProfileStatus] = useState("");
  const [selectedJob, setSelectedJob] = useState("");
  const [matchPending, setMatchPending] = useState(false);
  const [matchError, setMatchError] = useState("");
  // Load only the signed-in student's saved career information.
  // The job description stays separate and is never overwritten.
  useEffect(() => {
    let active = true;
    async function loadSavedProfile() {
      try {
        const supabase = createClient();
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError && authError.name !== "AuthSessionMissingError") throw authError;
        if (!active) return;
        if (!user) {
          setProfileStatus("Sign in to load your saved career profile.");
          return;
        }
        const { data, error: profileError } = await supabase
          .from("career_profiles")
          .select("skills, coursework, projects, experience")
          .eq("user_id", user.id)
          .maybeSingle();
        if (profileError) throw profileError;
        if (!active) return;
        if (data) {
          const combinedSkills = [data.skills, data.coursework]
            .filter((value): value is string => typeof value === "string" && value.trim().length > 0)
            .join("\n\nCoursework: ");
          const combinedExperience = [data.projects, data.experience]
            .filter((value): value is string => typeof value === "string" && value.trim().length > 0)
            .join("\n\nExperience: ");
          setSkills(combinedSkills);
          setExperience(combinedExperience);
          setProfileStatus("Saved career profile loaded. You can edit these fields before using AI.");
        } else {
          setProfileStatus("No saved career profile yet. Create one using My Profile.");
        }
      } catch (err) {
        if (active) setProfileStatus(
          err instanceof Error ? `Could not load profile: ${err.message}` : "Could not load saved career profile."
        );
      } finally {
        if (active) setProfileLoading(false);
      }
    }
    void loadSavedProfile();
    return () => { active = false; };
  }, []);
  async function handleChat(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const question = chatInput.trim();
    if (!question || chatLoading) return;
    const previousHistory = chatHistory;
    setChatInput("");
    setChatError("");
    setChatLoading(true);
    setChatHistory([...previousHistory, { role: "user", content: question }]);
    try {
      const response = await fetch(`${API_BASE_URL}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: question,
          history: previousHistory.slice(-8),
          skills: skills.trim(),
          experience: experience.trim(),
          job_description: jobDescription.trim(),
        }),
      });
      const data: ChatResponse = await response.json();
      if (!response.ok || !data.reply) {
        const detail = typeof data.detail === "string" ? data.detail : "AI assistant could not respond.";
        throw new Error(detail);
      }
      setChatHistory((current) => [...current, {
        role: "assistant",
        content: data.reply!.replace(/\\n/g, "\n"),
      }]);
      setChatModel(data.model ?? "");
    } catch (err) {
      setChatHistory(previousHistory);
      setChatInput(question);
      setChatError(err instanceof Error ? err.message : "Unable to connect to AI assistant.");
    } finally {
      setChatLoading(false);
    }
  }
  async function analyzeQualifications(inputSkills: string, inputExperience: string, description: string, label = "", metadata?: { job_title: string; employer_name: string; candidate_name: string }) {
    if (loading) return;
    setSelectedJob(label);
    if (!inputSkills.trim() || !description.trim()) {
      setError(
        "Please enter your skills and a job description."
      );
      return;
    }
    setLoading(true);
    setError("");
    setMessage("");
    setAnalysis(null);
    setReport("");
    setNetworkingMessage("");
    setModel("");
    setCopyStatus("");
    try {
      const response = await fetch(
        `${API_BASE_URL}/analyze`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            skills: inputSkills.trim(),
            experience: inputExperience.trim(),
            job_description: description.trim(),
            ...metadata,
          }),
        }
      );
      const data: AnalysisResponse =
        await response.json();
      if (!response.ok) {
        throw new Error(
          typeof data.detail === "string"
            ? data.detail
            : "The analysis could not be completed."
        );
      }
      if (!data.analysis) {
        throw new Error(
          "The backend did not return structured analysis."
        );
      }
      setAnalysis(data.analysis);
      setReport(data.report ?? "");
      setNetworkingMessage(
        data.analysis.networking_message ?? ""
      );
      setModel(data.model ?? "");
      setMessage(data.message);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to connect to the backend."
      );
    } finally {
      setLoading(false);
    }
  }
  async function handleAnalyze() {
    if (matchPending) return;
    if (!window.confirm("Send your reviewed skills, experience and job description to the configured AI provider for analysis?")) return;
    await analyzeQualifications(skills, experience, jobDescription);
  }
  async function handleJobMatch(job: Job) {
    if (loading || matchPending || signingOut) return;
    setMatchError("");
    setMatchPending(true);
    try {
      const supabase = createClient();
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) throw new Error("Sign in to analyze a job using your saved career profile.");
      const { data, error: profileError } = await supabase.from("career_profiles")
        .select("full_name, skills, coursework, projects, experience, education, certifications")
        .eq("user_id", user.id).maybeSingle();
      if (profileError) throw profileError;
      if (!data || !data.skills?.trim()) throw new Error("Save your skills in My Profile before analyzing a job.");
      const inputSkills = [data.skills, data.coursework].filter(Boolean).join("\n\nCoursework: ");
      const inputExperience = [["Projects", data.projects], ["Experience", data.experience], ["Education", data.education], ["Certifications", data.certifications]].filter(([, value]) => value?.trim()).map(([label, value]) => `${label}: ${value}`).join("\n\n");
      const description = cleanDescription(job.job_description ?? "");
      if (!description) throw new Error("This listing has no job description to analyze.");
      if (inputSkills.length > 5000 || inputExperience.length > 10000 || description.length > 15000) throw new Error("The profile or job description exceeds the analysis limit. Use Job Readiness to review and shorten the text first.");
      if (!window.confirm("Send your saved career qualifications, name and this job description to the configured AI provider for analysis?")) return;
      setSkills(inputSkills);
      setExperience(inputExperience);
      setJobDescription(description);
      const label = `${job.job_title} — ${job.employer_name || "Employer not listed"}`;
      document.getElementById("match-report")?.scrollIntoView({ behavior: "smooth", block: "start" });
      await analyzeQualifications(inputSkills, inputExperience, description, label, { job_title: (job.job_title || "").slice(0, 300), employer_name: (job.employer_name || "").slice(0, 300), candidate_name: (data.full_name || "").slice(0, 300) });
    } catch (err) {
      setMatchError(err instanceof Error ? err.message : "Unable to load your saved profile.");
    } finally {
      setMatchPending(false);
    }
  }
  async function copyText(
    text: string,
    successMessage: string
  ) {
    try {
      await navigator.clipboard.writeText(text);
      setCopyStatus(successMessage);
    } catch {
      setCopyStatus(
        "Copy failed. Please select and copy the text manually."
      );
    }
  }
  function buildUpdatedReport() {
    if (!analysis) {
      return report;
    }
    return [
      "CYBERTRACE AI - CAREER READINESS REPORT",
      "",
      "1. MATCHING QUALIFICATIONS",
      ...analysis.matching_qualifications.map(
        (item) => `- ${item}`
      ),
      "",
      "2. RELATED EXPERIENCE - VERIFY",
      ...analysis.related_experience.map(
        (item) => `- ${item}`
      ),
      "",
      "3. MISSING OR UNVERIFIED SKILLS",
      ...analysis.unverified_requirements.map(
        (item) => `- ${item}`
      ),
      "",
      "4. RECOMMENDED IMPROVEMENTS",
      ...analysis.recommendations.map(
        (item) => `- ${item}`
      ),
      "",
      "5. PROFESSIONAL NETWORKING MESSAGE",
      networkingMessage,
      "",
      "AI-generated suggestions require verification.",
    ].join("\n");
  }
  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="border-b border-slate-800 bg-[#080f1e]">
        <div className="ct-container flex flex-wrap items-center justify-between gap-4 py-4">
          <Link href="/" aria-label="CyberTrace AI home" className="flex items-center gap-3">
            <Image src="/cybertrace-icon.png" alt="" width={44} height={44} className="rounded-lg" />
            <span className="text-xl font-bold tracking-tight">CyberTrace <span className="text-sky-400">AI</span></span>
          </Link>
          <CareerNavigation signedIn={!!accountEmail} />
          <div className="flex flex-wrap items-center gap-3 text-sm">
            {accountLoading ? <span className="ct-muted">Checking account...</span> : accountEmail ? (
              <AccountMenu key={accountEmail} email={accountEmail} onSignOut={handleSignOut} signingOut={signingOut} disabled={loading || matchPending || chatLoading || bookmarkBusy} />
            ) : <><Link href="/login" className="ct-button-secondary">Sign in</Link><Link href="/register" className="ct-button-primary">Get started</Link></>}
          </div>
        </div>
      </header>
      <section id="jobs" className="ct-hero border-b border-slate-800">
        <div className="ct-container">
          <div className="py-12 text-center sm:py-16">
            <p className="text-xs font-semibold uppercase tracking-widest text-sky-400">Your AI-powered career platform</p>
            <h1 className="ct-heading mt-4 text-4xl sm:text-6xl">Your future starts here.</h1>
            <p className="ct-gradient-text mt-3 text-xl font-semibold sm:text-3xl">Find the right opportunity with AI.</p>
            <p className="mt-4 text-sm text-slate-300">Students · New graduates · Career seekers</p>
            <form className="ct-card mx-auto mt-8 max-w-5xl text-left" onSubmit={handleJobSearch}>
              <fieldset disabled={jobsLoading || !LOCAL_JOBS} className="grid items-end gap-4 md:grid-cols-2">
                <div><label htmlFor="keywords" className="ct-label">What are you looking for?</label><input id="keywords" name="keywords" className="ct-input" placeholder="Job title, skills or keywords" maxLength={150} required /></div>
                <div><label htmlFor="location" className="ct-label">Preferred location</label><input id="location" name="location" className="ct-input" placeholder="City, state or ZIP" maxLength={150} /></div>
                <div><label htmlFor="employment_type" className="ct-label">Employment type</label><select id="employment_type" name="employment_type" className="ct-input bg-slate-900" defaultValue="ALL"><option value="ALL">All types</option><option value="FULLTIME">Full-time</option><option value="PARTTIME">Part-time</option><option value="INTERN">Internship</option><option value="CONTRACTOR">Contract</option></select></div>
                <label className="flex items-center gap-2 py-3 text-sm"><input type="checkbox" name="remote_only" className="accent-blue-500" /> Remote jobs only</label>
                <button className="ct-button-primary md:col-span-2" type="submit">{jobsLoading ? "Finding jobs..." : "Find Matching Jobs"}</button>
              </fieldset>
              <p className="mt-3 text-xs text-slate-400">{LOCAL_JOBS ? "Real US listings via JSearch. Results match your search keywords and filters, Use Analyze My Qualifications to compare a listing with your saved profile." : "Integrated job search is currently available in local development only."}</p>
            </form>
            {jobsLoading && <p role="status" className="mt-5 text-sky-300">Searching real job listings...</p>}
            {jobsError && <p role="alert" className="mt-5 text-red-300">{jobsError}</p>}
            {matchError && <p role="alert" className="mt-4 text-red-300">{matchError} <Link href="/profile" className="underline">My Profile</Link></p>}
            {bookmarkMessage && <p role="status" className="mt-4 text-sky-300">{bookmarkMessage}</p>}
            {bookmarkError && <p role="alert" className="mt-4 text-red-300">{bookmarkError}</p>}
            {jobResults && <section className="mx-auto mt-8 max-w-5xl text-left" aria-label="Job search results">
              <h2 className="ct-heading text-2xl" role="status">{jobResults.jobs?.length ?? 0} jobs found</h2>
              <p className="mt-2 text-sm ct-muted">{jobResults.query}{jobResults.cached ? " · Cached results" : ""} · Verify availability and requirements with the employer.</p>
              {!jobResults.jobs?.length && <p className="mt-4 ct-muted">No results. Try broader keywords or different filters.</p>}
              <div className="mt-5 grid gap-4 md:grid-cols-2">
                {jobResults.jobs?.map((job, index) => {
                  const link = safeApplyLink(job.job_apply_link);
                  return <article key={`${job.job_id ?? job.job_title}-${index}`} className="ct-card min-w-0 flex flex-col gap-3">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="min-w-0 break-words text-xl font-semibold text-sky-300">{job.job_title}</h3>
                      {!accountLoading && !accountEmail ? <Link href="/login" className="ct-button-secondary shrink-0 text-xs">Sign in to save</Link> : <button type="button" aria-pressed={!!job.job_id && savedIds.has(job.job_id)} disabled={!LOCAL_JOBS || !bookmarksReady || bookmarkBusy || signingOut || !job.job_id?.trim()} onClick={() => void toggleBookmark(job)} className="ct-button-secondary flex shrink-0 items-center gap-2 text-sm disabled:opacity-50" title={!job.job_id?.trim() ? "Listing has no provider ID" : "Save or remove this job"}>
                        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill={job.job_id && savedIds.has(job.job_id) ? "#38BDF8" : "none"} stroke="#38BDF8" strokeWidth="2"><path d="M6 4h12v16l-6-4-6 4z"/></svg>
                        {job.job_id && savedIds.has(job.job_id) ? "Saved" : "Save Job"}
                      </button>}
                    </div>
                    <p className="font-medium">{job.employer_name || "Employer not listed"}</p>
                    <p className="text-sm ct-muted">{job.job_location || "Location not listed"}{job.job_is_remote === true ? " · Remote" : ""}</p>
                    <p className="text-sm ct-muted">{job.job_employment_type || "Employment type not listed"}</p>
                    <p className="text-sm font-semibold">{salaryLabel(job)}</p>
                    {(job.job_min_salary != null || job.job_max_salary != null) && <p className="text-xs ct-muted">API-reported salary · Verify with employer</p>}
                    {job.job_description && <details className="rounded-lg border border-slate-700 p-3"><summary className="cursor-pointer text-sm text-sky-300">View job description</summary><p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-slate-300">{cleanDescription(job.job_description)}</p></details>}
                    <p className="mt-auto text-xs ct-muted">Source: {job.job_publisher || "JSearch"}{job.job_apply_is_direct === true ? " · Reported direct application" : " · External listing"}</p>
                    <div className="space-y-2 rounded-xl border border-slate-700 p-3">
                      <p className="text-sm font-semibold text-sky-300">AI Career Toolkit</p>
                      <button type="button" disabled={loading || matchPending || signingOut || !job.job_description?.trim()} onClick={() => void handleJobMatch(job)} className="ct-button-secondary w-full text-left disabled:opacity-50">{loading || matchPending ? "Analysis in progress..." : "Analyze My Qualifications"}</button>
                      {([["/resume", "Tailor My Resume"], ["/cover-letter", "Generate Cover Letter"], ["/interview", "Practice Interview"]] as const).map(([path, label]) => <button key={path} type="button" onClick={() => openCareerTool(job, path)} className="ct-button-secondary w-full text-left">{label}</button>)}
                      <p className="text-xs ct-muted">Review your information before AI generation. Opening a career tool does not use AI credits.</p>
                    </div>
                    <button type="button" disabled={accountLoading || signingOut} onClick={() => void trackApplication(job)} className="ct-button-secondary flex items-center justify-center gap-2 disabled:opacity-50"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2h6v2M9 10h6M9 14h6"/></svg>{accountEmail ? "Track Application" : "Sign in to track"}</button>
                    {link ? <a href={link} target="_blank" rel="noopener noreferrer" className="ct-button-primary text-center">Apply Now ↗</a> : <p className="text-sm ct-muted">Application link unavailable</p>}
                  </article>;
                })}
              </div>
            </section>}
          </div>
        </div>
      </section>
      <div className="ct-container">
        <div className="space-y-10 py-10">
        {accountError && <p role="alert" className="text-sm text-red-300">{accountError}</p>}
        {accountEmail && !accountLoading && <section id="career-overview" aria-label="Your career overview" className="ct-card scroll-mt-6">
          <h2 className="ct-heading text-2xl">Your career overview</h2>
          <p className="mt-2 text-sm ct-muted">Quick access to your career information and opportunities.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <Link href="/profile" className="rounded-xl border border-slate-700 p-4 hover:border-sky-400 focus-visible:outline-2 focus-visible:outline-sky-400">
              <h3 className="font-semibold">Career Profile</h3>
              <p className="mt-2 text-lg font-semibold text-sky-300">{hasProfile === null ? "Status unavailable" : hasProfile ? "Profile created" : "Not created yet"}</p>
              <p className="mt-2 text-sm text-sky-400">{hasProfile === false ? "Create profile" : "Manage profile"} →</p>
            </Link>
            <Link href="/saved-jobs" className="rounded-xl border border-slate-700 p-4 hover:border-sky-400 focus-visible:outline-2 focus-visible:outline-sky-400">
              <h3 className="font-semibold">Saved Jobs</h3>
              <p className="mt-2 text-2xl font-bold text-sky-300">{bookmarksReady ? savedIds.size : "—"}</p>
              {!bookmarksReady && <p className="text-xs ct-muted">{bookmarkError ? "Count unavailable" : "Loading count…"}</p>}
              <p className="mt-2 text-sm text-sky-400">View saved jobs →</p>
            </Link>
            <Link href="/applications" className="rounded-xl border border-slate-700 p-4 hover:border-sky-400 focus-visible:outline-2 focus-visible:outline-sky-400">
              <h3 className="font-semibold">Applications</h3>
              <p className="mt-2 text-2xl font-bold text-sky-300">{applicationCount ?? "—"}</p>
              {applicationCount === null && <p className="text-xs ct-muted">{applicationCountError ? "Count unavailable" : "Loading count…"}</p>}
              <p className="mt-2 text-sm text-sky-400">Track applications →</p>
            </Link>
          </div>
        </section>}
        <section id="onboarding" className="scroll-mt-6">
          <h2 className="ct-heading text-2xl">Start your career journey</h2>
          <p className="mt-2 ct-muted">Choose how you want to create your career profile.</p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { icon: "↑", title: "Upload Résumé", desc: "Import skills, education and experience from a PDF or DOCX.", action: "Upload résumé", color: "#38bdf8" },
              { icon: "✎", title: "Build a Résumé", desc: "Create and download a professional résumé with AI assistance.", action: "Create résumé", color: "#38bdf8" },
              { icon: "in", title: "LinkedIn", desc: "Import professional information through supported, authorized methods.", action: "Import profile", color: "#0a66c2" },
              { icon: "i", title: "Indeed", desc: "Explore job listings and supported career information imports.", action: "Explore Indeed", color: "#2557a7" },
            ].map((tool) => <article key={tool.title} className="ct-card flex flex-col gap-4"><span aria-hidden="true" className="flex h-12 w-12 items-center justify-center rounded-xl text-2xl font-bold text-white" style={{backgroundColor: tool.color === "#38bdf8" ? "#164e63" : tool.color}}>{tool.icon}</span><h3 className="text-xl font-semibold">{tool.title}</h3><p className="flex-1 text-sm leading-6 ct-muted">{tool.desc}</p>{tool.title === "Build a Résumé" ? <Link href="/resume" className="ct-button-primary">{tool.action}</Link> : <Link className="ct-button-primary" href={tool.title === "LinkedIn" ? "/import?source=linkedin" : tool.title === "Indeed" ? "/import?source=indeed" : "/import?source=resume"}>{tool.title === "Indeed" ? "Import résumé" : tool.action}</Link>}{tool.title === "Indeed" && <a href="https://www.indeed.com/" target="_blank" rel="noopener noreferrer" className="text-sm text-sky-400">Explore Indeed ↗</a>}<p className="text-xs text-slate-400">{tool.title === "Build a Résumé" ? "Résumé builder" : "Local import prototype"}</p></article>)}
          </div>
          <p className="mt-4 text-sm ct-muted">Prefer manual entry? <Link href="/profile" className="text-sky-400 underline">Create or edit your career profile</Link>.</p>
        </section>
        <section id="tools" className="scroll-mt-6">
          <h2 className="ct-heading text-2xl">Your AI career toolkit</h2><p className="mt-2 ct-muted">Choose what you want to accomplish today.</p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <a href="#assistant" className="ct-card ct-card-interactive"><p className="text-sm text-sky-400">AI GUIDANCE</p><h3 className="mt-3 text-xl font-semibold">AI Career Assistant</h3><p className="mt-2 text-sm ct-muted">Get personalized career guidance.</p><p className="mt-4 text-sm text-sky-400">Start a conversation →</p></a>
            <a href="#readiness" className="ct-card ct-card-interactive"><p className="text-sm text-sky-400">QUALIFICATION ANALYSIS</p><h3 className="mt-3 text-xl font-semibold">Job Matching</h3><p className="mt-2 text-sm ct-muted">Compare your skills with a real job description.</p><p className="mt-4 text-sm text-sky-400">Analyze a job →</p></a>
            {([["/resume", "Resume Builder", "Create and tailor your resume."], ["/cover-letter", "Cover Letter Generator", "Draft tailored cover letters."], ["/interview", "Interview Preparation", "Practice interview questions."]] as const).map(([path, title, desc]) => <Link key={path} href={path} className="ct-card ct-card-interactive"><p className="text-xs text-sky-400">CAREER TOOL</p><h3 className="mt-3 text-xl font-semibold">{title}</h3><p className="mt-2 text-sm ct-muted">{desc}</p></Link>)}
            <Link href="/saved-jobs" className="ct-card ct-card-interactive"><p className="text-xs text-sky-400">CAREER TOOL</p><h3 className="mt-3 text-xl font-semibold">Saved Jobs</h3><p className="mt-2 text-sm ct-muted">Bookmark opportunities for later.</p><p className="mt-4 text-sm text-sky-400">View saved jobs →</p></Link>
            <Link href="/applications" className="ct-card ct-card-interactive"><p className="text-xs text-sky-400">CAREER TOOL</p><h3 className="mt-3 text-xl font-semibold">Application Tracker</h3><p className="mt-2 text-sm ct-muted">Organize applications, track statuses, interviews and follow-ups.</p><p className="mt-4 text-sm text-sky-400">View my applications →</p></Link>
          </div>
        </section>
        <section id="readiness" className="scroll-mt-6">
          <h2 className="ct-heading text-2xl">Check your job readiness</h2><p className="mt-2 mb-5 ct-muted">Select Analyze My Qualifications on a job listing to use your saved profile automatically, or open the manual analysis form below.</p>
        <details className="ct-card">
          <summary className="cursor-pointer font-semibold text-sky-400">Review profile or analyze a job manually</summary>
          <p role="status" className="my-3 text-sm ct-muted">{profileLoading ? "Loading profile…" : profileStatus}</p>
          <p className="my-3 text-sm ct-muted">Edits here apply to this analysis only. To save changes, visit <Link href="/profile" className="text-sky-400 underline">My Profile</Link>.</p>
        <div className="grid gap-6 md:grid-cols-2">
          <section className="rounded-xl border border-slate-800 bg-slate-900 p-6 shadow-sm">
            <h2 className="mb-5 text-lg font-semibold">
              Your Career Profile
            </h2>
            <label
              htmlFor="skills"
              className="mb-2 block text-sm font-medium"
            >
              Skills and Coursework
            </label>
            <textarea
              id="skills"
              value={skills}
              onChange={(event) =>
                setSkills(event.target.value)
              }
              maxLength={5000}
              placeholder="Python, SQL, Linux, cybersecurity..."
              className="mb-5 h-32 w-full rounded-lg border border-slate-700 p-3 text-sm focus:border-blue-500 focus:outline-none"
            />
            <label
              htmlFor="experience"
              className="mb-2 block text-sm font-medium"
            >
              Projects and Experience
            </label>
            <textarea
              id="experience"
              value={experience}
              onChange={(event) =>
                setExperience(event.target.value)
              }
              maxLength={10000}
              placeholder="Describe your projects, labs, and experience..."
              className="h-32 w-full rounded-lg border border-slate-700 p-3 text-sm focus:border-blue-500 focus:outline-none"
            />
          </section>
          <section className="rounded-xl border border-slate-800 bg-slate-900 p-6 shadow-sm">
            <h2 className="mb-5 text-lg font-semibold">
              Internship or Job Description
            </h2>
            <label
              htmlFor="jobDescription"
              className="mb-2 block text-sm font-medium"
            >
              Paste the Job Description
            </label>
            <textarea
              id="jobDescription"
              value={jobDescription}
              onChange={(event) =>
                setJobDescription(event.target.value)
              }
              maxLength={15000}
              placeholder="Paste internship or job requirements here..."
              className="h-64 w-full rounded-lg border border-slate-700 p-3 text-sm focus:border-blue-500 focus:outline-none"
            />
          </section>
        </div>
        <button
          type="button"
          onClick={handleAnalyze}
          disabled={loading || matchPending}
          className="mt-6 rounded-lg bg-blue-600 px-6 py-3 font-semibold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading
            ? "Analyzing with AI..."
            : "Analyze Career Readiness"}
        </button>
        </details>
        </section>
        <section id="assistant" className="scroll-mt-6 mt-8 rounded-xl border border-slate-800 bg-slate-900 p-6 shadow-sm" aria-label="AI Career Assistant">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold">CyberTrace AI Career Assistant</h2>
              <p className="mt-1 text-sm text-slate-300">
                Ask about internships, skills, or your career plan. Your current form entries provide context.
              </p>
            </div>
            <button type="button" disabled={chatLoading || chatHistory.length === 0}
              onClick={() => { setChatHistory([]); setChatError(""); setChatModel(""); }}
              className="rounded-lg border border-slate-700 px-3 py-2 text-sm disabled:opacity-50">
              Clear conversation
            </button>
          </div>
          <div role="log" aria-live="polite" aria-label="Conversation"
            className="mt-5 max-h-96 min-h-48 space-y-3 overflow-y-auto rounded-lg bg-[#080f1e] p-4">
            {chatHistory.length === 0 && (
              <p className="text-sm text-slate-400">Start by asking: What should I learn to become a SOC Analyst?</p>
            )}
            {chatHistory.map((item, index) => (
              <div key={index} className={`flex ${item.role === "user" ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[90%] whitespace-pre-wrap break-words rounded-xl px-4 py-3 text-sm leading-6 ${
                  item.role === "user" ? "bg-blue-600 text-white" : "border border-slate-800 bg-slate-900 text-slate-200"
                }`}>
                  <p className="mb-1 text-xs font-semibold opacity-75">{item.role === "user" ? "You" : "Career Assistant"}</p>
                  {item.content}
                </div>
              </div>
            ))}
            {chatLoading && <p className="text-sm text-slate-400">Career Assistant is thinking...</p>}
          </div>
          {chatError && <p role="alert" className="mt-3 text-sm text-red-300">{chatError}</p>}
          <form onSubmit={handleChat} className="mt-4 flex flex-col gap-3 sm:flex-row">
            <label htmlFor="chatInput" className="sr-only">Ask the Career Assistant</label>
            <input id="chatInput" type="text" maxLength={3000} value={chatInput}
              onChange={(event) => setChatInput(event.target.value)}
              placeholder="Ask a career question..."
              className="min-w-0 flex-1 rounded-lg border border-slate-700 px-4 py-3 text-sm focus:border-blue-500 focus:outline-none" />
            <button type="submit" disabled={chatLoading || !chatInput.trim()}
              className="rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50">
              {chatLoading ? "Thinking..." : "Send"}
            </button>
          </form>
          <p className="mt-3 text-xs text-slate-400">
            {chatModel ? `Model: ${chatModel}. ` : ""}Conversations are stored only in this browser session's page state and disappear on refresh.
            AI advice may be inaccurate; verify qualifications before using them.
          </p>
        </section>
        <div id="match-report" className="scroll-mt-6" aria-live="polite">
          {selectedJob && <p className="text-lg font-semibold text-sky-300">Selected job: {selectedJob}</p>}
          {loading && <p role="status" className="mt-2 text-slate-300">Analyzing qualifications with AI…</p>}
        </div>
        {error && (
          <div
            role="alert"
            className="mt-6 rounded-lg border border-red-800 bg-red-950/40 p-4 text-sm text-red-200"
          >
            {error}
          </div>
        )}
        {message && (
          <div
            role="status"
            className="mt-6 rounded-lg border border-green-800 bg-green-950/30 p-4 text-sm text-green-200"
          >
            {message}
          </div>
        )}
        {analysis && (
          <div className="mt-10 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-bold">
                  {selectedJob ? "Your Personalized Job Match" : "Your Career Readiness Report"}
                </h2>
                <p className="mt-1 text-sm text-slate-300">
                  Review your qualifications and suggested
                  next steps.
                </p>
              </div>
              {model && (
                <span className="rounded-full bg-blue-950 px-3 py-1 text-xs font-medium text-sky-200">
                  AI Model: {model}
                </span>
              )}
            </div>
            {(() => {
              const required = new Set(analysis.job_requirements.map(item => item.trim().toLowerCase()).filter(Boolean));
              const confirmed = new Set(analysis.matching_qualifications.map(item => item.trim().toLowerCase()).filter(item => required.has(item)));
              const related = new Set(analysis.related_experience.map(item => item.trim().toLowerCase()).filter(item => required.has(item) && !confirmed.has(item)));
              const unverified = required.size - confirmed.size - related.size;
              const groups = [{label: "Confirmed", count: confirmed.size, color: "#4ade80"}, {label: "Related", count: related.size, color: "#38bdf8"}, {label: "Unverified", count: unverified, color: "#fbbf24"}];
              return <section className="ct-card space-y-4">
                <h3 className="text-xl font-semibold">Your Qualification Overview</h3>
                {required.size === 0 ? <p className="ct-muted">Insufficient explicit entry requirements to assess coverage.</p> : <>
                  <div className="grid grid-cols-3 gap-2">{groups.map(group => <div key={group.label} className="rounded-lg border border-slate-700 p-3 text-center"><p className="text-3xl font-bold" style={{color: group.color}}>{group.count}</p><p className="text-xs sm:text-sm">{group.label}</p></div>)}</div>
                  <div className="flex h-3 overflow-hidden rounded-full bg-slate-700" aria-hidden="true">{groups.map(group => <div key={group.label} style={{width: `${100 * group.count / required.size}%`, backgroundColor: group.color}} />)}</div>
                  <p className="text-sm ct-muted">{confirmed.size} confirmed and {related.size} related out of {required.size} extracted entry requirements. Related evidence is not a confirmed match; unverified does not mean unqualified.</p>
                </>}
                <p className="text-xs ct-muted">{analysis.qualification_details ? `${analysis.qualification_details.filter(d => d.kind === "duty").length} job responsibilities identified and excluded from scoring. ` : ""}This assessment uses self-reported information and is not a hiring probability or verified credential assessment.</p>
              </section>;
            })()}
            {analysis.qualification_details && <section className="ct-card space-y-3"><h3 className="text-xl font-semibold">Qualification evidence</h3><p className="text-sm ct-muted">Expand a category to review the supporting evidence.</p>{["required", "preferred", "duty"].map(kind => {
              const entries = analysis.qualification_details!.filter(d => d.kind === kind);
              return <details key={kind} className="rounded-lg border border-slate-700 p-3"><summary className="cursor-pointer font-semibold text-sky-400">{kind === "required" ? "Entry requirements" : kind === "preferred" ? "Preferred qualifications (not scored)" : "Job responsibilities (not scored)"} ({entries.length})</summary>{entries.length === 0 && <p className="mt-2 text-sm ct-muted">None identified in the supplied description.</p>}{entries.map((d, i) => <article key={`${d.label}-${i}`} className="mt-2 rounded-lg border border-slate-700 p-3 text-sm"><p className="font-semibold">{d.label}{kind !== "duty" && ` — ${d.status}`}</p><p className="mt-1 text-slate-300">Job evidence: {d.job_evidence}</p>{kind !== "duty" && <><p className="mt-1 text-slate-300">Profile evidence: {d.profile_evidence || "Not demonstrated"}</p><p className="mt-1 text-slate-400">{d.reason}</p></>}</article>)}</details>;
            })}</section>}
            <div className="grid gap-5 md:grid-cols-2">
              <ReportCard
                title="Matching Qualifications"
                description="Skills identified as matching the job requirements."
                items={analysis.matching_qualifications}
                emptyMessage="No confirmed matches identified."
                color="green"
              />
              <ReportCard
                title="Related Experience — Verify"
                description="Relevant coursework, skills or experience that may support a job requirement."
                items={analysis.related_experience}
                emptyMessage="No related experience requiring verification was identified."
                color="blue"
              />
              <ReportCard
                title="Missing or Unverified Qualifications"
                description="Job requirements not demonstrated in the information provided."
                items={analysis.unverified_requirements}
                emptyMessage="No unverified requirements were identified among the extracted skills."
                color="amber"
              />
              <ReportCard
                title="Recommended Improvements"
                description="Suggested activities to improve your readiness."
                items={analysis.recommendations}
                emptyMessage="No recommendations generated."
                color="purple"
              />
            </div>
            <section className="rounded-xl border border-slate-800 bg-slate-900 p-6 shadow-sm">
              <h3 className="text-xl font-semibold">
                Professional Networking Message
              </h3>
              <p className="mt-2 text-sm text-slate-300">
                Edit this draft before sending it to a
                recruiter or hiring manager.
              </p>
              <textarea
                aria-label="Editable networking message"
                value={networkingMessage}
                onChange={(event) =>
                  setNetworkingMessage(event.target.value)
                }
                rows={12}
                className="mt-4 w-full rounded-lg border border-slate-700 bg-slate-900 p-4 text-sm leading-7 focus:border-blue-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() =>
                  copyText(
                    networkingMessage,
                    "Networking message copied!"
                  )
                }
                className="mt-3 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800"
              >
                Copy Networking Message
              </button>
            </section>
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() =>
                  copyText(
                    buildUpdatedReport(),
                    "Full report copied!"
                  )
                }
                className="rounded-lg border border-blue-700 px-5 py-2 text-sm font-medium text-sky-400 hover:bg-blue-950"
              >
                Copy Full Report
              </button>
              {copyStatus && (
                <p
                  role="status"
                  className="text-sm text-slate-300"
                >
                  {copyStatus}
                </p>
              )}
            </div>
            <p className="text-xs leading-6 text-slate-400">
              CyberTrace AI provides educational career
              guidance. Skill classifications and AI-generated
              recommendations may be incomplete or inaccurate.
              Verify all qualifications and review networking
              messages before sharing them.
            </p>
          </div>
        )}
        <section id="guide" className="ct-card scroll-mt-6">
          <h2 className="ct-heading text-2xl">User guide</h2>
          <ol className="mt-4 list-decimal space-y-3 pl-5 text-slate-300 text-sm leading-6"><li>Create an account and save your career profile, or enter your skills manually.</li><li>Copy a job description from a real employer or job board into Job Readiness.</li><li>Run the analysis and review confirmed matches and missing skills.</li><li>Ask the AI Career Assistant for help with your next steps.</li><li>Review AI suggestions before using them in applications. Avoid entering passwords or sensitive identifiers.</li></ol>
          <div className="mt-6 border-t border-slate-700 pt-5">
            <h3 className="text-lg font-semibold">Help us improve CyberTrace AI</h3>
            <p className="mt-2 text-sm text-slate-300">
              Share your experience, report a problem or suggest a new feature.
            </p>
            <a href="/feedback" className="ct-button-primary mt-4 inline-block">
              Feedback &amp; Suggestions
            </a>
          </div>
        </section>
        </div>
      </div>
      <footer className="border-t border-slate-800"><div className="ct-container flex flex-wrap justify-between gap-4 py-6 text-sm text-slate-400"><span>© 2026 CyberTrace AI</span><a href="/help" className="hover:text-sky-400">User guide</a><span>Plans & Pricing · Coming soon</span><a href="/feedback" className="hover:text-sky-400">Feedback &amp; Suggestions</a><span>Privacy tools · Coming soon</span></div></footer>
    </main>
  );
}