"use client";

import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { AppShell, Button, Card, CardContent } from "@pcic/ui";
import { AchievementsBadges } from "../../components/profile/achievements-badges";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "../../lib/auth/auth-context";

const PROFILE_KEY = "pcic-profile";
const DOMAIN_KEY = "pcic-selected-domain";
const TASKS_KEY = "pcic-demo-tasks-v2";
const STEPS_KEY = "pcic-task-steps-done";
const ALLOWED_AVATAR_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX_AVATAR_BYTES = 1024 * 1024;

interface Profile {
  name: string;
  handle: string;
  email: string;
  program: string;
  year: string;
  github: string;
  linkedin: string;
  bio: string;
  photo: string;
}

interface StoredTask {
  id: number;
  title: string;
  domain: string;
  deadline: string;
  status: "Pending" | "Submitted" | "Approved";
}

function yearStringToNumber(year: string): number | null {
  const match = year.match(/^([1-5])/);
  return match ? Number(match[1]) : null;
}

const emptyProfile: Profile = {
  name: "",
  handle: "",
  email: "",
  program: "Computer Science",
  year: "3rd year",
  github: "",
  linkedin: "",
  bio: "",
  photo: "",
};

const inputClass =
  "mt-1.5 w-full rounded-[10px] border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20";

