"use client";

import { useEffect, useMemo, useState } from "react";
import { AppShell, Badge, Button, Card, CardContent, PageHeader } from "@pcic/ui";
import { useAuth } from "../../lib/auth/auth-context";

type TaskStatus = "Pending" | "Submitted" | "Approved";

interface TaskStep {
  id: string;
  title: string;
  detail: string;
  estimate: string;
}

interface Task {
  id: number;
  title: string;
  domain: string;
  description: string;
  deadline: string;
  status: TaskStatus;
  steps: TaskStep[];
}

const STORAGE_KEY = "pcic-selected-domain";
const TASKS_STORAGE_KEY = "pcic-demo-tasks-v2";
const STEPS_STORAGE_KEY = "pcic-task-steps-done";

const defaultSteps: TaskStep[] = [
  {
    id: "brief",
    title: "Read the project brief & acceptance criteria",
    detail: "Confirm required features, inputs/outputs, and edge cases.",
    estimate: "15 min",
  },
  {
    id: "plan",
    title: "Outline structure & wireframes",
    detail: "Sketch the layout, states, and data flow before coding.",
    estimate: "30 min",
  },
  {
    id: "build",
    title: "Implement & test the solution",
    detail: "Build the core functionality and verify common scenarios.",
    estimate: "60 min",
  },
  {
    id: "review",
    title: "Polish & prepare submission",
    detail: "Clean up code/notes and double-check against task requirements.",
    estimate: "15 min",
  },
];

const initialTasks: Task[] = [
  {
    id: 1,
    title: "Programming fundamentals",
    domain: "Code Crafters",
    description:
      "Complete introductory programming exercises and demonstrate your problem-solving skills.",
    deadline: "December 05, 2026",
    status: "Pending",
    steps: defaultSteps,
  },
  {
    id: 2,
    title: "Build your first application",
    domain: "Code Crafters",
    description:
      "Create a simple application that demonstrates your understanding of programming concepts.",
    deadline: "December 12, 2026",
    status: "Pending",
    steps: defaultSteps,
  },
  {
    id: 3,
    title: "Build a responsive web interface",
    domain: "Code Crafters",
    description:
      "Create a responsive interface using the project requirements and demonstrate your understanding of frontend development.",
    deadline: "December 17, 2026",
    status: "Pending",
    steps: [
      {
        id: "brief",
        title: "Read the project brief",
        detail: "Review layout expectations, breakpoints, and content sections.",
        estimate: "15 min",
      },
      {
        id: "wireframes",
        title: "Create wireframes",
        detail: "Plan desktop and mobile layout structure before styling.",
        estimate: "30 min",
      },
      {
        id: "build-ui",
        title: "Build the responsive interface",
        detail: "Implement components cleanly across desktop and mobile viewports.",
        estimate: "60 min",
      },
      {
        id: "verify",
        title: "Check spacing, states & readiness",
        detail: "Verify navigation, contrast, and interactive states before submitting.",
        estimate: "15 min",
      },
    ],
  },
  {
    id: 4,
    title: "Introduction to data analysis",
    domain: "Data Science",
    description: "Explore a dataset, identify meaningful patterns, and summarize your findings.",
    deadline: "December 05, 2026",
    status: "Pending",
    steps: defaultSteps,
  },
  {
    id: 5,
    title: "Data visualization exercise",
    domain: "Data Science",
    description: "Present useful insights from a dataset using appropriate visualization methods.",
    deadline: "December 12, 2026",
    status: "Pending",
    steps: defaultSteps,
  },
  {
    id: 6,
    title: "Cybersecurity fundamentals",
    domain: "Cyber Security",
    description:
      "Demonstrate your understanding of basic security principles and common digital threats.",
    deadline: "December 05, 2026",
    status: "Pending",
    steps: defaultSteps,
  },
  {
    id: 7,
    title: "Network security assessment",
    domain: "Cyber Security",
    description:
      "Explore basic network security concepts and identify common vulnerabilities in a safe learning environment.",
    deadline: "December 12, 2026",
    status: "Pending",
    steps: defaultSteps,
  },
];

const filters = ["All", "Pending", "Submitted", "Approved"] as const;

