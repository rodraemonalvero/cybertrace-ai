
"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import PageHeader from "@/components/PageHeader";

type CareerProfile = {
  full_name: string;
  career_goal: string;
  skills: string;
  coursework: string;
  projects: string;
  experience: string;
  preferred_role: string;
  headline: string;
  summary: string;
  education: string;
  certifications: string;
};

const emptyProfile: CareerProfile = {
  full_name: "",
  career_goal: "",
  skills: "",
  coursework: "",
  projects: "",
  experience: "",
  preferred_role: "",
  headline: "",
  summary: "",
  education: "",
  certifications: "",
};

type Field = {
  name: keyof CareerProfile;
  label: string;
  placeholder: string;
  multiline?: boolean;
};

const sections: {
  title: string;
  description: string;
  fields: Field[];
}[] = [
  {
    title: "Personal Information",
    description: "Your professional identity.",
    fields: [
      {
        name: "full_name",
        label: "Full Name",
        placeholder: "Enter your full name",
      },
      {
        name: "headline",
        label: "Professional Headline",
        placeholder: "Your professional headline",
      },
      {
        name: "summary",
        label: "Professional Summary",
        placeholder: "Describe your background",
        multiline: true,
      },
    ],
  },
  {
    title: "Career Preferences",
    description:
      "Tell us what opportunities you are looking for.",
    fields: [
      {
        name: "preferred_role",
        label: "Preferred Job or Internship Role",
        placeholder: "Example: SOC Analyst Intern",
      },
      {
        name: "career_goal",
        label: "Career Goal",
        placeholder: "Describe your career goals",
        multiline: true,
      },
    ],
  },
  {
    title: "Education & Qualifications",
    description:
      "Highlight your technical knowledge and relevant learning.",
    fields: [
      {
        name: "skills",
        label: "Skills",
        placeholder: "Python, Linux, SQL, networking...",
        multiline: true,
      },
      {
        name: "coursework",
        label: "Coursework",
        placeholder: "List relevant courses",
        multiline: true,
      },
      {
        name: "education",
        label: "Education",
        placeholder: "Degrees and schools",
        multiline: true,
      },
      {
        name: "certifications",
        label: "Certifications",
        placeholder: "Certifications and status",
        multiline: true,
      },
    ],
  },
  {
    title: "Professional Experience",
    description:
      "Showcase your practical experience and accomplishments.",
    fields: [
      {
        name: "experience",
        label: "Experience",
        placeholder:
          "Describe employment, internships or labs",
        multiline: true,
      },
      {
        name: "projects",
        label: "Projects",
        placeholder:
          "Describe academic or personal projects",
        multiline: true,
      },
    ],
  },
];

