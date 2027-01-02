"use client";

import { useMemo, useReducer, useState, useSyncExternalStore } from "react";
import {
  BarChart3,
  ClipboardList,
  FolderOpen,
  LayoutDashboard,
  Moon,
  RotateCcw,
  Sun,
} from "lucide-react";
import { MentorSignOutButton } from "../../components/mentor-sign-out-button";
import { createDemoState, DEMO_DOMAINS } from "./fixtures";
import {
  canClaim,
  isActiveClaim,
  MENTOR_ID,
  queueFor,
  reduceDemo,
  SLA_DAYS,
  trackIssues,
  type Track,
} from "./model";
import { DEMO_NOW, ReviewPanel } from "./review-panel";
import { TrackPanel } from "./track-panel";
import { getServerTheme, getTheme, setTheme, subscribeToTheme } from "./theme";
import styles from "./workspace.module.css";

type Page =
  { name: "home" | "queue" | "tracks" | "metrics" } | { name: "review" | "track"; id: string };
const DAY = 86400000;
const navigation = [
  { name: "home", label: "Mentor home", icon: LayoutDashboard },
  { name: "queue", label: "Reviews", icon: ClipboardList },
  { name: "tracks", label: "Tracks", icon: FolderOpen },
  { name: "metrics", label: "Review metrics", icon: BarChart3 },
] as const;

function waitDays(time: number) {
  return Math.max(0, Math.floor((DEMO_NOW - time) / DAY));
}

