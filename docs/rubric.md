# Project rubrics

M2-4 stores each project's ordered rubric in the existing `rubric_criteria` table.
There is no separate rubric header. A project with no criteria is incomplete.
The authoring API allows incomplete totals to be saved on draft tracks.
Weights must be positive percentages of at most two decimal places, up to 100.
Criterion names are required and limited to 120 characters.

## Authoring API

Both endpoints require a verified Supabase bearer token. Active mentors may manage
tracks they created in a domain they mentor. Active admins may manage all tracks.

| Method | Path                                 | Behavior                                                 |
| ------ | ------------------------------------ | -------------------------------------------------------- |
| GET    | `/api/v1/projects/:projectId/rubric` | Returns the editable collection and readiness            |
| PUT    | `/api/v1/projects/:projectId/rubric` | Atomically saves the ordered collection on a draft track |

The PUT body contains `criteria`, an array of objects with `name`, `weight`,
and an optional existing `id`. Array order sets the position. Include IDs to
retain existing criteria and their other metadata. Omitted IDs are removed,
unless a review score references them. New criteria receive new IDs.

Responses contain `projectId`, `criteria`, `totalWeight`, `isComplete`, and
`canEdit`. Each criterion contains `id`, `name`, `weight`, and `position`.
The server calculates readiness from saved criteria. A nonempty valid rubric
with exactly 100 total weight is complete. Client readiness flags are ignored.

Errors use the standard API envelope. Relevant statuses include 401 for an
invalid session, 403 for insufficient access, 404 for a missing project,
422 for invalid input, and 409 for a non-draft track or a referenced deletion.

## Publishing handoff

`getProjectRubricReadiness(projectId)` in `apps/api/src/services/rubric.ts`
returns the saved total and completeness. The publishing service must authorize
the caller and check this result alongside the milestone and project
prerequisites. The publishing transaction must lock the track and recheck the
saved criteria before changing its status. Rubric saves lock that same track.
For an atomic publication check, perform the readiness query inside the same
database transaction as the status update. A separate API read alone cannot
provide that guarantee.

The editor is available at `/mentor/projects/:projectId/rubric`. The project
brief owner can link to it using the existing project ID.

## Verification

Run the Vitest suite through the repository test script. The rubric database
tests require an explicitly configured local Supabase test instance and the
rubric migration. They create and remove temporary test records. Do not point
them at a shared project.
