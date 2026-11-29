"use client";
import PageHeader from "@/components/PageHeader";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type SavedJob = { id:string; job_id:string; job_title:string; employer_name:string; job_location:string; job_apply_link:string|null; saved_at:string };
function safeLink(value:string|null){try{const u=new URL(value||"");return u.protocol==="https:"&&!u.username&&!u.password?u.href:null;}catch{return null;}}
function dateLabel(value:string){return new Date(value).toLocaleDateString(undefined,{year:"numeric",month:"short",day:"numeric"});}
export default function SavedJobsPage(){
 const router=useRouter();
 const api=(process.env.NEXT_PUBLIC_API_URL||"http://127.0.0.1:8000").replace(/\/$/,"");
 const local=/^http:\/\/(localhost|127\.0\.0\.1):8000$/.test(api);
 const [drafts,setDrafts]=useState<Record<string,string>>({});
 const [reports,setReports]=useState<Record<string,string>>({});
 const [jobs,setJobs]=useState<SavedJob[]>([]);
 const [owner,setOwner]=useState("");
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState("");
 const [message,setMessage]=useState("");
 const [search,setSearch]=useState("");
 const [sort,setSort]=useState("newest");
 const [busy,setBusy]=useState("");
 const [revision,setRevision]=useState(0);
 useEffect(()=>{
  let active=true; const s=createClient();
  const {data:{subscription}}=s.auth.onAuthStateChange((event)=>{if(event==="SIGNED_OUT"||event==="SIGNED_IN"||event==="USER_UPDATED"){setJobs([]);setDrafts({});setReports({});setOwner("");setLoading(true);setRevision(v=>v+1);}});
  async function load(){
   setLoading(true);setError("");setJobs([]);setOwner("");
   try{const {data:{user},error:a}=await s.auth.getUser();if(!active)return;if(a||!user)return;
    const {data,error:e}=await s.from("saved_jobs").select("id,job_id,job_title,employer_name,job_location,job_apply_link,saved_at").eq("user_id",user.id).order("saved_at",{ascending:false});
    if(!active)return; if(e)throw e;setOwner(user.id);setJobs(data||[]);
   }catch{if(active)setError("Unable to load saved jobs. Please try again.");}finally{if(active)setLoading(false);}
  }
  void load();return()=>{active=false;subscription.unsubscribe();};
 },[revision]);
 async function remove(job:SavedJob){
  if(busy||!owner||!window.confirm(`Remove ${job.job_title} from your saved jobs?`))return;
  setBusy(job.id);setError("");setMessage("");
  try{const s=createClient();const {data:{user},error:a}=await s.auth.getUser();if(a||!user||user.id!==owner)throw new Error("Sign in again to manage saved jobs.");
   const {data,error:e}=await s.from("saved_jobs").delete().eq("id",job.id).eq("user_id",user.id).select("id");if(e||data?.length!==1)throw new Error("Unable to remove this bookmark. Refresh and try again.");
   setJobs(old=>old.filter(j=>j.id!==job.id));setMessage("Job removed from your saved jobs.");
  }catch(e){setError(e instanceof Error?e.message:"Unable to remove saved job.");}finally{setBusy("");}
 }
 async function trackApplication(job:SavedJob){
  if(!owner||busy||!job.job_id?.trim())return;
  setBusy(job.id);setError("");setMessage("");
  try{
   const {data:{user},error:a}=await createClient().auth.getUser();
   if(a||!user||user.id!==owner)throw new Error("Sign in again to track this application.");
   sessionStorage.setItem("cybertrace:job:/applications",JSON.stringify({user_id:user.id,job_id:job.job_id,job_title:job.job_title.slice(0,300),employer_name:job.employer_name.slice(0,300),job_location:job.job_location.slice(0,300),job_apply_link:safeLink(job.job_apply_link),created_at:Date.now()}));
   router.push("/applications?from=job");
  }catch(e){setError(e instanceof Error?e.message:"Unable to transfer job information.");}finally{setBusy("");}
 }
 function openTool(job:SavedJob,path:"/resume"|"/cover-letter"|"/interview"){
  if(!owner||busy||!local)return;
  const description=(drafts[job.id]||"").trim();
  if(!description)return;
  setError("");
  try{sessionStorage.setItem("cybertrace:job:"+path,JSON.stringify({job_title:job.job_title,employer_name:job.employer_name,job_description:description,created_at:Date.now()}));router.push(path+"?from=job");}catch{setError("Unable to transfer job information. Please try again.");}
 }
 async function analyze(job:SavedJob){
  const description=(drafts[job.id]||"").trim();
  if(!owner||busy||!local||!description)return;
  if(!window.confirm("Send your saved career qualifications and the current job description to the configured AI provider for analysis? Your name is not included as a separate field."))return;
  setBusy(job.id);setError("");setMessage("");
  try{
   const s=createClient();const {data:{user},error:a}=await s.auth.getUser();if(a||!user||user.id!==owner)throw new Error("Sign in again to analyze qualifications.");
   const {data:p,error:e}=await s.from("career_profiles").select("skills,coursework,projects,experience,education,certifications").eq("user_id",user.id).maybeSingle();
   if(e||!p||!p.skills?.trim())throw new Error("Save your skills in My Profile before analyzing a job.");
   const skills=[p.skills,p.coursework?"Coursework: "+p.coursework:""].filter(Boolean).join("\n\n");
   const experience=[["Projects",p.projects],["Experience",p.experience],["Education",p.education],["Certifications",p.certifications]].filter(([,v])=>v?.trim()).map(([k,v])=>k+": "+v).join("\n\n");
   if(skills.length>5000||experience.length>10000)throw new Error("Your profile exceeds the analysis limit. Shorten it in My Profile first.");
   const r=await fetch(api+"/analyze",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({skills,experience,job_description:description,job_title:job.job_title.slice(0,300),employer_name:job.employer_name.slice(0,300)})});
   const d=await r.json();if(!r.ok)throw new Error(typeof d.detail==="string"?d.detail:"Analysis failed. Please retry.");
   if(!d.analysis)throw new Error("No structured analysis returned.");
   const sections=[["Matching qualifications",d.analysis.matching_qualifications],["Related experience — verify",d.analysis.related_experience],["Missing or unverified qualifications",d.analysis.unverified_requirements],["Recommended improvements",d.analysis.recommendations]];
   const result=sections.map(([label,items])=>label+"\n"+(Array.isArray(items)&&items.length?items.filter(x=>typeof x==="string").map(x=>"• "+x).join("\n"):"None reported.")).join("\n\n");
   const {data:{user:current}}=await s.auth.getUser();if(current?.id===user.id)setReports(old=>({...old,[job.id]:result}));
  }catch(e){setError(e instanceof Error?e.message:"Unable to analyze qualifications.");}finally{setBusy("");}
 }
 const term=search.trim().toLowerCase();
 const visible=jobs.filter(j=>[j.job_title,j.employer_name,j.job_location].some(v=>v.toLowerCase().includes(term))).sort((a,b)=>sort==="title"?a.job_title.localeCompare(b.job_title):sort==="oldest"?Date.parse(a.saved_at)-Date.parse(b.saved_at):Date.parse(b.saved_at)-Date.parse(a.saved_at));
 const recent=jobs.filter(j=>Date.parse(j.saved_at)>=Date.now()-7*86400000).length;
 return <main className="min-h-screen bg-[#080F1E] text-slate-100"><PageHeader backLabel="Back to Find Jobs" busy={!!busy} unsaved={Object.values(drafts).some(v => v.trim())} /><div className="mx-auto max-w-6xl px-5 py-10">
 
 <h1 className="text-3xl font-bold">My Saved Jobs</h1><p className="mt-2 text-slate-400">Keep your career opportunities organized in one place.</p>
 {error&&<p role="alert" className="mt-5 rounded-lg border border-red-800 p-3 text-red-300">{error} <button className="underline" disabled={!!busy} onClick={()=>setRevision(v=>v+1)}>Reload</button></p>}
 {message&&<p role="status" className="mt-5 text-emerald-300">{message}</p>}
 {loading?<p role="status" className="mt-8">Loading saved jobs...</p>:!owner?<div className="ct-card mt-8 p-6"><p>{error?"Saved jobs are currently unavailable.":"Sign in to access your saved jobs."}</p><Link href="/login" className="mt-4 inline-block ct-button-primary">Sign in</Link></div>:<>
 <div className="mt-8 grid gap-4 sm:grid-cols-2">{[[jobs.length,"Total saved jobs"],[recent,"Saved in the last 7 days"]].map(([n,label])=><div key={label} className="ct-card p-5"><p className="text-3xl font-bold text-sky-400">{n}</p><p className="mt-1 text-slate-400">{label}</p></div>)}</div>
 <div className="my-6 grid gap-4 sm:grid-cols-[1fr_220px]"><label className="text-sm">Search saved jobs<input className="ct-input mt-2 w-full" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Job title, company or location"/></label><label className="text-sm">Sort by<select className="ct-input mt-2 w-full" value={sort} onChange={e=>setSort(e.target.value)}><option value="newest">Newest saved</option><option value="oldest">Oldest saved</option><option value="title">Job title A–Z</option></select></label></div>
 {!visible.length?<div className="ct-card p-8 text-center"><p>{jobs.length?"No saved jobs match your search.":"You have no saved jobs yet."}</p><Link href="/" className="mt-4 inline-block ct-button-primary">Find Jobs</Link></div>:<div className="grid gap-5 md:grid-cols-2">{visible.map(job=>{const link=safeLink(job.job_apply_link);return <article key={job.id} className="ct-card flex flex-col gap-3 p-6"><h2 className="break-words text-xl font-semibold text-sky-400">{job.job_title}</h2><p className="font-semibold">{job.employer_name||"Employer not listed"}</p><p className="text-sm text-slate-400">{job.job_location||"Location not listed"}</p><p className="text-xs text-slate-400">Saved {dateLabel(job.saved_at)}</p><p className="mt-2 text-sm text-slate-400">Verify availability and current requirements with the employer. Job descriptions are not stored in bookmarks.</p><div className="rounded-xl border border-slate-700 p-3 space-y-3"><label className="block text-sm font-semibold text-sky-300">Current job description<textarea className="ct-input mt-2 w-full min-h-32" maxLength={10000} disabled={!!busy} value={drafts[job.id]||""} onChange={e=>{setDrafts(old=>({...old,[job.id]:e.target.value}));setReports(old=>({...old,[job.id]:""}));}} placeholder="Paste the current job requirements from the employer's listing here..."/></label><p className="text-xs text-slate-400">{(drafts[job.id]||"").length}/10,000 characters. Not saved in Supabase. Remove sensitive information before using AI. Refresh clears this draft.</p><h3 className="font-semibold text-sky-300">AI Career Toolkit</h3>{!local&&<p className="text-xs text-slate-400">AI tools from saved jobs are currently local-only.</p>}<button disabled={!local||!!busy||!drafts[job.id]?.trim()} onClick={()=>void analyze(job)} className="ct-button-secondary w-full disabled:opacity-50">{busy===job.id?"Working...":"Analyze My Qualifications"}</button>{([["/resume","Tailor My Résumé"],["/cover-letter","Generate Cover Letter"],["/interview","Practice Interview"]] as const).map(([path,label])=><button key={path} disabled={!local||!!busy||!drafts[job.id]?.trim()} onClick={()=>openTool(job,path)} className="ct-button-secondary w-full disabled:opacity-50">{label}</button>)}{reports[job.id]&&<div className="rounded-lg border border-slate-700 p-3"><h3 className="font-semibold text-sky-300">Qualification analysis</h3><p className="mt-2 whitespace-pre-wrap break-words text-sm">{reports[job.id]}</p><p className="mt-2 text-xs text-slate-400">Based on self-reported information, not a hiring prediction.</p></div>}</div><button type="button" disabled={!!busy||!job.job_id?.trim()} onClick={()=>void trackApplication(job)} className="ct-button-secondary w-full text-sky-300 disabled:opacity-50">Track Application</button>{link?<a href={link} target="_blank" rel="noopener noreferrer" className="ct-button-primary mt-auto text-center">Apply Now ↗</a>:<p className="text-sm text-slate-400">Application link unavailable.</p>}<button disabled={!!busy} onClick={()=>void remove(job)} className="ct-button-secondary text-red-300 disabled:opacity-50">{"Remove saved job"}</button></article>;})}</div>}
 </>}
 </div></main>;
}
