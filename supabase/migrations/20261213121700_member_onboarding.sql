-- ============================================================================
-- Migration 5 — Member onboarding
-- ============================================================================

-- Store the member's selected skill level.
-- Reuses the existing difficulty enum from Migration 002.
alter table members
  add column skill_level difficulty;

-- Track progress through the onboarding wizard.
-- 1 = Choose domain
-- 2 = Choose skill level
-- 3 = Set profile
-- 4 = Completed

alter table members
  add column onboarding_step integer not null default 1
  check (onboarding_step between 1 and 4);

-- Preserve completion status for existing members.
update members
set onboarding_step = 4
where onboarded_at is not null;