export default function WorkPage() {
  const { name, role, isAuthenticated, signOut } = useAuth();
  const [domain, setDomain] = useState<string>("Code Crafters");
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [filter, setFilter] = useState<(typeof filters)[number]>("All");
  const [expandedTask, setExpandedTask] = useState<number | null>(null);
  const [doneSteps, setDoneSteps] = useState<Record<string, boolean>>({});
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let resolvedDomain = "Code Crafters";
    try {
      const savedDomain = window.localStorage.getItem(STORAGE_KEY);
      if (
        savedDomain &&
        ["Code Crafters", "Data Science", "Cyber Security"].includes(savedDomain)
      ) {
        resolvedDomain = savedDomain;
      }
    } catch {
      // Storage unavailable
    }
    setDomain(resolvedDomain);

    let resolvedTasks = initialTasks;
    try {
      const savedTasks = window.localStorage.getItem(TASKS_STORAGE_KEY);
      if (savedTasks) {
        const parsed = JSON.parse(savedTasks);
        if (Array.isArray(parsed) && parsed.length > 0) {
          resolvedTasks = parsed;
          setTasks(parsed);
        }
      }
    } catch {
      window.localStorage.removeItem(TASKS_STORAGE_KEY);
    }

    try {
      const savedSteps = window.localStorage.getItem(STEPS_STORAGE_KEY);
      if (savedSteps) {
        const parsedSteps = JSON.parse(savedSteps);
        if (parsedSteps && typeof parsedSteps === "object") {
          setDoneSteps(parsedSteps);
        }
      }
    } catch {
      window.localStorage.removeItem(STEPS_STORAGE_KEY);
    }

    const params = new URLSearchParams(window.location.search);
    if (params.get("focus") === "next") {
      const target =
        resolvedTasks.find((t) => t.domain === resolvedDomain && t.status === "Pending") ??
        resolvedTasks.find((t) => t.status === "Pending");
      if (target) {
        setExpandedTask(target.id);
      }
    }

    setLoaded(true);
  }, []);

  const domainTasks = useMemo(
    () => tasks.filter((task) => task.domain === domain),
    [tasks, domain],
  );

  const filteredTasks = useMemo(
    () => domainTasks.filter((task) => filter === "All" || task.status === filter),
    [domainTasks, filter],
  );

  const counts = {
    All: domainTasks.length,
    Pending: domainTasks.filter((task) => task.status === "Pending").length,
    Submitted: domainTasks.filter((task) => task.status === "Submitted").length,
    Approved: domainTasks.filter((task) => task.status === "Approved").length,
  };

  function toggleStep(taskId: number, stepId: string) {
    const key = `${taskId}:${stepId}`;
    const next = { ...doneSteps, [key]: !doneSteps[key] };
    setDoneSteps(next);
    window.localStorage.setItem(STEPS_STORAGE_KEY, JSON.stringify(next));
  }

  function updateTaskStatus(id: number, status: TaskStatus) {
    const updated = tasks.map((task) => (task.id === id ? { ...task, status } : task));

    setTasks(updated);
    window.localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(updated));
  }

  const statusVariant = (status: TaskStatus) => {
    if (status === "Approved") return "ok";
    if (status === "Submitted") return "wait";
    return "attn";
  };

  if (!loaded) return null;

  return (
    <AppShell
      name={name}
      role={role}
      domain={domain}
      pathname="/work"
      isAuthenticated={isAuthenticated}
      onSignOut={signOut}
    >
      <div className="space-y-6">
        <PageHeader
          eyebrow={domain}
          title="Tasks & assignments"
          description="Work through each task step by step, submit your work, and track mentor feedback."
        />

        <section className="space-y-4">
          <div className="space-y-3 border-b border-border pb-4">
            <div>
              <h2 className="font-heading text-lg font-semibold leading-tight">Your assignments</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Open any task to work through its checklist steps and submit when ready.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {filters.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setFilter(item)}
                  className={`inline-flex h-8 items-center whitespace-nowrap rounded-full border px-3.5 text-xs font-semibold leading-none transition ${
                    filter === item
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground"
                  }`}
                >
                  {item} ({counts[item]})
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            {filteredTasks.map((task) => {
              const steps = task.steps?.length ? task.steps : defaultSteps;
              const completedCount = steps.filter((s) => !!doneSteps[`${task.id}:${s.id}`]).length;
              const isOpen = expandedTask === task.id;

              return (
                <Card
                  key={task.id}
                  className={isOpen ? "border-primary/60 shadow-xs" : "hover:border-foreground/20"}
                >
                  <CardContent className="p-5">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant={statusVariant(task.status)}>{task.status}</Badge>
                          <span className="text-xs text-muted-foreground">
                            {completedCount}/{steps.length} steps done
                          </span>
                          <span className="text-xs text-muted-foreground">
                            · Due {task.deadline}
                          </span>
                        </div>

                        <h3 className="mt-2.5 font-heading text-base font-semibold">
                          {task.title}
                        </h3>

                        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                          {task.description}
                        </p>
                      </div>

                      <Button
                        size="sm"
                        className="shrink-0"
                        variant={isOpen ? "default" : "alt"}
                        onClick={() => setExpandedTask(isOpen ? null : task.id)}
                      >
                        {isOpen ? "Hide workspace" : "Open workspace"}
                      </Button>
                    </div>

                    {isOpen && (
                      <div className="mt-5 space-y-4 border-t border-border pt-4">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-semibold">Current task steps</p>
                          <span className="text-xs text-muted-foreground">
                            {completedCount} of {steps.length} completed
                          </span>
                        </div>

                        <div className="grid gap-2">
                          {steps.map((step, index) => {
                            const isDone = !!doneSteps[`${task.id}:${step.id}`];
                            return (
                              <button
                                key={step.id}
                                type="button"
                                onClick={() => toggleStep(task.id, step.id)}
                                className={`flex w-full items-start gap-3 rounded-[10px] border p-3 text-left transition ${
                                  isDone
                                    ? "border-primary/40 bg-primary/5"
                                    : "border-border hover:bg-muted/60"
                                }`}
                              >
                                <span
                                  className={`mt-0.5 grid size-5 flex-none place-items-center rounded border text-xs font-semibold ${
                                    isDone
                                      ? "border-primary bg-primary text-primary-foreground"
                                      : "border-muted-foreground/50 text-muted-foreground"
                                  }`}
                                >
                                  {isDone ? "✓" : index + 1}
                                </span>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center justify-between gap-2">
                                    <span
                                      className={`text-sm font-semibold ${
                                        isDone ? "line-through text-muted-foreground" : ""
                                      }`}
                                    >
                                      {step.title}
                                    </span>
                                    <span className="shrink-0 text-xs text-muted-foreground">
                                      {step.estimate}
                                    </span>
                                  </div>
                                  <p className="mt-0.5 text-xs leading-5 text-muted-foreground">
                                    {step.detail}
                                  </p>
                                </div>
                              </button>
                            );
                          })}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                          {task.status === "Pending" && (
                            <Button
                              size="sm"
                              onClick={() => updateTaskStatus(task.id, "Submitted")}
                            >
                              Mark task as submitted
                            </Button>
                          )}

                          {task.status === "Submitted" && (
                            <p className="text-sm text-muted-foreground">
                              Submitted — awaiting mentor review.
                            </p>
                          )}

                          {task.status === "Approved" && (
                            <p className="text-sm font-medium text-primary">Approved by mentor.</p>
                          )}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}

            {filteredTasks.length === 0 && (
              <div className="rounded-xl border border-dashed border-border p-10 text-center">
                <h3 className="font-semibold">No assignments in {filter}</h3>
                <p className="mt-1.5 text-sm text-muted-foreground">
                  Switch filter tabs above to view your other {domain} tasks.
                </p>
              </div>
            )}
          </div>
        </section>

        <footer className="flex flex-col justify-between gap-3 rounded-xl border border-border/80 bg-card/60 px-5 py-3.5 text-sm sm:flex-row sm:items-center">
          <p className="text-muted-foreground">
            Active track: <strong className="font-semibold text-foreground">{domain}</strong>
          </p>
          <a
            href="/tracks"
            className="font-semibold text-primary underline-offset-4 hover:underline"
          >
            Change track →
          </a>
        </footer>
      </div>
    </AppShell>
  );
}
