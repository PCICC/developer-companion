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
  "requestId": "6f1c…"
}
```

- `code` — stable, machine-readable string (`not_found`, `validation_error`, …).
- `message` — human-readable; safe to show to developers, not necessarily users.
- `requestId` — correlation id, also returned on the `x-request-id` header, for
  matching a client error to server logs.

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

The private track endpoints require `Authorization: Bearer <Supabase access token>`.
Only active mentors can create tracks or list their own. The server verifies
domain membership and always stores a new track as a draft; a request's `status`
property is ignored.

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

`title` is required (1–120 characters), `summary` is required (1–2,000
characters), and `difficulty` must be `beginner`, `intermediate`, or `advanced`.
`domainId` must be a UUID for one of the caller's mentor domains. Unknown fields,
including `status`, are ignored.

Success: `201` with `{ "track": <Track> }`.

### GET /api/v1/tracks/mine

Returns the caller's own tracks, newest first:

```json
{ "tracks": [<Track>] }
```

Track JSON:

```json
{
  "id": "UUID",
  "mentor_id": "UUID",
  "domain_id": "UUID",
  "title": "Web development foundations",
  "summary": "Build a foundation in web development.",
  "difficulty": "beginner",
  "status": "draft",
  "created_at": "timestamp",
  "updated_at": "timestamp"
}
```

The existing database `content_status` enum also includes `archived` for
compatibility with the original tracks schema. Errors use the standard
`{ code, message, requestId }` envelope; typical statuses include `401` for
missing/invalid authentication, `403` for a non-mentor or foreign domain, and
`422` for invalid input.

The direct RLS integration test in
`apps/api/src/routes/v1/tracks.rls.test.ts` uses a real Supabase access token.
Set `SUPABASE_TEST_URL`, `SUPABASE_TEST_ANON_KEY`,
`SUPABASE_TEST_MEMBER_ACCESS_TOKEN`, and `SUPABASE_TEST_DRAFT_TRACK_ID` to run it.
