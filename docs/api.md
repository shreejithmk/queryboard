# QueryBoard API

Base URL (local): `http://localhost:4000`

All request and response bodies are JSON. Protected routes need the header
`Authorization: Bearer <token>`.

## POST /auth/register
Create an account.

Request:
```json
{ "email": "you@example.com", "password": "at-least-8-chars", "displayName": "Your Name" }
```

| Status | Meaning |
|---|---|
| 201 | Created. Returns `id`, `email`, `display_name`, `created_at` |
| 400 | Invalid email, or password shorter than 8 characters |
| 409 | Email is already registered |

## POST /auth/login
Exchange an email and password for a token.

Request:
```json
{ "email": "you@example.com", "password": "at-least-8-chars" }
```

| Status | Meaning |
|---|---|
| 200 | Returns `token` and `user` |
| 400 | Email or password missing |
| 401 | Invalid email or password |

## GET /auth/me
Return the logged-in user. Requires a token.

| Status | Meaning |
|---|---|
| 200 | Returns `id`, `email`, `display_name`, `created_at` |
| 401 | Missing, invalid or expired token |

## Health checks
- `GET /health` returns `{"status":"ok"}`
- `GET /health/db` returns the current database time

## POST /workspaces
Create a workspace. Requires a token. The caller becomes its `owner`.

Request:
```json
{ "name": "Data Team" }
```

| Status | Meaning |
|---|---|
| 201 | Created. Returns `id`, `name`, `owner_id`, `created_at`, `role` |
| 400 | Name is missing, blank, or longer than 100 characters |
| 401 | Missing, invalid or expired token |

## GET /workspaces
List the workspaces the caller belongs to, newest first. Requires a token.

| Status | Meaning |
|---|---|
| 200 | Returns an array of workspaces, each with the caller's `role` |
| 401 | Missing, invalid or expired token |

## GET /workspaces/:id
Return one workspace and the caller's role. Requires a token.

| Status | Meaning |
|---|---|
| 200 | Returns `id`, `name`, `owner_id`, `created_at`, `role` |
| 401 | Missing, invalid or expired token |
| 404 | Workspace doesn't exist, or the caller isn't a member |

## POST /query/run
Run one read-only SQL statement against the sample data. Requires a token and
membership in the workspace.

Request:
```json
{ "workspaceId": "1", "sql": "SELECT name, hire_date FROM employees LIMIT 2" }
```

Response (200):
```json
{
  "columns": ["name", "hire_date"],
  "rows": [["Asha Raman", "2015-03-01"], ["Rahul Menon", "2016-06-15"]],
  "rowCount": 2,
  "truncated": false,
  "durationMs": 3.4
}
```

- `columns` lists the column names in order, even when there are no rows.
  Names can repeat (for example `SELECT 1, 2`).
- Each entry in `rows` is an array in the same order as `columns`.
- Dates and times are returned as text (`2015-03-01`). Postgres `NUMERIC` and
  `BIGINT` values are also text, to avoid losing precision.
- `truncated` is `true` when more than 500 rows matched and only the first 500 are returned.
- `durationMs` is how long the statement took to run.

| Status | Meaning |
|---|---|
| 200 | The query ran |
| 400 | Missing or empty SQL, more than one statement, or an error from Postgres |
| 401 | Missing, invalid or expired token |
| 404 | Workspace doesn't exist, or the caller isn't a member |
| 408 | The query ran longer than `QUERY_TIMEOUT_MS` (default 5000) and was cancelled |

Limits: one statement per request, at most 500 rows, 10,000 characters of SQL.
Queries run inside a read-only transaction with `search_path` set to `sample`.

**Security status:** this is not a full sandbox yet. The server still runs the
query with the application's database role, so a determined user could read
other schemas such as `public.users` or call powerful built-in functions. A
locked-down, read-only database role arrives in Weeks 8-9. Until then, only run
QueryBoard locally or on a private port, and never deploy it or share it publicly.

### Error responses from POST /query/run
Errors come back as JSON with an `error` message. Errors raised by Postgres also
include some extra fields:

```json
{
  "error": "column \"nme\" does not exist",
  "code": "42703",
  "position": 8,
  "hint": "Perhaps you meant to reference the column \"employees.name\"."
}
```

- `code` is the Postgres SQLSTATE error code (for example `42601` syntax error,
  `42P01` unknown table, `25006` write blocked by the read-only transaction).
- `position` is the character offset (counting from 1) in the submitted SQL where
  the problem was found. It is left out when Postgres gives no position.
- `hint` is Postgres's suggestion, when it has one.
- Errors from QueryBoard's own checks (empty SQL, more than one statement) have
  no `code`.
  
## Saved queries
Named SQL snippets stored in a workspace. All routes need a token and
membership in the workspace. Any member can list. Only owners and editors can
create, update or delete, and viewers get `403`.

A saved query looks like this:
```json
{
  "id": "1",
  "workspace_id": "3",
  "created_by": "2",
  "title": "Top earners",
  "sql": "SELECT name, salary FROM employees ORDER BY salary DESC LIMIT 5",
  "created_at": "2027-01-02T10:00:00.000Z",
  "updated_at": "2027-01-02T10:00:00.000Z"
}
```

| Route | What it does | Success |
|---|---|---|
| `GET /workspaces/:id/queries` | List saved queries, most recently changed first | 200 with an array |
| `POST /workspaces/:id/queries` | Save a query. Body: `{ "title", "sql" }` | 201 with the new query |
| `PUT /workspaces/:id/queries/:queryId` | Replace the title and SQL | 200 with the updated query |
| `DELETE /workspaces/:id/queries/:queryId` | Delete a saved query | 204 with no body |

Errors: `400` for a missing or too-long title (1 to 100 characters) or SQL
(required, at most 10,000 characters); `401` for a missing or invalid token;
`403` when a viewer tries to change something; `404` when the workspace or
saved query doesn't exist, when the caller isn't a member, or when the query
belongs to a different workspace.