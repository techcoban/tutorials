# shortlink

A tiny URL shortener used across TechOps Mentor tutorials.

| Endpoint | What it does |
|---|---|
| `POST /api/links` `{"url":"https://…"}` | Create a short code → `201 {"code","short","url"}` |
| `GET /<code>` | Redirect (`302`) to the original URL and count the click |
| `GET /api/links/<code>/stats` | Code, URL, clicks, created_at |
| `GET /healthz` | `200 {"ok":true}` when the database answers |

## Configuration (environment variables)

| Variable | Default | |
|---|---|---|
| `PORT` | `3000` | API port |
| `BASE_URL` | `http://localhost:$PORT` | Used to build the `short` link |
| `PGHOST` / `PGUSER` / `PGPASSWORD` / `PGDATABASE` | `db` / `shortlink` / — / `shortlink` | PostgreSQL connection |

The table is created on startup. Run it with Docker: see [lessons/docker/01-containerize-a-real-app](../../lessons/docker/01-containerize-a-real-app).