export function MentorDemoWorkspace() {
  const [state, dispatch] = useReducer(reduceDemo, DEMO_NOW, createDemoState);
  const [domain, setDomain] = useState<string>("code");
  const [page, setPage] = useState<Page>({ name: "home" });
  const [trackFilter, setTrackFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("waiting");
  const theme = useSyncExternalStore(subscribeToTheme, getTheme, getServerTheme);
  const dark = theme === "dark";
  const [notice, setNotice] = useState("");
  const queue = useMemo(() => queueFor(state, domain, DEMO_NOW), [state, domain]);
  const tracks = useMemo(
    () => state.tracks.filter((t) => t.domainId === domain),
    [state.tracks, domain],
  );
  const mine = state.submissions.filter(
    (s) => s.domainId === domain && isActiveClaim(s, DEMO_NOW) && s.claim?.reviewerId === MENTOR_ID,
  );
  const overdue = queue.filter((s) => waitDays(s.submittedAt) > SLA_DAYS);
  const completed = state.submissions.filter((s) => s.domainId === domain && s.outcome);
  const selectedReview =
    page.name === "review"
      ? state.submissions.find((s) => s.id === page.id && s.domainId === domain)
      : undefined;
  const selectedTrack =
    page.name === "track"
      ? state.tracks.find((t) => t.id === page.id && t.domainId === domain)
      : undefined;
  const activeNav = page.name === "review" ? "queue" : page.name === "track" ? "tracks" : page.name;
  const domainName = DEMO_DOMAINS.find((d) => d.id === domain)?.name ?? "";

  function navigate(name: "home" | "queue" | "tracks" | "metrics") {
    setPage({ name });
    setNotice("");
    if (name === "queue") {
      setTrackFilter("all");
      setStatusFilter("waiting");
    }
  }
  function claim(id: string) {
    const s = state.submissions.find((item) => item.id === id);
    if (!s || !canClaim(s, domain, DEMO_NOW)) {
      setNotice("This submission cannot be claimed.");
      return;
    }
    dispatch({ type: "claim", id, domainId: domain, now: DEMO_NOW });
    setPage({ name: "review", id });
    setNotice("");
  }
  function createTrack() {
    const track: Track = {
      id: crypto.randomUUID(),
      domainId: domain,
      title: "",
      summary: "",
      difficulty: "beginner",
      status: "draft",
      milestones: [],
    };
    dispatch({ type: "saveTrack", track });
    setPage({ name: "track", id: track.id });
    setNotice("");
  }
  function reset() {
    // Reset by replacing the preview tree, without touching any real account or storage.
    window.location.reload();
  }
  function reviewRows(items: typeof queue) {
    return items.length ? (
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Member</th>
              <th>Project</th>
              <th>Waiting</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {items.map((s, index) => (
              <tr key={s.id}>
                <td data-label="Member" className={styles.strong}>
                  {s.member}
                </td>
                <td data-label="Project">{s.project}</td>
                <td data-label="Waiting">
                  {waitDays(s.submittedAt)} {waitDays(s.submittedAt) === 1 ? "day" : "days"}
                </td>
                <td data-label="Status">
                  <span
                    className={waitDays(s.submittedAt) > SLA_DAYS ? styles.warning : styles.badge}
                  >
                    {waitDays(s.submittedAt) > SLA_DAYS ? "Past SLA" : "Waiting"}
                  </span>
                </td>
                <td data-label="Action">
                  <button
                    className={index === 0 ? styles.primary : styles.secondary}
                    disabled={!canClaim(s, domain, DEMO_NOW)}
                    onClick={() => claim(s.id)}
                  >
                    Claim
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    ) : (
      <p className={styles.empty}>No submissions match this view.</p>
    );
  }
  function activeReviews() {
    return (
      <section className={styles.panel}>
        <div className={styles.sectionHeading}>
          <h2>My active reviews</h2>
          <span className={styles.muted}>{mine.length} claimed</span>
        </div>
        {mine.length ? (
          mine.map((s) => (
            <div className={styles.listRow} key={s.id}>
              <div>
                <strong>{s.project}</strong>
                <p className={styles.muted}>
                  {s.member} · Claim expires in{" "}
                  {Math.ceil(((s.claim?.expiresAt ?? DEMO_NOW) - DEMO_NOW) / 3600000)} hours
                </p>
              </div>
              <button
                className={styles.secondary}
                onClick={() => setPage({ name: "review", id: s.id })}
              >
                Resume
              </button>
            </div>
          ))
        ) : (
          <p className={styles.empty}>You have no active reviews.</p>
        )}
      </section>
    );
  }
  function trackList() {
    return tracks.length ? (
      tracks.map((t) => (
        <div className={styles.listRow} key={t.id}>
          <div>
            <strong>{t.title || "Untitled draft"}</strong>
            <p className={styles.muted}>
              {t.status === "published" ? "Published" : "Draft"} ·{" "}
              {t.status === "published"
                ? "Published content"
                : trackIssues(t).join(" ") || "Ready to publish"}
            </p>
          </div>
          <button className={styles.secondary} onClick={() => setPage({ name: "track", id: t.id })}>
            {t.status === "published" ? "View" : "Edit"}
          </button>
        </div>
      ))
    ) : (
      <p className={styles.empty}>No tracks in this domain yet.</p>
    );
  }
  const title =
    page.name === "home"
      ? "Mentor home"
      : page.name === "queue"
        ? "Review queue"
        : page.name === "tracks"
          ? "Tracks"
          : page.name === "metrics"
            ? "Review metrics"
            : "";
  const filteredQueue = queue.filter((s) => trackFilter === "all" || s.trackId === trackFilter);

  return (
    <div className={styles.workspace}>
      <aside className={styles.sidebar}>
        <div className={styles.brand}>
          <span className={styles.brandMark}>P</span>
          <div>
            <strong>PCIC</strong>
            <small>Developer Companion</small>
          </div>
        </div>
        <p className={styles.navLabel}>Mentor workspace</p>
        <nav className={styles.nav} aria-label="Mentor navigation">
          {navigation.map(({ name, label, icon: Icon }) => (
            <button
              key={name}
              className={activeNav === name ? styles.navActive : styles.navItem}
              aria-current={activeNav === name ? "page" : undefined}
              onClick={() => navigate(name)}
            >
              <Icon size={19} aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </nav>
        <div className={styles.account}>
          <span className={styles.avatar}>D</span>
          <div>
            <strong>Dawit</strong>
            <small>Demo mentor</small>
          </div>
        </div>
      </aside>
      <div className={styles.main}>
        <header className={styles.topbar}>
          <span>
            Workspace <span className={styles.separator}>/</span>{" "}
            <strong>
              {title || (page.name === "review" ? "Review workspace" : "Track editor")}
            </strong>
          </span>
          <div className={styles.actions}>
            <span className={styles.previewTag}>Local preview</span>
            <button
              className={styles.iconButton}
              aria-label={dark ? "Use light theme" : "Use dark theme"}
              onClick={() => setTheme(dark ? "light" : "dark")}
            >
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button
              className={styles.iconButton}
              aria-label="Reset demo data"
              title="Reset demo data"
              onClick={reset}
            >
              <RotateCcw size={18} />
            </button>
            <MentorSignOutButton />
          </div>
        </header>
        <main className={styles.content}>
          {title && (
            <div className={styles.pageHeading}>
              <div>
                <h1>{title}</h1>
                <p>
                  {page.name === "home"
                    ? "Review submissions and manage learning tracks."
                    : page.name === "queue"
                      ? "Claim waiting work or resume your reviews."
                      : page.name === "tracks"
                        ? "Manage content in your mentor domain."
                        : "Your review activity in this domain."}
                </p>
              </div>
              <label className={styles.domain}>
                Mentor domain
                <select
                  value={domain}
                  onChange={(e) => {
                    setDomain(e.target.value);
                    navigate("home");
                  }}
                >
                  {DEMO_DOMAINS.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
          {notice && (
            <p role="alert" className={styles.error}>
              {notice}
            </p>
          )}
          {page.name === "home" && (
            <>
              <div className={styles.stats}>
                {[
                  { label: "Waiting for review", value: queue.length, target: "waiting" },
                  { label: "Past SLA", value: overdue.length, target: "overdue" },
                  { label: "My active reviews", value: mine.length, target: "mine" },
                ].map((item) => (
                  <button
                    className={styles.stat}
                    key={item.label}
                    onClick={() => {
                      setPage({ name: "queue" });
                      setTrackFilter("all");
                      setStatusFilter(item.target);
                    }}
                  >
                    <span>{item.label}</span>
                    <strong>{item.value}</strong>
                  </button>
                ))}
              </div>
              <section className={styles.panel}>
                <div className={styles.sectionHeading}>
                  <div>
                    <h2>Waiting for review</h2>
                    <p className={styles.muted}>Oldest submissions first · SLA {SLA_DAYS} days</p>
                  </div>
                  <button className={styles.secondary} onClick={() => navigate("queue")}>
                    View queue
                  </button>
                </div>
                {reviewRows(queue.slice(0, 5))}
              </section>
              {activeReviews()}
              <section className={styles.panel}>
                <div className={styles.sectionHeading}>
                  <h2>Track readiness</h2>
                  <div className={styles.actions}>
                    <button className={styles.secondary} onClick={() => navigate("tracks")}>
                      View tracks
                    </button>
                    <button className={styles.primary} onClick={createTrack}>
                      Create track
                    </button>
                  </div>
                </div>
                {trackList()}
              </section>
            </>
          )}
          {page.name === "queue" && (
            <>
              <section className={styles.panel}>
                <div className={styles.sectionHeading}>
                  <h2>Review list</h2>
                  <div className={styles.actions}>
                    <label className={styles.field}>
                      Track
                      <select value={trackFilter} onChange={(e) => setTrackFilter(e.target.value)}>
                        <option value="all">All tracks</option>
                        {tracks.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.title}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className={styles.field}>
                      Status
                      <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                      >
                        <option value="waiting">Waiting</option>
                        <option value="overdue">Past SLA</option>
                        <option value="mine">My active</option>
                      </select>
                    </label>
                  </div>
                </div>
                {statusFilter === "mine"
                  ? mine
                      .filter((s) => trackFilter === "all" || s.trackId === trackFilter)
                      .map((s) => (
                        <div className={styles.listRow} key={s.id}>
                          <strong>
                            {s.project} · {s.member}
                          </strong>
                          <button
                            className={styles.secondary}
                            onClick={() => setPage({ name: "review", id: s.id })}
                          >
                            Resume
                          </button>
                        </div>
                      ))
                      .concat(
                        mine.filter((s) => trackFilter === "all" || s.trackId === trackFilter)
                          .length
                          ? []
                          : [
                              <p className={styles.empty} key="empty">
                                No active reviews match.
                              </p>,
                            ],
                      )
                  : reviewRows(
                      statusFilter === "overdue"
                        ? filteredQueue.filter((s) => waitDays(s.submittedAt) > SLA_DAYS)
                        : filteredQueue,
                    )}
              </section>
            </>
          )}
          {page.name === "tracks" && (
            <section className={styles.panel}>
              <div className={styles.sectionHeading}>
                <h2>Domain tracks</h2>
                <button className={styles.primary} onClick={createTrack}>
                  Create track
                </button>
              </div>
              {trackList()}
            </section>
          )}
          {page.name === "metrics" && (
            <section className={styles.panel}>
              <h2>My preview activity</h2>
              <p className={styles.muted}>{domainName} · Sample session only</p>
              <dl className={styles.details}>
                <dt>Completed reviews</dt>
                <dd>{completed.length}</dd>
                <dt>Approved</dt>
                <dd>{completed.filter((s) => s.outcome === "approved").length}</dd>
                <dt>Changes requested</dt>
                <dd>{completed.filter((s) => s.outcome === "changes_requested").length}</dd>
                <dt>Rejected</dt>
                <dd>{completed.filter((s) => s.outcome === "rejected").length}</dd>
              </dl>
            </section>
          )}
          {page.name === "review" &&
            selectedReview &&
            isActiveClaim(selectedReview, DEMO_NOW) &&
            selectedReview.claim?.reviewerId === MENTOR_ID && (
              <ReviewPanel
                key={selectedReview.id}
                submission={selectedReview}
                dispatch={dispatch}
                onDone={() => navigate("queue")}
              />
            )}
          {page.name === "track" && selectedTrack && (
            <TrackPanel
              key={selectedTrack.id}
              track={selectedTrack}
              onSave={(track) => dispatch({ type: "saveTrack", track })}
              onPublish={(track) => {
                dispatch({ type: "saveTrack", track });
                dispatch({ type: "publish", id: track.id });
              }}
              onBack={() => navigate("tracks")}
            />
          )}
          <p className={styles.disclaimer}>
            Development preview · Fictional data · Changes reset on refresh
          </p>
        </main>
      </div>
    </div>
  );
}
