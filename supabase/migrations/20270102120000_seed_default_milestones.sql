-- ============================================================================
-- Seed default published learning tracks and milestones for each club domain.
-- Idempotent: safe to run against databases that already have content.
-- ============================================================================

insert into tracks (domain_id, slug, title, summary, difficulty, estimated_weeks, status, published_at)
select d.id, v.slug, v.title, v.summary, v.difficulty::difficulty, v.estimated_weeks, 'published'::content_status, now()
from domains d
join (
  values
    ('code_crafters',  'code-crafters-foundations',  'Web & Software Foundations',      'Research, design, build, and ship a responsive full-stack web project.',       'beginner', 4),
    ('data_science',   'data-science-foundations',   'Data Analytics Foundations',      'Explore datasets, clean features, model patterns, and present visual findings.', 'beginner', 4),
    ('cyber_security', 'cyber-security-foundations', 'Security Defense Foundations',    'Assess threats, harden systems, analyze network traffic, and document findings.', 'beginner', 4)
) as v(domain_slug, slug, title, summary, difficulty, estimated_weeks)
  on d.slug = v.domain_slug
on conflict (slug) do nothing;

-- Code Crafters milestones
insert into milestones (track_id, position, title, objectives, description, estimated_hours, xp_value)
select t.id, v.position, v.title, v.objectives, v.description, v.estimated_hours, v.xp_value
from tracks t
cross join (
  values
    (1::numeric, 'Research', array['Set up Git & local dev environment', 'Analyze project requirements'], 'Explore the problem space and set up your development workflow.', 3, 50),
    (2::numeric, 'Design',   array['Sketch component hierarchy', 'Define responsive layout & states'], 'Plan the UI structure, user flows, and data model before writing code.', 4, 75),
    (3::numeric, 'Build',    array['Implement responsive views', 'Connect API endpoints and validation'], 'Build the core interactive features and verify edge cases.', 8, 125),
    (4::numeric, 'Launch',   array['Run lint, typecheck, and tests', 'Deploy or present final walkthrough'], 'Polish, test, and ship your completed track project.', 4, 100)
) as v(position, title, objectives, description, estimated_hours, xp_value)
where t.slug = 'code-crafters-foundations'
  and not exists (
    select 1 from milestones m where m.track_id = t.id and m.position = v.position
  );

-- Data Science milestones
insert into milestones (track_id, position, title, objectives, description, estimated_hours, xp_value)
select t.id, v.position, v.title, v.objectives, v.description, v.estimated_hours, v.xp_value
from tracks t
cross join (
  values
    (1::numeric, 'Explore',   array['Inspect raw dataset schema', 'Identify missing values & outliers'], 'Load and profile your dataset using reproducible notebooks.', 3, 50),
    (2::numeric, 'Clean',     array['Handle missing data', 'Engineer core analytical features'], 'Transform raw records into a clean, analysis-ready table.', 4, 75),
    (3::numeric, 'Model',     array['Train baseline model or analysis', 'Evaluate metrics and assumptions'], 'Apply statistical or ML methods to answer your target question.', 8, 125),
    (4::numeric, 'Visualize', array['Build clear charts', 'Summarize actionable insights'], 'Communicate findings in a crisp report or dashboard.', 4, 100)
) as v(position, title, objectives, description, estimated_hours, xp_value)
where t.slug = 'data-science-foundations'
  and not exists (
    select 1 from milestones m where m.track_id = t.id and m.position = v.position
  );

-- Cyber Security milestones
insert into milestones (track_id, position, title, objectives, description, estimated_hours, xp_value)
select t.id, v.position, v.title, v.objectives, v.description, v.estimated_hours, v.xp_value
from tracks t
cross join (
  values
    (1::numeric, 'Recon',    array['Map services & attack surface', 'Review baseline system posture'], 'Understand the target environment and defensive boundaries.', 3, 50),
    (2::numeric, 'Analyze',  array['Inspect logs & traffic captures', 'Identify common misconfigurations'], 'Spot vulnerabilities and suspicious patterns in controlled labs.', 4, 75),
    (3::numeric, 'Harden',   array['Apply least-privilege controls', 'Patch & configure defensive rules'], 'Implement concrete mitigations and verify system resilience.', 8, 125),
    (4::numeric, 'Report',   array['Document findings by severity', 'Write remediation steps'], 'Deliver a clear security assessment summary.', 4, 100)
) as v(position, title, objectives, description, estimated_hours, xp_value)
where t.slug = 'cyber-security-foundations'
  and not exists (
    select 1 from milestones m where m.track_id = t.id and m.position = v.position
  );
