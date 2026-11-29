import Link from "next/link";

const steps = [
  { title: "Create your career profile", description: "Tell us about your education, skills and experience. You do not need a résumé or previous employment to get started.", links: [["Set up my profile", "/profile"], ["Upload my résumé", "/import?source=resume"], ["Build a résumé", "/resume"]] },
  { title: "Find your next opportunity", description: "Go to the homepage, enter a job title and location, and search for jobs or internships. Review the listings and choose an opportunity that interests you.", links: [["Find jobs", "/"]] },
  { title: "Discover your qualifications", description: "Choose Analyze My Qualifications on a job listing. Review the skills you already have, the requirements you have not yet demonstrated, and suggestions for improvement.", links: [["Explore job listings", "/"]] },
  { title: "Prepare your application", description: "Use your real experience to build a résumé, draft a cover letter and practice interview questions. Review and edit AI suggestions before using them.", links: [["Résumé builder", "/resume"], ["Cover letter", "/cover-letter"], ["Practice interviews", "/interview"]] },
  { title: "Stay organized", description: "Save jobs you like and track your applications, interviews and follow-ups. Use the employer's application link when you are ready to apply.", links: [["Saved jobs", "/saved-jobs"], ["Application tracker", "/applications"]] },
];
const faqs = [
  { question: "Can I use this without work experience?", answer: "Yes. Include your education, coursework, projects, volunteer work, military experience or transferable skills. Only include qualifications you actually have." },
  { question: "Do I need an account or résumé?", answer: "You can browse the guide without an account. Create an account to save your career profile and use account-based tools. If you do not have a résumé, build one or enter your background manually." },
  { question: "How do I import LinkedIn or Indeed information?", answer: "For LinkedIn, open your profile and look for the option to save your profile as a PDF. For Indeed, download your résumé if that option is available. Upload the PDF or Word document using the appropriate import page, or paste your profile text. Review the extracted information before saving. Direct account synchronization is not available.", links: [["LinkedIn import", "/import?source=linkedin"], ["Indeed import", "/import?source=indeed"]] },
  { question: "Will CyberTrace AI apply for jobs for me?", answer: "No. Review your materials and apply directly through the employer or job board. Check eligibility, deadlines and listing availability before applying." },
  { question: "Are AI recommendations always accurate?", answer: "No. AI can make mistakes. Verify job requirements and review every suggestion. Qualification analysis is guidance, not a hiring prediction. Never enter passwords, API keys or sensitive identifiers." },
];

export default function HelpPage() {
  return (
    <main className="min-h-screen bg-[#080F1E] text-slate-100">
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-8 sm:py-12">
        <Link href="/" className="ct-button-secondary inline-block">Back to Homepage</Link>
        <header className="mb-8 mt-8">
          <p className="text-sm font-semibold tracking-wide text-sky-400">CYBERTRACE AI · USER GUIDE</p>
          <h1 className="mt-3 text-3xl font-bold sm:text-4xl">Your career journey starts here.</h1>
          <p className="mt-3 leading-relaxed text-slate-300">Find opportunities and prepare for your next job in five easy steps. Start anywhere you like.</p>
        </header>
        <section aria-label="Five easy steps" className="space-y-4">
          {steps.map((step, index) => (
            <article key={step.title} className="ct-card rounded-xl border border-slate-700 bg-[#111C2D] p-5 sm:p-6">
              <div className="flex items-start gap-4">
                <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#18283F] text-xl font-bold text-sky-400">{index + 1}</span>
                <div className="min-w-0 flex-1">
                  <h2 className="text-xl font-semibold">{step.title}</h2>
                  <p className="mt-2 text-sm leading-6 text-slate-300">{step.description}</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {step.links.map(([label, href]) => <Link key={href} href={href} className="ct-button-secondary inline-block text-sm">{label}</Link>)}
                  </div>
                </div>
              </div>
            </article>
          ))}
        </section>
        <section className="mt-6 rounded-xl border border-slate-700 bg-[#18283F] p-5 sm:p-6">
          <h2 className="text-xl font-semibold">Need help along the way?</h2>
          <p className="mt-2 text-sm leading-6 text-slate-300">Ask the AI Career Assistant for guidance on your next steps.</p>
          <Link href="/#assistant" className="ct-button-primary mt-4 inline-block">Ask the AI Career Assistant</Link>
        </section>
        <section className="mt-10" aria-labelledby="faq-heading">
          <h2 id="faq-heading" className="mb-4 text-2xl font-semibold">Frequently asked questions</h2>
          <div className="space-y-3">
            {faqs.map(faq => <details key={faq.question} className="rounded-lg border border-slate-700 bg-[#111C2D] p-4">
              <summary className="cursor-pointer font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400">{faq.question}</summary>
              <p className="mt-3 text-sm leading-6 text-slate-300">{faq.answer}</p>
              {faq.links && <div className="mt-3 flex flex-wrap gap-2">{faq.links.map(([label, href]) => <Link key={href} href={href} className="ct-button-secondary inline-block text-sm">{label}</Link>)}</div>}
            </details>)}
          </div>
        </section>
        <section className="mt-8 border-t border-slate-700 pt-6">
          <h2 className="text-xl font-semibold">Help us improve CyberTrace AI</h2>
          <p className="mt-2 text-sm text-slate-300">Have a suggestion or experiencing a problem? Share your feedback with us.</p>
          <Link href="/feedback" className="ct-button-primary mt-4 inline-block">Feedback &amp; Suggestions</Link>
        </section>
      </div>
    </main>
  );
}
