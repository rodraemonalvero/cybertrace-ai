"use client";
import PageHeader from "@/components/PageHeader";
import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

const fields = [["full_name","Full name"],["headline","Professional headline"],["contact","Contact information (optional)"],["summary","Professional summary"],["skills","Technical and professional skills"],["experience","Work experience"],["education","Education"],["coursework","Relevant coursework"],["projects","Projects"],["certifications","Certifications"]] as const;
type Field = typeof fields[number][0];
type Draft = Record<Field,string>;
const empty: Draft = {full_name:"",headline:"",contact:"",summary:"",skills:"",experience:"",education:"",coursework:"",projects:"",certifications:""};
const aiFields = ["headline","summary","skills","experience","projects"] as const;
type AIField = typeof aiFields[number];
type Action = AIField | "tailor";
type Suggestion = {field:AIField; original:string; replacement:string; evidence:string[]; explanation:string};
const api = (process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000").replace(/\/+$/, "");
const localAI = /^http:\/\/(127\.0\.0\.1|localhost):8000$/.test(api);
function isSuggestion(value: unknown): value is Suggestion {
  if (!value || typeof value !== "object") return false;
  const s = value as Record<string,unknown>;
  return aiFields.some(f=>f===s.field) && typeof s.original==="string" && typeof s.replacement==="string" && !!s.replacement.trim() && typeof s.explanation==="string" && Array.isArray(s.evidence) && s.evidence.every(e=>typeof e==="string");
}
const hints: Record<Field,string> = {
 full_name:"Your preferred professional name", headline:"Example: Computer Science Student | Aspiring Software Engineer", contact:"Email, phone, city or portfolio link (optional)", summary:"Describe your background, strengths and career goal in 2–3 sentences.", skills:"Example: Python, Excel, customer service, teamwork", experience:"Include jobs, internships, volunteering or military service. No experience? Leave blank.", education:"Degree, school and graduation or expected graduation date", coursework:"List courses relevant to your target role (optional)", projects:"Class projects, capstones, personal projects or labs (optional)", certifications:"List earned credentials or clearly mark those in progress."
};
function EntryGuide({kind,disabled,onAdd}:{kind:"experience"|"projects";disabled:boolean;onAdd:(text:string)=>boolean}) {
 const [title,setTitle]=useState(""); const [context,setContext]=useState(""); const [dates,setDates]=useState(""); const [work,setWork]=useState(""); const [tools,setTools]=useState(""); const [outcome,setOutcome]=useState("");
 const project=kind==="projects";
 const inputs=[{label:project?"Project name":"Role or activity",value:title,set:setTitle,placeholder:project?"Example: Network analysis lab":"Example: Volunteer tutor"},{label:project?"Project context":"Organization or context",value:context,set:setContext,placeholder:project?"Class project, personal project, capstone":"Employer, school or volunteer organization"},{label:"Dates (optional)",value:dates,set:setDates,placeholder:"Example: Fall 2026"},{label:"What did you do?",value:work,set:setWork,placeholder:"Describe your actual contribution"},{label:"Tools or skills (optional)",value:tools,set:setTools,placeholder:"Tools or skills you actually used"},{label:"Result or learning (optional)",value:outcome,set:setOutcome,placeholder:"Describe a real outcome or what you learned"}];
 return <details className="mt-3 rounded-lg border border-slate-600 p-3"><summary className="cursor-pointer font-medium text-sky-300">{project?"Help me describe a project":"Help me describe my experience"}</summary><p className="my-3 text-sm ct-muted">Fill in what you know. Only the details you enter will be added. You can skip this section.</p><div className="space-y-3">{inputs.map((item,i)=><label key={item.label} className="block text-sm">{item.label}<textarea rows={i===3?3:1} className="ct-input mt-1" disabled={disabled} value={item.value} maxLength={1500} placeholder={item.placeholder} onChange={e=>item.set(e.target.value)}/></label>)}<button type="button" className="ct-button-primary disabled:opacity-50" disabled={disabled||!title.trim()||!work.trim()} onClick={()=>{const entry=[[title,context,dates].map(v=>v.trim()).filter(Boolean).join(" | "),work.trim(),tools.trim()?`Skills/tools: ${tools.trim()}`:"",outcome.trim()?`Outcome: ${outcome.trim()}`:""].filter(Boolean).join("\n");if(onAdd(entry)){setTitle("");setContext("");setDates("");setWork("");setTools("");setOutcome("");}}}>Add to résumé</button></div></details>;
}

function resumeFilename(name: string) {
  return (name.trim().replace(/[^\p{L}\p{N}]+/gu, "_").replace(/^_+|_+$/g, "").slice(0, 80) || "My") + "_Resume";
}
function exportSections(draft: Draft) {
  return fields.slice(3).filter(([key]) => draft[key].trim()).map(([key,label]) => ({label, text:draft[key].trim()}));
}
async function exportPDF(draft: Draft) {
  // Built-in Helvetica supports Western European text, not arbitrary Unicode.
  const supported = /^[\x09\x0A\x0D\x20-\x7E\xA0-\xFF\u0152\u0153\u0160\u0161\u0178\u017D\u017E\u0192\u02C6\u02DC\u2013-\u2014\u2018-\u201A\u201C-\u201E\u2020-\u2022\u2026\u2030\u2039\u203A\u20AC\u2122]*$/;
  if (Object.values(draft).some(v=>!supported.test(v))) throw new Error("Your résumé contains characters not supported by the PDF font. Download as Word to preserve them.");
  const {jsPDF} = await import("jspdf");
  const pdf = new jsPDF({unit:"pt",format:"letter"});
  const margin=48, width=pdf.internal.pageSize.getWidth()-2*margin, bottom=pdf.internal.pageSize.getHeight()-margin;
  let y=margin;
  function ensure(height:number) { if(y+height>bottom){pdf.addPage();y=margin;} }
  function write(text:string,size:number,bold=false) {
    pdf.setFont("helvetica",bold?"bold":"normal");pdf.setFontSize(size);
    const leading=size*1.35;
    for(const paragraph of text.replace(/\r\n?/g,"\n").replace(/\t/g,"    ").split("\n")) {
      const lines:string[]=paragraph ? pdf.splitTextToSize(paragraph,width) : [""];
      for(const line of lines){ensure(leading);pdf.text(line,margin,y+size);y+=leading;}
    }
  }
  pdf.setTextColor(25,35,50);
  write(draft.full_name.trim(),20,true);
  if(draft.headline.trim())write(draft.headline.trim(),12,true);
  if(draft.contact.trim())write(draft.contact.trim(),10);
  for(const section of exportSections(draft)){
    ensure(60);y+=13;write(section.label.toUpperCase(),11,true);
    pdf.setDrawColor(185,195,208);pdf.line(margin,y+2,margin+width,y+2);y+=8;
    write(section.text,11);
  }
  pdf.save(resumeFilename(draft.full_name)+".pdf");
}
async function exportWord(draft: Draft) {
  const {Document,Packer,Paragraph,TextRun,HeadingLevel} = await import("docx");
  const children: InstanceType<typeof Paragraph>[]=[];
  function write(text:string,size:number,bold=false) {
    for(const line of text.replace(/\r\n?/g,"\n").split("\n")) children.push(new Paragraph({spacing:{after:60},children:[new TextRun({text:line,font:"Arial",size,bold,color:"192332"})]}));
  }
  write(draft.full_name.trim(),40,true);
  if(draft.headline.trim())write(draft.headline.trim(),24,true);
  if(draft.contact.trim())write(draft.contact.trim(),20);
  for(const section of exportSections(draft)){
    children.push(new Paragraph({heading:HeadingLevel.HEADING_1,keepNext:true,spacing:{before:220,after:100},children:[new TextRun({text:section.label.toUpperCase(),font:"Arial",size:22,bold:true,color:"192332"})]}));
    write(section.text,22);
  }
  const document = new Document({sections:[{properties:{page:{size:{width:12240,height:15840},margin:{top:960,bottom:960,left:960,right:960}}},children}]});
  const blob=await Packer.toBlob(document);
  const url=URL.createObjectURL(blob);
  const anchor=window.document.createElement("a");anchor.href=url;anchor.download=resumeFilename(draft.full_name)+".docx";
  window.document.body.appendChild(anchor);anchor.click();anchor.remove();window.setTimeout(()=>URL.revokeObjectURL(url),30000);
}

export default function ResumePage() {
  const [exporting,setExporting]=useState<"pdf"|"word"|null>(null);
  const [exportError,setExportError]=useState("");
  const [draft,setDraft]=useState<Draft>({...empty});
  const [started,setStarted]=useState(false);
  const [guideVersion,setGuideVersion]=useState(0);
  const [loading,setLoading]=useState(false);
  const [status,setStatus]=useState("");
  const [error,setError]=useState("");
  const [target,setTarget]=useState("");
  const [selectedJob,setSelectedJob]=useState<{title:string;employer:string}|null>(null);
  const [transferNotice,setTransferNotice]=useState("");
  useEffect(()=>{
    if(new URLSearchParams(window.location.search).get("from")!=="job")return;
    try {
      const key="cybertrace:job:/resume";
      const raw=sessionStorage.getItem(key);
      if(!raw)return;
      sessionStorage.removeItem(key);
      const job=JSON.parse(raw);
      if(typeof job.created_at!=="number" || !Number.isFinite(job.created_at) || Date.now()-job.created_at>30*60*1000 || job.created_at>Date.now()+60000 || typeof job.job_title!=="string" || !job.job_title.trim() || typeof job.job_description!=="string")throw new Error("Invalid or expired job selection.");
      setSelectedJob({title:job.job_title.slice(0,300),employer:typeof job.employer_name==="string"?job.employer_name.slice(0,300):""});
      setTarget(job.job_description.slice(0,15000));
      setTransferNotice(job.job_description.length>15000?"The job description was shortened to 15,000 characters. Review it before tailoring.":!job.job_description.trim()?"This listing has no description. Enter the job requirements manually.":"Job details loaded. Choose your résumé starting point below.");
    } catch {setTransferNotice("Unable to load the selected job. You can enter the job description manually.");}
  },[]);
  const [consent,setConsent]=useState(false);
  const [busy,setBusy]=useState<Action|null>(null);
  const [suggestions,setSuggestions]=useState<Suggestion[]>([]);
  const [notes,setNotes]=useState<string[]>([]);
  const [model,setModel]=useState("");
  const locked=loading || busy!==null;
  function clearReview(){setSuggestions([]);setNotes([]);setModel("");setConsent(false);}
  function mayReplace(){return !Object.values(draft).some(v=>v.trim()) || window.confirm("Replace your current résumé draft? Unsaved edits will be lost.");}
  function edit(key:Field,value:string){setDraft(d=>({...d,[key]:value}));clearReview();setStatus("");setError("");}
  function appendEntry(key:"experience"|"projects",entry:string){const next=[draft[key].trim(),entry].filter(Boolean).join("\n\n");if(next.length>10000){setError("This section is too long. Shorten it before adding another entry.");return false;}edit(key,next);setStatus("Entry added. Review your live résumé preview.");return true;}
  async function loadProfile(){
    if(locked || !mayReplace())return;
    setLoading(true);setError("");setStatus("");
    try{
      const supabase=createClient();
      const {data:{user},error:authError}=await supabase.auth.getUser();
      if(authError || !user)throw new Error("Sign in to use your saved career profile.");
      const {data,error:profileError}=await supabase.from("career_profiles").select("full_name,headline,summary,skills,experience,education,coursework,projects,certifications").eq("user_id",user.id).maybeSingle();
      if(profileError)throw new Error(profileError.message);
      if(!data)throw new Error("No saved career profile. Create one in My Profile first.");
      const next={...empty};
      for(const [key] of fields){if(key!=="contact")next[key]=typeof data[key]==="string"?data[key]:"";}
      setGuideVersion(v=>v+1);setDraft(next);clearReview();setStarted(true);setStatus("Saved profile loaded. Review and edit your résumé below.");
    }catch(err){setError(err instanceof Error?err.message:"Unable to load your profile.");}finally{setLoading(false);}
  }
  function startScratch(){if(locked || !mayReplace())return;setGuideVersion(v=>v+1);setDraft({...empty});clearReview();setStarted(true);setStatus("Blank résumé ready.");setError("");}
  async function enhance(action:Action){
    if(locked || !consent || !localAI)return;
    if(action==="tailor" && !target.trim()){setError("Enter a target job description first.");return;}
    if(!fields.slice(1).some(([key])=>key!=="contact" && draft[key].trim())){setError("Enter your qualifications before requesting AI suggestions.");return;}
    if(suggestions.length && !window.confirm("Discard pending suggestions and request new ones?"))return;
    setBusy(action);clearReview();setError("");setStatus("Generating AI suggestions…");
    const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),90000);
    try{
      const {headline,summary,skills,experience,education,coursework,projects,certifications}=draft;
      const response=await fetch(`${api}/resume/enhance`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,headline,summary,skills,experience,education,coursework,projects,certifications,job_description:action==="tailor"?target:"",consent:true}),signal:controller.signal});
      const result=await response.json();
      if(!response.ok)throw new Error(typeof result.detail==="string"?result.detail:`AI enhancement failed (HTTP ${response.status}). Check your inputs and retry.`);
      if(result.status!=="completed" || result.requires_review!==true || !Array.isArray(result.suggestions) || !result.suggestions.every(isSuggestion))throw new Error("AI returned invalid suggestions. Please retry.");
      const seen=new Set<string>();
      const valid=(result.suggestions as Suggestion[]).filter(s=>{
        if((action!=="tailor" && s.field!==action) || s.original!==draft[s.field] || s.replacement.length>(s.field==="headline"?500:10000) || seen.has(s.field) || s.replacement===s.original)return false;
        seen.add(s.field);return true;
      });
      setSuggestions(valid);setNotes(Array.isArray(result.notes)?result.notes.filter((n:unknown)=>typeof n==="string"):[]);setModel(typeof result.model==="string"?result.model:"");
      setStatus(valid.length?"AI suggestions ready. Review each suggestion before accepting.":"No changes suggested. Your draft is unchanged. See the AI notes for next steps.");
    }catch(err){setStatus("");setError(err instanceof Error?err.message:"Unable to generate suggestions.");}finally{clearTimeout(timer);setBusy(null);}
  }
  function decide(s:Suggestion,accept:boolean){if(locked)return;if(accept){if(draft[s.field]!==s.original){setError("This field changed. Request a fresh suggestion.");return;}setDraft(d=>({...d,[s.field]:s.replacement}));}setSuggestions(prev=>prev.filter(x=>x.field!==s.field));setStatus(accept?"Suggestion accepted. Live preview updated.":"Suggestion rejected. Draft unchanged.");}
  async function downloadResume(format:"pdf"|"word") {
    if(exporting || locked || !draft.full_name.trim())return;
    setExporting(format);setExportError("");
    try {if(format==="pdf")await exportPDF({...draft});else await exportWord({...draft});}
    catch(err){setExportError(err instanceof Error?err.message:"Unable to create the résumé. Please try again.");}
    finally{setExporting(null);}
  }
  const sections=fields.slice(3);
  return <main className="min-h-screen bg-background text-foreground">
    <PageHeader profileLink unsaved={Object.values(draft).some(v => v.trim()) || !!target.trim()} busy={locked || exporting !== null} />
    <div className="ct-container space-y-8 py-10">
      <div><p className="text-xs font-semibold uppercase tracking-widest text-sky-400">Career toolkit</p><h1 className="ct-heading mt-3 text-4xl">AI Résumé Builder</h1><p className="mt-3 ct-muted">Create a professional résumé from your own qualifications. Review every detail before applying.</p></div>
      {selectedJob && <section className="ct-card space-y-3 border-sky-800"><p className="text-xs font-semibold uppercase tracking-widest text-sky-400">Selected job</p><h2 className="text-xl font-semibold break-words">{selectedJob.title}</h2>{selectedJob.employer && <p className="ct-muted break-words">{selectedJob.employer}</p>}<p className="text-sm ct-muted">Your target job description will stay loaded when you choose a saved profile or blank résumé. No AI request has been made.</p>{target && <details><summary className="cursor-pointer text-sm text-sky-300">Review target job description</summary><p className="mt-3 whitespace-pre-wrap break-words text-sm">{target}</p></details>}<button type="button" disabled={locked} className="ct-button-secondary" onClick={()=>{setSelectedJob(null);setTarget("");setTransferNotice("");clearReview();}}>Clear selected job</button></section>}
      {transferNotice && <p role="status" className="text-sm text-sky-300">{transferNotice}</p>}
      <div className="grid gap-4 md:grid-cols-3">
        <article className="ct-card flex flex-col gap-3"><h2 className="text-xl font-semibold">Use My Saved Career Profile</h2><p className="flex-1 text-sm ct-muted">Reuse your saved skills, education, projects and experience.</p><button disabled={locked} onClick={()=>void loadProfile()} className="ct-button-primary">{loading?"Loading…":"Use saved profile"}</button></article>
        <article className="ct-card flex flex-col gap-3"><h2 className="text-xl font-semibold">Import Existing Résumé</h2><p className="flex-1 text-sm ct-muted">Import a PDF or DOCX, review and save it to your profile, then return here. Unsaved drafts are not retained.</p><Link href="/import?source=resume" className="ct-button-secondary" onClick={e=>{if(locked || !mayReplace())e.preventDefault();}}>Import résumé</Link></article>
        <article className="ct-card flex flex-col gap-3"><h2 className="text-xl font-semibold">Start from Scratch</h2><p className="flex-1 text-sm ct-muted">Enter your own information without importing a document.</p><button disabled={locked} onClick={startScratch} className="ct-button-secondary">Create blank résumé</button></article>
      </div>
      {status && <p role="status" className="text-sky-300">{status}</p>}{error && <p role="alert" className="text-red-300">{error} {error.startsWith("Sign in") && <Link href="/login" className="underline">Sign in</Link>}</p>}
      {started && <><section className="ct-card space-y-3"><h2 className="text-xl font-semibold">Optional AI writing help</h2><p className="text-sm ct-muted">Your résumé qualifications are sent to the configured AI provider. Name and contact fields are excluded. Remove personal or sensitive details from all other fields before consenting. Check the box before each AI request. You can build your résumé without AI.</p>{!localAI && <p className="text-amber-300 text-sm">AI enhancement is available only in the local prototype until secure cloud integration is ready.</p>}<label className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-1" checked={consent} disabled={locked || !localAI} onChange={e=>setConsent(e.target.checked)}/>I agree to send my reviewed qualifications (and the target job description when tailoring) to Google Gemini for this request.</label></section>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <section className="ct-card space-y-4"><h2 className="text-xl font-semibold">Edit your résumé</h2><p className="text-sm ct-muted">Start with what you know. Leave sections that do not apply blank. Your preview updates as you type. Drafts are lost on refresh; editing clears pending AI suggestions.</p>
          {fields.map(([key,label],i)=><div key={key}><label htmlFor={key} className="ct-label">{label}</label><p className="mb-2 text-xs ct-muted">{hints[key]}</p>{i<3?<input id={key} disabled={locked} className="ct-input" placeholder={hints[key]} value={draft[key]} onChange={e=>edit(key,e.target.value)} maxLength={500}/>:<textarea id={key} disabled={locked} className="ct-input min-h-24" placeholder={hints[key]} value={draft[key]} onChange={e=>edit(key,e.target.value)} maxLength={10000}/>} {(key==="experience"||key==="projects") && <EntryGuide key={`${key}-${guideVersion}`} kind={key} disabled={locked} onAdd={entry=>appendEntry(key,entry)}/>} {aiFields.some(f=>f===key) && <button type="button" disabled={locked || !consent || !localAI} onClick={()=>void enhance(key as AIField)} className="ct-button-secondary mt-2 disabled:opacity-50">{busy===key?"Generating…":`Improve ${key} with AI`}</button>}</div>)}
          <div className="border-t border-slate-700 pt-4"><h3 className="font-semibold">Optional: tailor to a job</h3><label htmlFor="target" className="ct-label mt-3">Target job description</label><textarea id="target" disabled={locked} className="ct-input min-h-32" value={target} onChange={e=>{setTarget(e.target.value);clearReview();setStatus("");setError("");}} maxLength={15000}/><button disabled={locked || !consent || !localAI || !target.trim()} onClick={()=>void enhance("tailor")} className="ct-button-primary mt-3 disabled:opacity-50">{busy==="tailor"?"Tailoring…":"Tailor résumé with AI"}</button><p className="mt-2 text-xs ct-muted">Paste a real job description to highlight relevant qualifications. AI cannot add experience you do not have. Verify every suggestion.</p></div>
        </section>
        <section className="ct-card space-y-4"><h2 className="text-xl font-semibold">Live résumé preview</h2><p className="text-xs ct-muted">Only filled sections appear here. AI suggestions appear in your résumé only after you accept them.</p><div className="min-h-96 break-words rounded-lg bg-white p-6 text-sm leading-6 text-slate-900 sm:p-8"><h3 className="text-2xl font-bold">{draft.full_name || "Your Name"}</h3>{draft.headline && <p className="font-medium">{draft.headline}</p>}{draft.contact && <p className="whitespace-pre-wrap text-xs">{draft.contact}</p>}{sections.map(([key,label])=>draft[key].trim() && <div key={key} className="mt-5"><h4 className="border-b border-slate-300 pb-1 font-bold uppercase">{label}</h4><p className="mt-2 whitespace-pre-wrap">{draft[key]}</p></div>)}</div><div className="flex flex-wrap gap-3"><button type="button" disabled={locked||!!exporting||!draft.full_name.trim()} onClick={()=>void downloadResume("pdf")} className="ct-button-primary disabled:opacity-50">{exporting==="pdf"?"Creating PDF…":"Download as PDF"}</button><button type="button" disabled={locked||!!exporting||!draft.full_name.trim()} onClick={()=>void downloadResume("word")} className="ct-button-secondary disabled:opacity-50">{exporting==="word"?"Creating Word…":"Download as Word"}</button></div><p className="text-xs ct-muted">Free downloads. Review your résumé first. Only current résumé content is included; pending AI suggestions are excluded. Enter your name to enable downloads.</p>{exportError&&<p role="alert" className="text-sm text-red-300">{exportError}</p>}
        {(busy || suggestions.length>0 || notes.length>0) && <div className="space-y-4 border-t border-slate-700 pt-4" aria-live="polite"><h2 className="text-xl font-semibold">Review AI suggestions</h2>{busy && <p className="text-sky-300">Generating suggestions… Your draft is unchanged.</p>}{model && <p className="text-xs ct-muted">AI model: {model}</p>}{suggestions.map(s=><article key={s.field} className="space-y-3 rounded-lg border border-slate-600 p-4"><h3 className="font-semibold capitalize text-sky-300">{s.field}</h3><div className="grid gap-3 sm:grid-cols-2"><div className="rounded bg-slate-900 p-3"><h4 className="text-xs font-bold">Original</h4><p className="mt-2 whitespace-pre-wrap break-words text-sm">{s.original || "(Empty)"}</p></div><div className="rounded border border-sky-700 p-3"><h4 className="text-xs font-bold text-sky-300">Suggested</h4><p className="mt-2 whitespace-pre-wrap break-words text-sm">{s.replacement}</p></div></div><p className="text-sm ct-muted">{s.explanation}</p><details><summary className="cursor-pointer text-sm text-sky-300">Supporting evidence</summary>{s.evidence.map((e,i)=><p key={i} className="mt-2 break-words text-sm">{e}</p>)}</details><div className="flex flex-wrap gap-2"><button disabled={locked} className="ct-button-primary" onClick={()=>decide(s,true)}>Accept suggestion</button><button disabled={locked} className="ct-button-secondary" onClick={()=>decide(s,false)}>Reject</button></div></article>)}{notes.length>0 && <div className="space-y-2"><h3 className="font-semibold">AI feedback — what to do next</h3><p className="text-sm ct-muted">If more detail is needed, use the experience or project guide, or edit the relevant field and try again. Never add qualifications you do not have.</p>{notes.map((n,i)=><p key={i} className="break-words text-sm ct-muted">{n}</p>)}</div>}</div>}
        </section>
      </div></>}
    </div>
  </main>;
}