export default function ProfilePage() {
  const { name: authName, email: authEmail, role, isAuthenticated, signOut } = useAuth();
  const [profile, setProfile] = useState<Profile>(emptyProfile);
  const [domain, setDomain] = useState("Code Crafters");
  const [tasks, setTasks] = useState<StoredTask[]>([]);
  const [completedStepCount, setCompletedStepCount] = useState(0);
  const [isEditing, setIsEditing] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const bioInput = useRef<HTMLTextAreaElement>(null);
  const pendingBioFocus = useRef(false);

  useEffect(() => {
    if (!isEditing || !pendingBioFocus.current || !bioInput.current) return;

    pendingBioFocus.current = false;
    bioInput.current.scrollIntoView({ behavior: "smooth", block: "center" });
    bioInput.current.focus();
  }, [isEditing]);

  useEffect(() => {
    let cancelled = false;

    async function loadProfile() {
      try {
        const savedProfile = localStorage.getItem(PROFILE_KEY);
        const savedDomain = localStorage.getItem(DOMAIN_KEY);
        const saved = savedProfile ? (JSON.parse(savedProfile) as Partial<Profile>) : {};

        const supabase = createClient();
        const {
          data: { user },
          error,
        } = await supabase.auth.getUser();

        if (error) throw error;

        const {
          data: { session },
        } = await supabase.auth.getSession();

        const accessToken = session?.access_token;

        if (!accessToken) {
          throw new Error("Please log in to load your profile.");
        }

        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000"}/api/v1/profile`,
          {
            headers: {
              Authorization: `Bearer ${accessToken}`,
            },
          },
        );

        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.message ?? "Could not load your profile.");
        }

        if (cancelled) return;

        const { data: memberRow } = await supabase
          .from("members")
          .select("full_name, display_name, handle, bio, avatar_url, year_of_study")
          .eq("email", user?.email ?? authEmail ?? "")
          .maybeSingle();

        const resolvedName =
          memberRow?.full_name ||
          memberRow?.display_name ||
          saved.name ||
          user?.user_metadata?.fullName ||
          user?.user_metadata?.full_name ||
          authName ||
          "";
        const defaultHandle = (resolvedName || "member").toLowerCase().replace(/[^a-z0-9]/g, "");

        setProfile({
          ...emptyProfile,
          ...saved,
          name: resolvedName,
          handle: memberRow?.handle || saved.handle || defaultHandle,
          email: saved.email || user?.email || authEmail || "",
          program: result.department || saved.program || "Computer Science",
          year: result.academicYear || saved.year || "3rd year",
          bio: memberRow?.bio ?? saved.bio ?? "",
          photo: memberRow?.avatar_url ?? saved.photo ?? "",
        });

        if (
          savedDomain &&
          ["Code Crafters", "Data Science", "Cyber Security"].includes(savedDomain)
        ) {
          setDomain(savedDomain);
        }

        const savedTasks = localStorage.getItem(TASKS_KEY);
        if (savedTasks) {
          const parsedTasks = JSON.parse(savedTasks);
          if (Array.isArray(parsedTasks)) setTasks(parsedTasks);
        }

        const savedSteps = localStorage.getItem(STEPS_KEY);
        if (savedSteps) {
          const parsedSteps = JSON.parse(savedSteps);
          if (parsedSteps && typeof parsedSteps === "object") {
            setCompletedStepCount(Object.values(parsedSteps).filter(Boolean).length);
          }
        }
      } catch {
        if (!cancelled) {
          setMessage("Could not load your profile information.");
        }
      } finally {
        if (!cancelled) {
          setLoaded(true);
        }
      }
    }

    void loadProfile();

    return () => {
      cancelled = true;
    };
  }, [authName, authEmail]);

  function updateField(field: keyof Profile, value: string) {
    setProfile((current) => ({ ...current, [field]: value }));
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage("");

    try {
      const supabase = createClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();

      const accessToken = session?.access_token;

      if (!accessToken) {
        throw new Error("Please log in to save your profile.");
      }

      const apiBase = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

      const response = await fetch(`${apiBase}/api/v1/profile`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          department: profile.program,
          academicYear: profile.year,
        }),
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message ?? "Could not save your profile.");
      }

      const meResponse = await fetch(`${apiBase}/api/v1/profile/me`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          fullName: profile.name.trim(),
          displayName: profile.name.trim() || null,
          handle: profile.handle.trim() || null,
          yearOfStudy: yearStringToNumber(profile.year),
          bio: profile.bio.trim() || null,
          avatarUrl: profile.photo && profile.photo.startsWith("http") ? profile.photo : null,
        }),
      });

      const meResult = await meResponse.json();
      if (!meResponse.ok) {
        throw new Error(meResult.message ?? "Could not save your profile details.");
      }

      localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
      window.dispatchEvent(new Event("pcic-profile-updated"));
      setMessage("Your profile has been saved successfully.");
      setIsEditing(false);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save your profile.");
    } finally {
      setSaving(false);
    }
  }

  async function handlePhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_AVATAR_TYPES.has(file.type.toLowerCase())) {
      setMessage("Please select a PNG, JPEG, or WebP image.");
      event.target.value = "";
      return;
    }

    if (file.size > MAX_AVATAR_BYTES) {
      setMessage("Please choose an image smaller than 1 MB.");
      event.target.value = "";
      return;
    }

    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("Could not read that image."));
        reader.readAsDataURL(file);
      });

      const supabase = createClient();
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData.session?.access_token;
      if (!accessToken) throw new Error("Sign in again before uploading a photo.");

      const apiBase = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
      const response = await fetch(`${apiBase}/api/v1/profile/avatar`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ image: dataUrl }),
      });

      const rawBody = await response.text();
      let result: Record<string, unknown> = {};
      try {
        const parsed: unknown = rawBody ? JSON.parse(rawBody) : {};
        if (parsed && typeof parsed === "object") {
          result = parsed as Record<string, unknown>;
        }
      } catch {
        throw new Error(`Could not upload the photo (HTTP ${response.status}).`);
      }

      if (!response.ok) {
        throw new Error(
          typeof result.message === "string"
            ? result.message
            : `Could not upload the photo (HTTP ${response.status}).`,
        );
      }

      if (typeof result.avatarUrl !== "string" || !result.avatarUrl) {
        throw new Error("The upload response did not include a photo URL.");
      }

      const nextProfile = { ...profile, photo: result.avatarUrl };
      setProfile(nextProfile);
      localStorage.setItem(PROFILE_KEY, JSON.stringify(nextProfile));
      window.dispatchEvent(new Event("pcic-profile-updated"));
      setMessage("Profile photo saved.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not upload the photo.");
    } finally {
      event.target.value = "";
    }
  }

  function copyProfileHandle() {
    const tag = `@${profile.handle || "pcic-member"} · PCIC Developer Companion`;
    navigator.clipboard?.writeText(tag);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  }

  const standing = useMemo(() => {
    const submitted = tasks.filter(
      (t) => t.status === "Submitted" || t.status === "Approved",
    ).length;
    const approved = tasks.filter((t) => t.status === "Approved").length;
    const xp = 240 + approved * 100 + (submitted - approved) * 35 + completedStepCount * 10;
    const rank = xp >= 500 ? 1 : xp >= 380 ? 2 : xp >= 280 ? 3 : 4;
    return { submitted, approved, rank };
  }, [tasks, completedStepCount]);

  const badges = useMemo(
    () => [
      {
        id: "hello-world",
        code: "HELLO WORLD",
        title: "Club Member",
        detail: "Joined PCIC Developer Companion",
        unlocked: true,
        accent: "bg-primary text-primary-foreground",
      },
      {
        id: "track-picked",
        code: "TRACK SET",
        title: `${domain} Explorer`,
        detail: `Selected ${domain} learning track`,
        unlocked: Boolean(domain),
        accent: "bg-foreground text-background",
      },
      {
        id: "first-step",
        code: "STEP 01",
        title: "First Checklist Step",
        detail: "Completed a task step in Work",
        unlocked: completedStepCount >= 1,
        accent: "bg-primary text-primary-foreground",
      },
      {
        id: "first-submit",
        code: "SHIPPED",
        title: "First Submission",
        detail: "Submitted an assignment for review",
        unlocked: standing.submitted >= 1,
        accent: "bg-foreground text-background",
      },
      {
        id: "top-rank",
        code: "TOP 3",
        title: "Leaderboard Contender",
        detail: "Reached top 3 in track standings",
        unlocked: standing.rank <= 3,
        accent: "bg-primary text-primary-foreground",
      },
      {
        id: "mentor-approved",
        code: "APPROVED",
        title: "Mentor Verified",
        detail: "Earned mentor approval on a task",
        unlocked: standing.approved >= 1,
        accent: "bg-foreground text-background",
      },
    ],
    [domain, completedStepCount, standing],
  );

  if (!loaded) return null;

  const displayName = profile.name.trim() || authName || "Hafsa Omer";
  const handle = profile.handle.trim() || displayName.toLowerCase().replace(/[^a-z0-9]/g, "");
  const initials = displayName.charAt(0).toUpperCase();

  return (
    <AppShell
      name={displayName}
      role={role}
      domain={domain}
      pathname="/profile"
      isAuthenticated={isAuthenticated}
      onSignOut={signOut}
    >
      <div className="space-y-8">
        <section className="relative overflow-hidden rounded-2xl border border-border bg-card p-6 sm:p-8">
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(280px,0.9fr)] lg:items-stretch">
            <div className="space-y-5">
              <div className="relative w-fit">
                <div className="grid size-24 place-items-center overflow-hidden rounded-xl border border-border bg-secondary font-heading text-3xl font-bold">
                  {profile.photo ? (
                    <img src={profile.photo} alt={displayName} className="size-full object-cover" />
                  ) : (
                    initials
                  )}
                </div>
                <input
                  ref={fileInput}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handlePhoto}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInput.current?.click()}
                  title="Update profile photo"
                  aria-label="Update profile photo"
                  className="absolute -right-2 -top-2 grid size-7 place-items-center rounded-md border border-border bg-card text-xs shadow-xs transition hover:bg-secondary"
                >
                  ✎
                </button>
              </div>

              <div>
                <h1 className="font-heading text-3xl font-semibold tracking-tight">
                  {displayName}
                </h1>
                <p className="mt-1 font-mono text-sm text-muted-foreground">@{handle}</p>
              </div>

              <div className="space-y-1.5 text-sm text-muted-foreground">
                {(profile.program || profile.year) && (
                  <p>🎓 {[profile.program, profile.year].filter(Boolean).join(" · ")}</p>
                )}
                <p>
                  🏆{" "}
                  <a href="/ranks" className="font-semibold text-foreground hover:text-primary">
                    #{standing.rank} in {domain}
                  </a>{" "}
                  · <span className="font-mono text-xs text-primary">Leaderboard</span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <Button
                  size="sm"
                  variant={isEditing ? "default" : "alt"}
                  onClick={() => setIsEditing((prev) => !prev)}
                >
                  {isEditing ? "Close editor" : "✎ Edit information"}
                </Button>
                <Button size="sm" variant="alt" onClick={copyProfileHandle}>
                  {copiedLink ? "✓ Copied handle" : "⧉ Share handle"}
                </Button>
                {profile.github && (
                  <a
                    href={profile.github}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-8 items-center rounded-[10px] border border-border px-3 font-mono text-xs font-semibold hover:bg-secondary"
                  >
                    GitHub ↗
                  </a>
                )}
                {profile.linkedin && (
                  <a
                    href={profile.linkedin}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-8 items-center rounded-[10px] border border-border px-3 font-mono text-xs font-semibold hover:bg-secondary"
                  >
                    in ↗
                  </a>
                )}
              </div>
            </div>

            <AchievementsBadges badges={badges} variant="panel" />
          </div>

          {message && (
            <p aria-live="polite" className="mt-4 text-xs font-medium text-primary">
              {message}
            </p>
          )}
        </section>

        {isEditing && (
          <Card className="border-primary/50">
            <CardContent className="p-6">
              <form onSubmit={handleSave} className="space-y-5">
                <div>
                  <h2 className="font-heading text-lg font-semibold">Edit profile information</h2>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    Update your name, handle, department, year, links, and bio.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="text-sm font-semibold">
                    Full name
                    <input
                      className={inputClass}
                      value={profile.name}
                      onChange={(e) => updateField("name", e.target.value)}
                      required
                    />
                  </label>

                  <label className="text-sm font-semibold">
                    Username / handle
                    <input
                      className={inputClass}
                      value={profile.handle}
                      onChange={(e) =>
                        updateField("handle", e.target.value.toLowerCase().replace(/\s+/g, ""))
                      }
                      placeholder="hafsaomer"
                    />
                  </label>

                  <label className="text-sm font-semibold">
                    Department / program
                    <input
                      className={inputClass}
                      value={profile.program}
                      onChange={(e) => updateField("program", e.target.value)}
                      placeholder="Computer Science"
                    />
                  </label>

                  <label className="text-sm font-semibold">
                    Academic year
                    <select
                      className={inputClass}
                      value={profile.year}
                      onChange={(e) => updateField("year", e.target.value)}
                    >
                      <option value="">Select year</option>
                      <option value="1st year">1st year</option>
                      <option value="2nd year">2nd year</option>
                      <option value="3rd year">3rd year</option>
                      <option value="4th year">4th year</option>
                      <option value="5th year">5th year</option>
                      <option value="Graduate">Graduate</option>
                    </select>
                  </label>

                  <label className="text-sm font-semibold">
                    GitHub URL
                    <input
                      className={inputClass}
                      type="url"
                      value={profile.github}
                      onChange={(e) => updateField("github", e.target.value)}
                      placeholder="https://github.com/username"
                    />
                  </label>

                  <label className="text-sm font-semibold">
                    LinkedIn URL
                    <input
                      className={inputClass}
                      type="url"
                      value={profile.linkedin}
                      onChange={(e) => updateField("linkedin", e.target.value)}
                      placeholder="https://linkedin.com/in/username"
                    />
                  </label>

                  <label className="text-sm font-semibold sm:col-span-2">
                    About
                    <textarea
                      ref={bioInput}
                      className={`${inputClass} min-h-24 resize-y`}
                      value={profile.bio}
                      onChange={(e) => updateField("bio", e.target.value)}
                      placeholder="Write a short bio..."
                      maxLength={500}
                    />
                  </label>
                </div>

                <div className="flex items-center justify-end gap-2.5">
                  <Button type="button" variant="alt" size="sm" onClick={() => setIsEditing(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" size="sm" disabled={saving}>
                    {saving ? "Saving..." : "Save changes"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        {!isEditing && (
          <section className="space-y-2 border-b border-border pb-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-mono text-base font-semibold tracking-tight">About</h2>
              <button
                type="button"
                onClick={() => {
                  pendingBioFocus.current = true;
                  setIsEditing(true);
                }}
                aria-label="Edit about"
                className="text-xs font-medium text-muted-foreground hover:text-primary"
              >
                ✎ Edit
              </button>
            </div>
            <p className="max-w-2xl text-sm leading-relaxed text-foreground/90">
              {profile.bio.trim() ||
                `A ${profile.year || "3rd year"} ${profile.program || "Computer Science"} builder in ${domain}.`}
            </p>
          </section>
        )}
      </div>
    </AppShell>
  );
}
