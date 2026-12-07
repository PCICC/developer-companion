"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Code2,
  ShieldCheck,
  ChartNoAxesCombined,
  Check,
  ArrowLeft,
  ArrowRight,
  UserRound,
  Rocket,
  Target,
  GraduationCap,
} from "lucide-react";

const domains = [
  {
    id: "code_crafters",
    name: "Code Crafters",
    description: "Build websites, applications and software.",
    icon: Code2,
  },
  {
    id: "cyber_security",
    name: "Cyber Security",
    description: "Learn to protect systems and networks.",
    icon: ShieldCheck,
  },
  {
    id: "data_science",
    name: "Data Science",
    description: "Explore data analytics, AI and machine learning.",
    icon: ChartNoAxesCombined,
  },
];

const levels = [
  {
    name: "Beginner",
    description: "I'm just getting started.",
    icon: GraduationCap,
  },
  {
    name: "Intermediate",
    description: "I have some practical experience.",
    icon: Code2,
  },
  {
    name: "Advanced",
    description: "I have strong technical experience.",
    icon: Rocket,
  },
];

const avatars = [
  { id: "user", icon: UserRound },
  { id: "code", icon: Code2 },
  { id: "rocket", icon: Rocket },
  { id: "target", icon: Target },
  { id: "graduate", icon: GraduationCap },
];

const button =
  "rounded-md px-5 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50";

export default function OnboardingPage() {
  const router = useRouter();

  const [step, setStep] = useState(1);
  const [domain, setDomain] = useState("");
  const [level, setLevel] = useState("");
  const [avatar, setAvatar] = useState("user");

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (step < 3) {
      setStep((current) => current + 1);
      return;
    }

    router.replace("/");
    router.refresh();
  }

  function goBack() {
    if (step > 1) {
      setStep((current) => current - 1);
    }
  }

  return (
    <main className="mx-auto min-h-screen max-w-md p-6">
      {/* Header */}
      <div className="mb-8 text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-600 text-white">
          <GraduationCap size={26} />
        </div>

        <h1 className="text-2xl font-semibold">Welcome to PCIC</h1>

        <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-300">
          Let's personalize your learning experience.
        </p>
      </div>

      {/* Progress */}
      <div className="mb-8">
        <div className="mb-2 flex justify-between text-sm">
          <span className="font-medium">Onboarding</span>
          <span className="text-neutral-500">Step {step} of 3</span>
        </div>

        <div className="flex gap-2">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className={`h-2 flex-1 rounded-full ${
                step >= item ? "bg-blue-600" : "bg-neutral-200 dark:bg-neutral-700"
              }`}
            />
          ))}
        </div>
      </div>

      <form onSubmit={onSubmit} className="space-y-5">
        {/* Step 1: Domain */}
        {step === 1 && (
          <section>
            <h2 className="mb-2 text-xl font-semibold">Choose your domain</h2>

            <p className="mb-5 text-sm text-neutral-600 dark:text-neutral-300">
              Select one primary domain that matches your interests.
            </p>

            <div className="space-y-3">
              {domains.map((item) => {
                const Icon = item.icon;
                const selected = domain === item.id;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setDomain(item.id)}
                    className={`flex w-full items-center gap-3 rounded-lg border p-4 text-left transition ${
                      selected
                        ? "border-blue-600 bg-blue-50 dark:bg-blue-950"
                        : "border-neutral-300 dark:border-neutral-700"
                    }`}
                  >
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-neutral-100 text-blue-600 dark:bg-neutral-800">
                      <Icon size={23} />
                    </div>

                    <div className="flex-1">
                      <p className="font-medium">{item.name}</p>
                      <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-300">
                        {item.description}
                      </p>
                    </div>

                    {selected && <Check size={20} className="text-blue-600" />}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Step 2: Skill Level */}
        {step === 2 && (
          <section>
            <h2 className="mb-2 text-xl font-semibold">What's your current skill level?</h2>

            <p className="mb-5 text-sm text-neutral-600 dark:text-neutral-300">
              Help us understand your experience.
            </p>

            <div className="space-y-3">
              {levels.map((item) => {
                const Icon = item.icon;
                const selected = level === item.name;

                return (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() => setLevel(item.name)}
                    className={`flex w-full items-center gap-3 rounded-lg border p-4 text-left ${
                      selected
                        ? "border-blue-600 bg-blue-50 dark:bg-blue-950"
                        : "border-neutral-300 dark:border-neutral-700"
                    }`}
                  >
                    <Icon size={23} className="text-blue-600" />

                    <div className="flex-1">
                      <p className="font-medium">{item.name}</p>
                      <p className="text-sm text-neutral-500">{item.description}</p>
                    </div>

                    {selected && <Check size={20} className="text-blue-600" />}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Step 3: Profile */}
        {step === 3 && (
          <section>
            <h2 className="mb-2 text-xl font-semibold">Set up your profile</h2>

            <p className="mb-5 text-sm text-neutral-600 dark:text-neutral-300">
              Choose your display name and avatar.
            </p>

            <label className="block">
              <span className="mb-2 block text-sm font-medium">Display name</span>

              <input
                name="displayName"
                type="text"
                required
                placeholder="Enter your display name"
                className="w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-neutral-900 outline-none focus:border-blue-600 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
              />
            </label>

            <div className="mt-5">
              <span className="mb-3 block text-sm font-medium">Choose your avatar</span>

              <div className="flex flex-wrap gap-3">
                {avatars.map((item) => {
                  const Icon = item.icon;
                  const selected = avatar === item.id;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setAvatar(item.id)}
                      className={`flex h-14 w-14 items-center justify-center rounded-lg border ${
                        selected
                          ? "border-blue-600 bg-blue-50 text-blue-600 dark:bg-blue-950"
                          : "border-neutral-300 dark:border-neutral-700"
                      }`}
                    >
                      <Icon size={25} />
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* Navigation */}
        <div className="flex items-center justify-between gap-3 pt-5">
          <button
            type="button"
            onClick={goBack}
            disabled={step === 1}
            className={`${button} flex items-center gap-2 border border-neutral-300 dark:border-neutral-700`}
          >
            <ArrowLeft size={16} />
            Back
          </button>

          <button
            type="submit"
            disabled={(step === 1 && !domain) || (step === 2 && !level)}
            className={`${button} flex items-center gap-2 bg-blue-600 text-white hover:bg-blue-700`}
          >
            {step === 3 ? "Finish" : "Continue"}
            {step !== 3 && <ArrowRight size={16} />}
          </button>
        </div>
      </form>

      {/* Skip */}
      <div className="mt-6 text-center">
        <button
          type="button"
          onClick={() => router.replace("/")}
          className="text-sm text-neutral-500 hover:text-blue-600"
        >
          Skip onboarding
        </button>
      </div>
    </main>
  );
}
