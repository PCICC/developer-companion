"use client";

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import Image from "next/image";
import { AppShell } from "@pcic/ui";

import { createClient } from "@/lib/supabase/client";

interface Profile {
  fullName: string;
  displayName: string;
  handle: string;
  email: string;
  studentId: string;
  yearOfStudy: string;
  bio: string;
  avatarUrl: string;
}

const emptyProfile: Profile = {
  fullName: "",
  displayName: "",
  handle: "",
  email: "",
  studentId: "",
  yearOfStudy: "",
  bio: "",
  avatarUrl: "",
};

const inputClass =
  "mt-1.5 min-h-12 w-full rounded-xl border border-border bg-background px-3.5 py-3 text-sm text-foreground outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/20";

export default function ProfilePage() {
  const [profile, setProfile] = useState<Profile>(emptyProfile);
  const [domain, setDomain] = useState("");
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [messageIsError, setMessageIsError] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    async function loadProfile() {
      try {
        const supabase = createClient();
        const { data: auth, error: authError } = await supabase.auth.getUser();
        if (authError || !auth.user) {
          setMessage("Sign in to view your member profile.");
          setMessageIsError(true);
          return;
        }

        const { data, error } = await supabase
          .from("members")
          .select(
            "full_name, display_name, handle, email, student_id, year_of_study, bio, avatar_url",
          )
          .eq("id", auth.user.id)
          .single();
        if (error) throw error;

        setProfile({
          fullName: data.full_name ?? "",
          displayName: data.display_name ?? "",
          handle: data.handle ?? "",
          email: data.email ?? auth.user.email ?? "",
          studentId: data.student_id ?? "",
          yearOfStudy: data.year_of_study ? String(data.year_of_study) : "",
          bio: data.bio ?? "",
          avatarUrl: data.avatar_url ?? "",
        });

        const { data: membership, error: membershipError } = await supabase
          .from("member_domains")
          .select("domain_id")
          .eq("member_id", auth.user.id)
          .eq("is_primary", true)
          .maybeSingle();
        if (membershipError) throw membershipError;
        if (membership?.domain_id) {
          const { data: domainData, error: domainError } = await supabase
            .from("domains")
            .select("name")
            .eq("id", membership.domain_id)
            .maybeSingle();
          if (domainError) throw domainError;
          setDomain(domainData?.name ?? "");
        }

        const savedTheme = localStorage.getItem("pcic-theme");
        if (savedTheme === "dark" || savedTheme === "light") setTheme(savedTheme);
      } catch {
        setMessage("Could not load your profile. Refresh the page and try again.");
        setMessageIsError(true);
      } finally {
        setLoaded(true);
      }
    }

    void loadProfile();
  }, []);

  function updateField(field: keyof Profile, value: string) {
    setProfile((current) => ({ ...current, [field]: value }));
    setMessage("");
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    setMessageIsError(false);

    try {
      const supabase = createClient();
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      const accessToken = sessionData.session?.access_token;
      if (sessionError || !accessToken) throw new Error("Your session has expired. Sign in again.");

      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000"}/api/v1/profile/me`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            fullName: profile.fullName,
            displayName: profile.displayName || null,
            handle: profile.handle || null,
            yearOfStudy: profile.yearOfStudy ? Number(profile.yearOfStudy) : null,
            bio: profile.bio || null,
            avatarUrl: profile.avatarUrl || null,
          }),
        },
      );
      const body = (await response.json()) as { message?: string };
      if (!response.ok) throw new Error(body.message ?? "Could not save your profile.");

      setMessage("Your profile has been saved.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Could not save your profile. Try again.",
      );
      setMessageIsError(true);
    } finally {
      setSaving(false);
    }
  }

  async function handlePhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setMessage("Choose an image file to upload.");
      setMessageIsError(true);
      return;
    }
    if (file.size > 1024 * 1024) {
      setMessage("Choose an image smaller than 1 MB.");
      setMessageIsError(true);
      return;
    }

    setUploading(true);
    setMessage("");
    try {
      const supabase = createClient();
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError || !auth.user) throw new Error("Sign in again before uploading a photo.");
      const extension = file.type.split("/")[1]?.replace("jpeg", "jpg") ?? "img";
      const path = `${auth.user.id}/${crypto.randomUUID()}.${extension}`;
      const { error: uploadError } = await supabase.storage
        .from("profile-avatars")
        .upload(path, file, { contentType: file.type, cacheControl: "3600", upsert: false });
      if (uploadError) throw uploadError;

      const { data } = supabase.storage.from("profile-avatars").getPublicUrl(path);
      updateField("avatarUrl", data.publicUrl);
      setMessage("Photo uploaded. Save your profile to apply it.");
    } catch {
      setMessage(
        "Could not upload the photo. Check that profile photo storage is set up, then try again.",
      );
      setMessageIsError(true);
    } finally {
      setUploading(false);
    }
  }

  function changeTheme(nextTheme: "light" | "dark") {
    setTheme(nextTheme);
    document.documentElement.setAttribute("data-theme", nextTheme);
    try {
      localStorage.setItem("pcic-theme", nextTheme);
      window.dispatchEvent(new Event("pcic-theme-updated"));
    } catch {
      setMessage("Could not save your appearance preference.");
      setMessageIsError(true);
    }
  }

  if (!loaded) {
    return (
      <AppShell name="Student" role="member" pathname="/profile">
        <p className="text-sm text-muted-foreground" role="status">
          Loading your profile…
        </p>
      </AppShell>
    );
  }

  const initials = (profile.displayName || profile.fullName || "S").trim().charAt(0).toUpperCase();

  return (
    <AppShell
      name={profile.displayName || profile.fullName || "Student"}
      role="member"
      pathname="/profile"
    >
      <div className="mx-auto grid max-w-[1000px] gap-7">
        <header className="space-y-2">
          <p className="font-mono text-xs uppercase tracking-widest text-primary">Account</p>
          <h1 className="font-heading text-3xl font-semibold tracking-tight">My profile</h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Keep your member details current so mentors and teammates can recognize you.
          </p>
        </header>

        <section
          aria-labelledby="profile-card-title"
          className="rounded-2xl border border-border bg-card p-5 sm:p-7"
        >
          <div className="flex flex-wrap items-center gap-5">
            <div
              className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-full border border-border bg-secondary font-heading text-2xl font-bold"
              aria-label="Profile photo preview"
            >
              {profile.avatarUrl ? (
                <Image
                  src={profile.avatarUrl}
                  alt="Your profile"
                  width={80}
                  height={80}
                  unoptimized
                  className="size-full object-cover"
                />
              ) : (
                initials
              )}
            </div>
            <div className="min-w-0 flex-1">
              <h2 id="profile-card-title" className="font-heading text-xl font-semibold">
                {profile.displayName || profile.fullName || "Your name"}
              </h2>
              <p className="break-all text-sm text-muted-foreground">
                {profile.email || "Member email"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Student · {profile.studentId || "Student ID unavailable"}
              </p>
            </div>
            <div>
              <input
                ref={fileInput}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handlePhoto}
                className="sr-only"
                aria-label="Choose a profile photo"
              />
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                disabled={uploading}
                className="min-h-11 rounded-xl border border-border px-4 py-2.5 text-sm font-semibold transition hover:bg-secondary disabled:opacity-60"
              >
                {uploading ? "Uploading…" : "Upload photo"}
              </button>
            </div>
          </div>
        </section>

        <form onSubmit={handleSave} className="grid gap-6">
          <section className="rounded-2xl border border-border bg-card p-5 sm:p-7">
            <div className="mb-6">
              <h2 className="font-heading text-xl font-semibold">Personal information</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Your email and student ID are tied to your account and can’t be changed here.
              </p>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <label className="text-sm font-semibold">
                Full name
                <input
                  className={inputClass}
                  value={profile.fullName}
                  onChange={(e) => updateField("fullName", e.target.value)}
                  autoComplete="name"
                  maxLength={120}
                  required
                />
              </label>
              <label className="text-sm font-semibold">
                Display name
                <input
                  className={inputClass}
                  value={profile.displayName}
                  onChange={(e) => updateField("displayName", e.target.value)}
                  placeholder="Name shown around PCIC"
                  maxLength={60}
                />
              </label>
              <label className="text-sm font-semibold">
                Username
                <span className="relative block">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground">
                    @
                  </span>
                  <input
                    className={`${inputClass} pl-8`}
                    value={profile.handle}
                    onChange={(e) => updateField("handle", e.target.value.replace(/^@/, ""))}
                    autoComplete="username"
                    minLength={3}
                    maxLength={24}
                    pattern="[A-Za-z0-9_]+"
                    aria-describedby="handle-help"
                    placeholder="your_username"
                  />
                </span>
                <span
                  id="handle-help"
                  className="mt-1 block text-xs font-normal text-muted-foreground"
                >
                  Letters, numbers, and underscores; 3–24 characters.
                </span>
              </label>
              <label className="text-sm font-semibold">
                Email address
                <input
                  className={`${inputClass} opacity-80`}
                  type="email"
                  value={profile.email}
                  readOnly
                  aria-readonly="true"
                />
              </label>
              <label className="text-sm font-semibold">
                Student ID
                <input
                  className={`${inputClass} opacity-80`}
                  value={profile.studentId}
                  readOnly
                  aria-readonly="true"
                />
              </label>
              <label className="text-sm font-semibold">
                Year of study
                <select
                  className={inputClass}
                  value={profile.yearOfStudy}
                  onChange={(e) => updateField("yearOfStudy", e.target.value)}
                >
                  <option value="">Not set</option>
                  {[1, 2, 3, 4, 5, 6, 7].map((year) => (
                    <option key={year} value={year}>
                      Year {year}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm font-semibold sm:col-span-2">
                Short biography
                <textarea
                  className={`${inputClass} min-h-32 resize-y`}
                  value={profile.bio}
                  onChange={(e) => updateField("bio", e.target.value)}
                  placeholder="Share a little about what you’re learning or building."
                  maxLength={300}
                />
                <span
                  className="mt-1 block text-right text-xs font-normal text-muted-foreground"
                  aria-live="polite"
                >
                  {profile.bio.length}/300
                </span>
              </label>
            </div>
          </section>

          <section className="rounded-2xl border border-border bg-card p-5 sm:p-7">
            <h2 className="font-heading text-xl font-semibold">Learning identity</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Your primary domain is shared with Tracks, Work, and Ranks.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-secondary p-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Current learning domain
                </p>
                <p className="mt-1 font-semibold">{domain || "No primary domain selected"}</p>
              </div>
              <a
                href="/tracks"
                className="inline-flex min-h-11 items-center text-sm font-bold text-primary hover:underline"
              >
                {domain ? "View tracks" : "Explore tracks"}
              </a>
            </div>
          </section>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <p
              aria-live="polite"
              role={messageIsError ? "alert" : "status"}
              className={`text-sm ${messageIsError ? "text-red-700 dark:text-red-300" : "text-muted-foreground"}`}
            >
              {message}
            </p>
            <button
              type="submit"
              disabled={saving || uploading}
              className="min-h-12 rounded-xl bg-solid px-6 py-3 text-sm font-bold text-solid-foreground transition hover:opacity-90 disabled:cursor-wait disabled:opacity-60"
            >
              {saving ? "Saving…" : "Save profile"}
            </button>
          </div>
        </form>

        <section
          className="rounded-2xl border border-border bg-card p-5 sm:p-7"
          aria-labelledby="appearance-title"
        >
          <div>
            <h2 id="appearance-title" className="font-heading text-xl font-semibold">
              Appearance
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Choose how PCIC looks on this device.
            </p>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {(["light", "dark"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => changeTheme(mode)}
                aria-pressed={theme === mode}
                className={`min-h-20 rounded-xl border p-4 text-left transition ${theme === mode ? "border-primary bg-secondary" : "border-border hover:bg-secondary"}`}
              >
                <span className="block text-sm font-bold">
                  {mode === "light" ? "Light mode" : "Dark mode"}
                </span>
                <span className="mt-1 block text-xs text-muted-foreground">
                  {mode === "light"
                    ? "Bright surfaces and dark text"
                    : "Dark surfaces and comfortable contrast"}
                </span>
                {theme === mode && (
                  <span className="mt-2 block text-xs font-bold text-primary">
                    Currently selected
                  </span>
                )}
              </button>
            ))}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
