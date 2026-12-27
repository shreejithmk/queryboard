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