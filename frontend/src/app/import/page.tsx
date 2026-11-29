"use client";
import PageHeader from "@/components/PageHeader";
import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000").replace(/\/$/, "");

type ImportSource = "Résumé" | "LinkedIn" | "Indeed";
const importFields = ["full_name", "headline", "summary", "skills", "education", "coursework", "projects", "experience", "certifications"] as const;
type ImportDraft = Record<(typeof importFields)[number], string>;
type Choice = "keep" | "use" | "merge";
const mergeable = new Set<string>(["skills", "education", "coursework", "projects", "experience", "certifications"]);
function mergeText(a: string, b: string, key: string) {
  const split = (v: string) => v.split(key === "skills" ? /[,\n]+/ : /\n+/).map(x => x.trim()).filter(Boolean);
  const seen = new Set<string>();
  return [...split(a), ...split(b)].filter(x => { const k = x.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; }).join("\n");
}
function SaveReview({draft, onWorking}: {draft: ImportDraft; onWorking: (value: boolean) => void}) {
  const [existing, setExisting] = useState<ImportDraft | null>(null);
  const [owner, setOwner] = useState("");
  const [email, setEmail] = useState("");
  const [choices, setChoices] = useState<Partial<Record<keyof ImportDraft, Choice>>>({});
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  useEffect(() => { onWorking(working); return () => onWorking(false); }, [working, onWorking]);
  const columns = importFields.join(",");
  async function load() {
    setWorking(true); setError(""); setExisting(null); setSaved(false);
    try {
      const client = createClient();
      const {data:{user},error:authError} = await client.auth.getUser();
      if(authError || !user) throw new Error("Sign in before saving your profile.");
      const {data,error} = await client.from("career_profiles").select(columns).eq("user_id",user.id).maybeSingle();
      if(error) throw new Error(error.message);
      const row = data as unknown as Partial<ImportDraft> | null;
      const current = {} as ImportDraft;
      for(const key of importFields) current[key] = row?.[key] ?? "";
      setExisting(current); setOwner(user.id); setEmail(user.email ?? ""); setChoices({});
    } catch(e) {setError(e instanceof Error ? e.message : "Unable to load profile.");}
    finally {setWorking(false);}
  }
  function choice(key: keyof ImportDraft): Choice { return choices[key] ?? (existing?.[key].trim() ? "keep" : "use"); }
  function result(key: keyof ImportDraft) {
    const old = existing?.[key] ?? ""; const incoming = draft[key].trim();
    if(!incoming || choice(key) === "keep") return old;
    return choice(key) === "merge" ? mergeText(old,incoming,key) : incoming;
  }
  async function save() {
    if(!existing || working || saved) return;
    setWorking(true); setError("");
    try {
      const client = createClient();
      const {data:{user},error:authError} = await client.auth.getUser();
      if(authError || !user || user.id !== owner) throw new Error("Session changed. Reload the comparison.");
      const {data,error} = await client.from("career_profiles").select(columns).eq("user_id",owner).maybeSingle();
      if(error) throw new Error(error.message);
      const row = data as unknown as Partial<ImportDraft> | null;
      if(importFields.some(k => (row?.[k] ?? "") !== existing[k])) throw new Error("Profile changed. Reload the comparison before saving.");
      const patch: Partial<ImportDraft> = {};
      for(const key of importFields) { const value = result(key); if(value !== existing[key]) { if(value.length > (key === "full_name" || key === "headline" ? 500 : 10000)) throw new Error(`Shorten ${key} before saving.`); patch[key] = value; } }
      if(row) {
        if(Object.keys(patch).length) {
          let query = client.from("career_profiles").update(patch).eq("user_id",owner);
          for(const key of importFields) query = query.eq(key,existing[key]);
          const {data:updated,error:saveError} = await query.select("user_id").maybeSingle();
          if(saveError) throw new Error(saveError.message);
          if(!updated) throw new Error("Profile changed. Reload the comparison.");
        }
      } else {
        const {error:saveError} = await client.from("career_profiles").insert({user_id:owner,career_goal:"",preferred_role:"",...existing,...patch});
        if(saveError) throw new Error(saveError.message);
      }
      setSaved(true);
    } catch(e) {setError(e instanceof Error ? e.message : "Unable to save profile.");}
    finally {setWorking(false);}
  }
  return <div className="space-y-4 border-t border-[#293b54] pt-5">
    <button type="button" className="ct-button-secondary" disabled={working} onClick={load}>{working ? "Working..." : existing ? "Reload comparison" : "Compare with My Profile"}</button>
    {error && <p role="alert" className="text-red-300">{error}</p>}
    {existing && !saved && <><h3 className="ct-heading text-xl">Review and merge</h3><p className="ct-muted text-sm">Saving to {email}. Existing values are kept by default. Career goals and preferred roles are not changed.</p>
      {importFields.map(key => <div key={key} className="ct-card space-y-3"><h4 className="font-semibold capitalize">{key.replace(/_/g," ")}</h4><div className="grid gap-3 md:grid-cols-2"><div><p className="ct-muted text-sm">Existing</p><p className="whitespace-pre-wrap break-words">{existing[key] || "Empty"}</p></div><div><p className="ct-muted text-sm">Imported</p><p className="whitespace-pre-wrap break-words">{draft[key] || "Empty"}</p></div></div><label className="ct-label" htmlFor={`choice-${key}`}>Save option</label><select id={`choice-${key}`} className="ct-input" disabled={working || !draft[key].trim()} value={!draft[key].trim() ? "keep" : choice(key)} onChange={e=>setChoices(c=>({...c,[key]:e.target.value as Choice}))}><option value="keep">Keep Existing</option><option value="use">Use Imported</option>{mergeable.has(key) && <option value="merge">Merge Information</option>}</select><p className="ct-muted text-sm">Result to save</p><p className="whitespace-pre-wrap break-words">{result(key) || "Empty"}</p></div>)}
      <button type="button" className="ct-button-primary" disabled={working} onClick={save}>{working ? "Saving..." : "Save Career Profile"}</button></>}
    {saved && <div role="status" className="space-y-3"><p className="text-green-300">Career profile saved successfully.</p><Link href="/profile" className="ct-button-primary">View My Profile</Link></div>}
  </div>;
}
function SmartImport({source, onClose, onDirty, onBusy, onReviewBusy}: {source: ImportSource; onClose: () => void; onDirty: (value: boolean) => void; onBusy: (value: boolean) => void; onReviewBusy: (value: boolean) => void}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [extracting, setExtracting] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [text, setText] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<ImportDraft | null>(null);
  useEffect(() => { onDirty(!!file || !!text.trim() || !!draft); }, [file, text, draft, onDirty]);
  useEffect(() => { onBusy(busy); return () => onBusy(false); }, [busy, onBusy]);
  async function readResponse(response: Response) {
    const data = await response.json();
    if (!response.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Import failed. Check the input and backend.");
    return data;
  }
  async function extract(selected: File) {
    if (busy) return;
    setFile(selected);
    setError(""); setDraft(null); setText(""); setConsent(false);
    if (!/\.(pdf|docx)$/i.test(selected.name) || selected.size === 0 || selected.size > 5 * 1024 * 1024) { setFile(null); setError("Choose a non-empty PDF or DOCX up to 5 MB."); return; }
    setBusy(true); setExtracting(true);
    try {
      const form = new FormData(); form.append("file", selected);
      const data = await readResponse(await fetch(`${API_BASE_URL}/import/extract`, {method: "POST", body: form}));
      if (typeof data.text !== "string") throw new Error("No extracted text returned.");
      setText(data.text);
    } catch (e) { setError(e instanceof Error ? e.message : "Extraction failed."); } finally { setBusy(false); setExtracting(false); }
  }
  async function generate() {
    if (busy || !consent || !text.trim()) return;
    setBusy(true); setError(""); setDraft(null);
    try {
      const data = await readResponse(await fetch(`${API_BASE_URL}/import/profile`, {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({text, consent: true})}));
      if (!data.profile) throw new Error("No profile returned.");
      const result = {} as ImportDraft;
      for (const key of importFields) { const value = data.profile[key]; result[key] = Array.isArray(value) ? value.join("\n") : typeof value === "string" ? value : ""; }
      setDraft(result);
    } catch (e) { setError(e instanceof Error ? e.message : "AI import failed."); } finally { setBusy(false); }
  }
  return <section id="smart-import" className="ct-card scroll-mt-6 space-y-4" aria-label="Smart Import">
    <div className="flex flex-wrap justify-between gap-3"><div><h2 className="ct-heading text-2xl">Smart Import — {source}</h2><p className="ct-muted text-sm">Local prototype. Upload your own exported document or paste career information. No direct account connection.</p></div><button type="button" className="ct-button-secondary" disabled={busy} onClick={onClose}>Close and discard</button></div>
    <div className="rounded-xl border border-dashed border-sky-600 p-6 text-center space-y-3">
      <p className="ct-heading text-lg">Upload your document</p>
      <p className="ct-muted text-sm">PDF or DOCX · Maximum 5 MB</p>
      <input ref={fileInput} type="file" accept=".pdf,.docx" hidden disabled={busy} onChange={e => { const selected = e.target.files?.[0]; e.target.value = ""; if (selected) void extract(selected); }}/>
      <button type="button" className="ct-button-primary" disabled={busy} onClick={() => fileInput.current?.click()}>{file ? "Change File" : "Browse Files"}</button>
      {file && <div className="flex flex-wrap items-center justify-center gap-3"><span className="break-all text-sm">{file.name} · {Math.max(1, Math.ceil(file.size / 1024))} KB</span><button type="button" className="ct-button-secondary" disabled={busy} onClick={() => {setFile(null); setText(""); setDraft(null); setConsent(false); setError("");}}>Remove File</button></div>}
      {extracting && <p role="status" className="text-sky-300">Extracting document text...</p>}
      {file && !busy && !error && text.trim() && <p className="text-green-300 text-sm">Text extracted. Review it below before AI processing.</p>}
      {file && !busy && error && !text.trim() && <button type="button" className="ct-button-secondary" onClick={() => void extract(file)}>Retry extraction</button>}
    </div>
    <label htmlFor="import-text" className="ct-label">Review extracted text or paste profile text</label><textarea id="import-text" className="ct-input min-h-40" maxLength={30000} disabled={busy} value={text} onChange={e => {setText(e.target.value); setDraft(null); setConsent(false);}}/>
    <p className="text-sm ct-muted">Remove contact details, addresses, identification numbers and other unnecessary personal information before sending text to Gemini.</p>
    <label className="flex items-start gap-3 text-sm"><input type="checkbox" checked={consent} disabled={busy} onChange={e => setConsent(e.target.checked)}/>I consent to sending the reviewed text to Google Gemini for AI processing.</label>
    <button type="button" className="ct-button-primary" disabled={busy || !consent || !text.trim()} onClick={generate}>{busy && !extracting ? "Processing with AI..." : "Import with AI"}</button>
    {busy && <p role="status">Processing your request...</p>}{error && <p role="alert" className="text-red-300">{error}</p>}
    {draft && <div className="space-y-3"><h3 className="text-xl font-semibold">Review your extracted profile</h3><p className="ct-muted text-sm">Verify every field. Nothing is saved to your account yet.</p><div className="grid gap-4 md:grid-cols-2">{importFields.map(key => <div key={key}><label htmlFor={`draft-${key}`} className="ct-label capitalize">{key.replace(/_/g," ")}</label><textarea id={`draft-${key}`} className="ct-input min-h-20" value={draft[key]} onChange={e => setDraft({...draft,[key]:e.target.value})}/></div>)}</div><SaveReview key={JSON.stringify(draft)} draft={draft} onWorking={onReviewBusy}/></div>}
  </section>;
}
export default function ImportPage() {
  const [importDirty, setImportDirty] = useState(false);
  const [importBusy, setImportBusy] = useState(false);
  const [reviewBusy, setReviewBusy] = useState(false);
  const [source, setSource] = useState<ImportSource>("Résumé");
  useEffect(() => { const value = new URLSearchParams(window.location.search).get("source"); if (value === "linkedin") setSource("LinkedIn"); if (value === "indeed") setSource("Indeed"); }, []);
  const local = /^http:\/\/(127\.0\.0\.1|localhost):8000$/.test(API_BASE_URL);
  return <main className="min-h-screen bg-background text-foreground"><PageHeader profileLink backHref="/#onboarding" unsaved={importDirty} busy={importBusy || reviewBusy} /><div className="ct-container"><div className="mx-auto max-w-4xl space-y-5 py-10"><p className="ct-muted">{source === "LinkedIn" ? "Upload your exported LinkedIn profile PDF or paste your own profile text." : source === "Indeed" ? "Upload your downloaded Indeed résumé or paste your career information." : "Upload your résumé or paste your career information."}</p>{local ? <SmartImport key={source} source={source} onDirty={setImportDirty} onBusy={setImportBusy} onReviewBusy={setReviewBusy} onClose={() => {if(window.confirm("Discard this import and return home?")) window.location.assign("/#onboarding");}}/> : <p role="status" className="ct-card">Smart Import is currently available only in local development.</p>}</div></div></main>;
}