export default function ProfilePage() {
  const [profile, setProfile] =
    useState<CareerProfile>(emptyProfile);

  const [savedProfile, setSavedProfile] =
    useState<CareerProfile>(emptyProfile);

  const [userId, setUserId] =
    useState<string | null>(null);

  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const unsaved =
    ready &&
    (Object.keys(emptyProfile) as (keyof CareerProfile)[])
      .some(
        (key) => profile[key] !== savedProfile[key]
      );

  useEffect(() => {
    let active = true;

    async function loadProfile() {
      try {
        const supabase = createClient();

        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError) throw authError;
        if (!active) return;

        if (!user) {
          setError(
            "Please sign in to access your profile."
          );
          return;
        }

        setUserId(user.id);
        setEmail(user.email ?? "");

        const {
          data,
          error: profileError,
        } = await supabase
          .from("career_profiles")
          .select(
            "full_name, career_goal, skills, coursework, projects, experience, preferred_role, headline, summary, education, certifications"
          )
          .eq("user_id", user.id)
          .maybeSingle();

        if (profileError) throw profileError;

        if (active) {
          const loadedProfile: CareerProfile = {
            full_name: data?.full_name ?? "",
            career_goal: data?.career_goal ?? "",
            skills: data?.skills ?? "",
            coursework: data?.coursework ?? "",
            projects: data?.projects ?? "",
            experience: data?.experience ?? "",
            preferred_role: data?.preferred_role ?? "",
            headline: data?.headline ?? "",
            summary: data?.summary ?? "",
            education: data?.education ?? "",
            certifications: data?.certifications ?? "",
          };

          setProfile(loadedProfile);
          setSavedProfile({ ...loadedProfile });
          setReady(true);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load your profile."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadProfile();

    return () => {
      active = false;
    };
  }, []);

  function updateField(
    name: keyof CareerProfile,
    value: string
  ) {
    setProfile((current) => ({
      ...current,
      [name]: value,
    }));

    setMessage("");
  }

  function canLeaveProfile() {
    if (saving) {
      window.alert(
        "Please wait until your profile has finished saving."
      );

      return false;
    }

    if (unsaved) {
      return window.confirm(
        "You have unsaved profile changes. Leave this page without saving?"
      );
    }

    return true;
  }

  async function handleSave(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!userId || saving || !ready) return;

    setSaving(true);
    setError("");
    setMessage("");

    const profileToSave = { ...profile };

    try {
      const supabase = createClient();

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;

      if (!user || user.id !== userId) {
        throw new Error(
          "Your session has expired. Please sign in again."
        );
      }

      const { error: saveError } = await supabase
        .from("career_profiles")
        .upsert(
          {
            user_id: user.id,
            ...profileToSave,
          },
          {
            onConflict: "user_id",
          }
        );

      if (saveError) throw saveError;

      setSavedProfile(profileToSave);

      setMessage(
        "Your career profile was saved successfully!"
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save your profile."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="ct-hero min-h-screen text-foreground">
      <PageHeader
        backHref="/"
        backLabel="Back to Home"
        unsaved={unsaved}
        busy={saving}
      />

      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-8">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-5">
          <div>
            <p className="mb-2 text-sm font-semibold text-accent">
              CAREER CENTER
            </p>

            <h1 className="ct-heading text-3xl sm:text-4xl">
              My Career Profile
            </h1>

            <p className="ct-muted mt-2">
              Manage your professional information and
              career preferences.
            </p>

            {email && (
              <p className="ct-muted mt-3 text-sm">
                Signed in as {email}
              </p>
            )}
          </div>

          {ready && (
            <Link
              href="/import?source=resume"
              className="ct-button-primary"
              onClick={(event) => {
                if (!canLeaveProfile()) {
                  event.preventDefault();
                }
              }}
            >
              Import Résumé
            </Link>
          )}
        </div>

        {loading && (
          <p
            role="status"
            className="ct-card ct-muted"
          >
            Loading your CyberTrace AI profile...
          </p>
        )}

        {error && (
          <p
            role="alert"
            className="mb-6 rounded-xl border border-red-500/40 bg-red-950/30 p-4 text-red-200"
          >
            {error}
          </p>
        )}

        {!loading && !userId && (
          <Link
            href="/login"
            className="ct-button-primary"
          >
            Sign in to continue
          </Link>
        )}

        {!loading && userId && !ready && (
          <button
            type="button"
            className="ct-button-secondary"
            onClick={() => window.location.reload()}
          >
            Retry loading profile
          </button>
        )}

        {ready && (
          <form
            onSubmit={handleSave}
            className="space-y-6"
          >
            {unsaved && (
              <div
                role="status"
                className="rounded-xl border border-sky-500/30 bg-sky-950/20 p-4"
              >
                <p className="text-sm font-medium text-sky-300">
                  You have unsaved changes.
                </p>

                <p className="ct-muted mt-1 text-sm">
                  Select Save Career Profile to keep
                  your updates.
                </p>
              </div>
            )}

            {sections.map((section, index) => (
              <section
                key={section.title}
                className="ct-card"
              >
                <div className="mb-6 flex items-start gap-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#18283f] font-bold text-accent">
                    0{index + 1}
                  </span>

                  <div>
                    <h2 className="ct-heading text-xl">
                      {section.title}
                    </h2>

                    <p className="ct-muted mt-1 text-sm">
                      {section.description}
                    </p>
                  </div>
                </div>

                <div className="grid gap-5 md:grid-cols-2">
                  {section.fields.map((field) => (
                    <div
                      key={field.name}
                      className={
                        section.fields.length === 1
                          ? "md:col-span-2"
                          : ""
                      }
                    >
                      <label
                        htmlFor={field.name}
                        className="ct-label"
                      >
                        {field.label}
                      </label>

                      {field.multiline ? (
                        <textarea
                          className="ct-input"
                          id={field.name}
                          rows={5}
                          maxLength={10000}
                          value={profile[field.name]}
                          placeholder={field.placeholder}
                          disabled={saving}
                          onChange={(event) =>
                            updateField(
                              field.name,
                              event.target.value
                            )
                          }
                        />
                      ) : (
                        <input
                          className="ct-input"
                          id={field.name}
                          type="text"
                          maxLength={500}
                          value={profile[field.name]}
                          placeholder={field.placeholder}
                          disabled={saving}
                          onChange={(event) =>
                            updateField(
                              field.name,
                              event.target.value
                            )
                          }
                        />
                      )}
                    </div>
                  ))}
                </div>
              </section>
            ))}

            <div className="ct-card flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="font-semibold">
                  Keep your career profile up to date
                </p>

                <p className="ct-muted mt-1 text-sm">
                  Save your changes for future career
                  assessments.
                </p>

                {unsaved && (
                  <p className="mt-2 text-sm text-sky-300">
                    Unsaved changes
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={saving}
                className="ct-button-primary"
              >
                {saving
                  ? "Saving..."
                  : "Save Career Profile"}
              </button>

              {message && (
                <p
                  role="status"
                  className="w-full text-green-400"
                >
                  {message}
                </p>
              )}
            </div>
          </form>
        )}
      </div>
    </main>
  );
}
