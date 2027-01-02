"use client";

import { useState } from "react";
import { type Milestone, type Track, trackIssues } from "./model";
import styles from "./workspace.module.css";

function newMilestone(): Milestone {
  return {
    id: crypto.randomUUID(),
    title: "",
    objectives: "",
    hours: 1,
    brief: "",
    deliverables: "",
    criteria: [
      { id: crypto.randomUUID(), name: "", weight: 100, descriptors: ["", "", "", "", ""] },
    ],
  };
}

export function TrackPanel({
  track,
  onSave,
  onPublish,
  onBack,
}: {
  track: Track;
  onSave: (track: Track) => void;
  onPublish: (track: Track) => void;
  onBack: () => void;
}) {
  const [value, setValue] = useState(() => structuredClone(track));
  const [message, setMessage] = useState("");
  const issues = trackIssues(value);
  const locked = value.status === "published";
  function change(patch: Partial<Track>) {
    setValue({ ...value, ...patch });
    setMessage("");
  }
  function updateMilestone(index: number, patch: Partial<Milestone>) {
    change({ milestones: value.milestones.map((m, i) => (i === index ? { ...m, ...patch } : m)) });
  }
  function move(index: number, direction: number) {
    const next = [...value.milestones];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    const current = next[index];
    const other = next[target];
    if (!current || !other) return;
    next[index] = other;
    next[target] = current;
    change({ milestones: next });
  }
  return (
    <>
      <div className={styles.pageHeading}>
        <div>
          <p className={styles.eyebrow}>Track editor</p>
          <h1>{value.title || "New track"}</h1>
          <p>
            {locked
              ? "Published · Read only in this preview"
              : "Draft · Changes stay in this preview"}
          </p>
        </div>
        <button className={styles.secondary} onClick={onBack}>
          Back to tracks
        </button>
      </div>
      <section className={styles.panel}>
        <fieldset disabled={locked} className={styles.formGroup}>
          <legend>Track details</legend>
          <label className={styles.field}>
            Title
            <input
              value={value.title}
              maxLength={120}
              onChange={(e) => change({ title: e.target.value })}
            />
          </label>
          <label className={styles.field}>
            Summary
            <textarea
              rows={3}
              value={value.summary}
              onChange={(e) => change({ summary: e.target.value })}
            />
          </label>
          <label className={styles.field}>
            Difficulty
            <select
              value={value.difficulty}
              onChange={(e) => change({ difficulty: e.target.value as Track["difficulty"] })}
            >
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </label>
        </fieldset>
      </section>
      {value.milestones.map((m, i) => (
        <section className={styles.panel} key={m.id}>
          <div className={styles.sectionHeading}>
            <h2>Milestone {i + 1}</h2>
            {!locked && (
              <div className={styles.actions}>
                <button className={styles.secondary} disabled={i === 0} onClick={() => move(i, -1)}>
                  Move up
                </button>
                <button
                  className={styles.secondary}
                  disabled={i === value.milestones.length - 1}
                  onClick={() => move(i, 1)}
                >
                  Move down
                </button>
                <button
                  className={styles.secondary}
                  onClick={() => change({ milestones: value.milestones.filter((_, j) => i !== j) })}
                >
                  Remove
                </button>
              </div>
            )}
          </div>
          <fieldset disabled={locked} className={styles.formGroup}>
            <legend className={styles.srOnly}>Milestone {i + 1} details</legend>
            <label className={styles.field}>
              Title
              <input
                value={m.title}
                onChange={(e) => updateMilestone(i, { title: e.target.value })}
              />
            </label>
            <label className={styles.field}>
              Objectives
              <textarea
                rows={2}
                value={m.objectives}
                onChange={(e) => updateMilestone(i, { objectives: e.target.value })}
              />
            </label>
            <label className={styles.field}>
              Estimated hours
              <input
                type="number"
                min={1}
                value={m.hours}
                onChange={(e) => updateMilestone(i, { hours: Math.max(1, Number(e.target.value)) })}
              />
            </label>
            <label className={styles.field}>
              Project problem statement
              <textarea
                rows={3}
                value={m.brief}
                onChange={(e) => updateMilestone(i, { brief: e.target.value })}
              />
            </label>
            <label className={styles.field}>
              Required deliverables
              <textarea
                rows={2}
                value={m.deliverables}
                onChange={(e) => updateMilestone(i, { deliverables: e.target.value })}
              />
            </label>
            <h3>Rubric criteria</h3>
            {m.criteria.map((c, j) => {
              const updateCriterion = (patch: Partial<typeof c>) =>
                updateMilestone(i, {
                  criteria: m.criteria.map((item, k) => (k === j ? { ...item, ...patch } : item)),
                });
              return (
                <div className={styles.criterion} key={c.id}>
                  <label className={styles.field}>
                    Criterion name
                    <input
                      value={c.name}
                      onChange={(e) => updateCriterion({ name: e.target.value })}
                    />
                  </label>
                  <label className={styles.field}>
                    Weight (%)
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={c.weight}
                      onChange={(e) => updateCriterion({ weight: Number(e.target.value) })}
                    />
                  </label>
                  <div className={styles.descriptors}>
                    {c.descriptors.map((descriptor, score) => (
                      <label className={styles.field} key={score}>
                        Score {score} descriptor
                        <input
                          value={descriptor}
                          onChange={(e) =>
                            updateCriterion({
                              descriptors: c.descriptors.map((d, k) =>
                                k === score ? e.target.value : d,
                              ),
                            })
                          }
                        />
                      </label>
                    ))}
                  </div>
                  <button
                    className={styles.secondary}
                    onClick={() =>
                      updateMilestone(i, { criteria: m.criteria.filter((_, k) => k !== j) })
                    }
                  >
                    Remove criterion
                  </button>
                </div>
              );
            })}
            <p className={styles.muted}>
              Total weight {m.criteria.reduce((sum, c) => sum + c.weight, 0)}%
            </p>
            <button
              className={styles.secondary}
              onClick={() =>
                updateMilestone(i, {
                  criteria: [
                    ...m.criteria,
                    {
                      id: crypto.randomUUID(),
                      name: "",
                      weight: 1,
                      descriptors: ["", "", "", "", ""],
                    },
                  ],
                })
              }
            >
              Add criterion
            </button>
          </fieldset>
        </section>
      ))}
      {!locked && (
        <section className={styles.panel}>
          <button
            className={styles.secondary}
            onClick={() => change({ milestones: [...value.milestones, newMilestone()] })}
          >
            Add milestone
          </button>
          <h2>Publication checklist</h2>
          {issues.length ? (
            <ul>
              {issues.map((issue) => (
                <li key={issue}>{issue}</li>
              ))}
            </ul>
          ) : (
            <p>Ready to publish.</p>
          )}
          <div className={styles.actions}>
            <button
              className={styles.secondary}
              onClick={() => {
                onSave(value);
                setMessage("Draft saved in preview.");
              }}
            >
              Save draft
            </button>
            <button
              className={styles.primary}
              disabled={!!issues.length}
              onClick={() => {
                onPublish(value);
                setValue({ ...value, status: "published" });
                setMessage("Published in preview.");
              }}
            >
              Publish track
            </button>
          </div>
          {message && <p role="status">{message}</p>}
        </section>
      )}
    </>
  );
}
