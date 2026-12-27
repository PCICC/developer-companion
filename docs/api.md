# API

Base path: `/api/v1`. Breaking changes get a new version (`/api/v2`), never a
mutation of an existing one.

## Error envelope

Every error response is a single JSON shape (see
`apps/api/src/middleware/error.ts`):

```json
{
  "code": "validation_error",
  "message": "Request body failed validation.",
  "requestId": "6f1câ€¦"
}
```

- `code` â€” stable, machine-readable string (`not_found`, `validation_error`, â€¦).
- `message` â€” human-readable; safe to show to developers, not necessarily users.
- `requestId` â€” correlation id, also returned on the `x-request-id` header, for
  matching a client error to server logs.
- `fieldErrors` â€” optional field-to-message-array map on body validation errors.

Throw an `AppError(status, code, message)` to produce a specific error; anything
else becomes a generic `500 internal_error`.

## Adding a route

1. Create `apps/api/src/routes/v1/<feature>.ts` exporting a `Router`.
2. Validate the body with `validateBody(schema)`, using a schema from
   `@pcic/shared` so the web form and the endpoint share one definition.
3. Protect private or mutating routes with the `requireMember` middleware.
4. Mount it in `apps/api/src/routes/v1/index.ts`:
   `v1Router.use("/<feature>", featureRouter)`.

## Sign-up (M1-2)

### POST /api/v1/auth/signup

Public endpoint, rate limited to 20 requests per hour per IP.

Body (JSON):

| Field       | Required | Rules                                             |
| ----------- | -------- | ------------------------------------------------- |
| `fullName`  | yes      | at least 2 characters                             |
| `email`     | yes      | valid email address                               |
| `studentId` | yes      | at least 3 characters                             |
| `password`  | yes      | at least 8 characters, with a letter and a number |

Success: `201` with
`{ status: "verification_required", message: "We sent a 6-digit code to your email." }`.
The browser completes the second step with
`supabase.auth.verifyOtp({ email, token, type: "signup" })`; on success the user
is signed in and redirected to `/`.

Errors use the standard shape `{ code, message, requestId }`:

| Code                       | Status  | Meaning                                                   |
| -------------------------- | ------- | --------------------------------------------------------- |
| `validation_error`         | 422     | A field failed validation                                 |
| `email_domain_not_allowed` | 422     | Email is not a university email ending in `@hu.edu.et`    |
| `weak_password`            | 422     | Supabase rejected the password                            |
| `email_taken`              | 409     | An account with this email already exists                 |
| `already_registered`       | 409     | Student ID or email already registered                    |
| `too_many_emails`          | 429     | Verification email rate limit was reached                 |
| `signup_failed`            | 500/502 | Account or member profile could not be saved              |
| `signup_cleanup_failed`    | 500     | Failed to remove the Auth user after a profile save error |

### What sign-up creates

1. A Supabase Auth user with email confirmation required; Supabase emails a 6-digit code.
2. An active `members` row containing the account profile.

Passwords are stored by Supabase Auth, not in the `members` table. If saving
the member profile fails with a non-duplicate error, the API removes the newly
created Auth user. A duplicate member row returns `already_registered` without
deleting the Auth user.

## Mentor tracks (M2-1)

Creating a track requires `Authorization: Bearer <Supabase access token>`.
Only active mentors who belong to the requested domain can create tracks.
Admins can create tracks in any domain, per US-301; this is enforced by the API
and the database policies. The API always stores a new track as a draft and
ignores a request's `status` property.

### POST /api/v1/tracks

Request:

```json
{
  "title": "Web development foundations",
  "domainId": "a UUID for a domain the caller mentors",
  "summary": "Build a foundation in web development.",
  "difficulty": "beginner"
}
```

`title` is required (1â€“120 characters), `summary` is required (1â€“2,000
characters), and `difficulty` must be `beginner`, `intermediate`, or `advanced`.
`domainId` must be a UUID; mentors must belong to that domain, while admins may
use any domain. Unknown fields, including `status`, are ignored.

Success: `201` with `{ "track": <Track> }`.

Track JSON:

```json
{
  "id": "UUID",
  "created_by": "UUID",
  "domain_id": "UUID",
  "slug": "web-development-foundations-<unique-id>",
  "title": "Web development foundations",
  "summary": "Build a foundation in web development.",
  "difficulty": "beginner",
  "status": "draft",
  "created_at": "timestamp",
  "updated_at": "timestamp"
}
```

The existing database `content_status` enum also includes `archived`. The "My
tracks" list reads directly from Supabase using the caller's JWT; row-level
security limits drafts to their creator. Errors use the standard
`{ code, message, requestId }` envelope; typical statuses include `401` for
missing/invalid authentication, `403` for a non-mentor or a mentor outside the
requested domain, and `422` for invalid input. Validation errors include a
`fieldErrors` object keyed by field name, with an array of messages for each
field.

The API RLS integration tests create temporary users and use their real
Supabase access tokens to query the table directly. To run them, set
`SUPABASE_TEST_URL`, `SUPABASE_TEST_ANON_KEY`, and
`SUPABASE_TEST_SERVICE_ROLE_KEY` to a local Supabase instance; the test refuses
non-local URLs and removes the temporary rows and users afterward.

## Member profile

### PUT /api/v1/profile/me

Requires an active member Supabase access token in the `Authorization: Bearer <token>` header.
The API updates only the signed-in member's profile. Email and student ID are read-only.

Body (JSON): `fullName` (2â€“120 characters), nullable `displayName` (up to 60), nullable
`handle` (3â€“24 letters, numbers, or underscores), nullable `yearOfStudy` (integer 1â€“10),
nullable `bio` (up to 300 characters), and nullable `avatarUrl` (valid URL).

Success: `200` with `{ profile: { id, full_name, display_name, handle, year_of_study, bio, avatar_url } }`.
Errors include `401 unauthenticated`, `403 member_inactive`, `409 handle_taken`, and
`422 validation_error`.

Avatar images use the public `profile-avatars` Storage bucket created by migration 005.
The bucket accepts JPEG, PNG, WebP, and GIF files up to 1 MB; authenticated members may
upload only into a folder named for their own member ID. Apply migrations before using uploads.

## Project brief (M2-3)

Mentors can create and update one project brief per milestone when they belong to the track's domain. Admins can manage any project brief. Both endpoints require an authenticated user and enforce authorization server-side.

For GET requests, admins can preview any project, assigned mentors can preview their projects, and other authenticated members can view projects only when the track is published.

For PUT requests, only admins and mentors assigned to the track's domain can save project briefs.

### GET /api/v1/projects/milestones/:milestoneId/project

Returns the project brief associated with the milestone.

Success: `200` with `{ "project": <ProjectBrief or null> }`.

### PUT /api/v1/projects/milestones/:milestoneId/project

Creates or updates the project brief for the milestone.

Request body (JSON):

| Field              | Rules                                       |
| ------------------ | ------------------------------------------- |
| `title`            | String, up to 120 characters                |
| `problemStatement` | String, up to 5,000 characters              |
| `deliverables`     | Array of strings, each up to 500 characters |
| `estimatedHours`   | Positive integer or `null`                  |

Success: `200` with `{ "project": <ProjectBrief> }`.

The API validates requests using the shared `SaveProjectBriefSchema`. Drafts may contain incomplete content. A milestone can have only one project brief.

Errors use the standard `{ code, message, requestId }` envelope. Typical statuses include `401` for unauthenticated requests, `403` for unauthorized users, `404` for a missing milestone, and `422` for invalid input.
