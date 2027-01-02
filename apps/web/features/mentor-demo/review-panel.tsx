"use client";

import { useState } from "react";
import {
  type Action,
  type Outcome,
  type ReviewDraft,
  type Submission,
  reviewIssues,
  weightedScore,
} from "./model";
import styles from "./workspace.module.css";

export function ReviewPanel({
  submission,
  dispatch,
  onDone,
}: {
  submission: Submission;
  dispatch: (action: Action) => void;
  onDone: () => void;
}) {
  const [outcome, setOutcome] = useState<Outcome>("approved");
  const [confirmed, setConfirmed] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const draft = submission.draft;
  const total = weightedScore(submission.criteria, draft.scores);
  function update(patch: Partial<ReviewDraft>) {
    dispatch({ type: "draft", id: submission.id, draft: { ...draft, ...patch }, now: DEMO_NOW });
    setErrors([]);
  }
  function finish() {
    const issues = reviewIssues(submission, outcome, confirmed);
    setErrors(issues);
    if (issues.length) return;
    dispatch({ type: "finish", id: submission.id, outcome, confirmed, now: DEMO_NOW });
    onDone();
  }
  return (
    <>
      <div className={styles.pageHeading}>
        <div>
          <p className={styles.eyebrow}>Review workspace</p>
          <h1>{submission.project}</h1>
          <p>
            {submission.member} · Attempt {submission.attempt} · Claim expires in{" "}
            {Math.max(
              0,
              Math.ceil(((submission.claim?.expiresAt ?? DEMO_NOW) - DEMO_NOW) / 3600000),
            )}{" "}
            hours
          </p>
        </div>
        <button className={styles.secondary} onClick={onDone}>
          Back to queue
        </button>
      </div>
      <div className={styles.reviewGrid}>
        <section className={styles.panel}>
          <h2>Submission</h2>
          <dl className={styles.details}>
            <dt>Member</dt>
            <dd>{submission.member}</dd>
            <dt>Repository</dt>
            <dd>
              <a href={submission.repo} target="_blank" rel="noopener noreferrer">
                Open repository ↗
              </a>
            </dd>
            <dt>Summary</dt>
            <dd>{submission.summary}</dd>
            <dt>Project brief</dt>
            <dd>{submission.brief}</dd>
            <dt>Deliverables</dt>
            <dd>
              <ul>
                {submission.deliverables.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </dd>
          </dl>
          <p className={styles.muted}>
            Repository links are illustrative. No verification is performed in this preview.
          </p>
        </section>
        <section className={styles.panel}>
          <div className={styles.sectionHeading}>
            <h2>Rubric scoring</h2>
            <span className={styles.muted} role="status">
              Draft saved in preview
            </span>
          </div>
          {submission.criteria.map((c) => (
            <fieldset className={styles.criterion} key={c.id}>
              <legend>
                {c.name} <span className={styles.muted}>· {c.weight}%</span>
              </legend>
              <div className={styles.scores}>
                {c.descriptors.map((descriptor, score) => (
                  <label key={score} className={styles.scoreOption}>
                    <input
                      type="radio"
                      name={c.id}
                      checked={draft.scores[c.id] === score}
                      onChange={() => update({ scores: { ...draft.scores, [c.id]: score } })}
                    />
                    <strong>{score}</strong>
                    <span>{descriptor}</span>
                  </label>
                ))}
              </div>
              <label className={styles.field}>
                Criterion comment
                <textarea
                  rows={2}
                  value={draft.comments[c.id] ?? ""}
                  onChange={(e) =>
                    update({ comments: { ...draft.comments, [c.id]: e.target.value } })
                  }
                />
              </label>
            </fieldset>
          ))}
          <p className={styles.total}>
            Weighted score <strong>{total === null ? "Incomplete" : `${total}%`}</strong>
          </p>
          <h2>Feedback</h2>
          <label className={styles.field}>
            Strength
            <textarea
              rows={2}
              value={draft.strength}
              onChange={(e) => update({ strength: e.target.value })}
            />
          </label>
          <label className={styles.field}>
            Improvement
            <textarea
              rows={2}
              value={draft.improvement}
              onChange={(e) => update({ improvement: e.target.value })}
            />
          </label>
          <label className={styles.field}>
            Outcome
            <select value={outcome} onChange={(e) => setOutcome(e.target.value as Outcome)}>
              <option value="approved">Approve</option>
              <option value="changes_requested">Request changes</option>
              <option value="rejected">Reject</option>
            </select>
          </label>
          {outcome === "changes_requested" && (
            <label className={styles.field}>
              Required changes
              <textarea
                rows={2}
                value={draft.requiredChanges}
                onChange={(e) => update({ requiredChanges: e.target.value })}
              />
            </label>
          )}
          {outcome === "rejected" && (
            <label className={styles.field}>
              Rejection reason
              <textarea
                rows={2}
                value={draft.reason}
                onChange={(e) => update({ reason: e.target.value })}
              />
            </label>
          )}
          {outcome === "approved" && total !== null && total < 50 && (
            <>
              <label>
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(e) => setConfirmed(e.target.checked)}
                />{" "}
                Confirm low-score approval
              </label>
              <label className={styles.field}>
                Confirmation note
                <textarea
                  rows={2}
                  value={draft.confirmationNote}
                  onChange={(e) => update({ confirmationNote: e.target.value })}
                />
              </label>
            </>
          )}
          {!!errors.length && (
            <ul className={styles.error} role="alert">
              {errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          )}
          <button className={styles.primary} onClick={finish}>
            Submit outcome
          </button>
        </section>
      </div>
    </>
  );
}

// A fixed clock keeps the fictional preview deterministic across hydration and tests.
export const DEMO_NOW = Date.UTC(2026, 11, 28, 12);
