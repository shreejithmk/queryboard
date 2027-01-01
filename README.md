# QueryBoard

Collaborative real-time SQL workspace: write and run SQL together, like Google Docs for queries.

> 🚧 Work in progress: building in public over 10 weeks.

## Screenshots
| Login | Workspaces |
|---|---|
| ![Login page](docs/screenshots/login.png) | ![Workspace list](docs/screenshots/dashboard.png) |

| SQL editor (light) | SQL editor (dark) |
|---|---|
| ![Editor in light mode](docs/screenshots/editor-light.png) | ![Editor in dark mode](docs/screenshots/editor-dark.png) |

## What works today
- Register and log in with hashed passwords and JWT tokens
- Protected routes on both the API and the React app
- Create workspaces, list yours, and open one (members only)
- SQL editor with PostgreSQL highlighting, autocomplete and a dark theme
- Sample `employees` and `orders` data for practice
- Automated tests for the API, run against a separate test database

## Coming next
- Run queries and show results in a table
- Saved queries
- Real-time shared editing with live cursors (Yjs CRDT)
- Sandboxed, read-only query execution and workspace roles

## Tech stack
React · Node.js/Express · PostgreSQL · CodeMirror · Yjs · WebSockets · Docker

## Project structure
```
queryboard/
├── client/              # React app (Vite)
├── server/
│   ├── src/             # Express API (routes, middleware, db)
│   ├── scripts/         # Seed script
│   └── test/            # API tests
├── db/
│   ├── migrations/      # SQL migrations
│   └── seeds/           # Sample data
├── docs/                # API docs, sample data docs, screenshots
├── docker-compose.yml   # PostgreSQL container
└── .env.example         # Environment variable template
```

## Getting started

### Prerequisites
- Node.js 20 or higher
- Docker and Docker Compose

### Setup
```bash
git clone https://github.com/shreejithmk/queryboard.git
cd queryboard

# 1. Create your environment file, then edit it:
#    - use the same password in POSTGRES_PASSWORD, DATABASE_URL and TEST_DATABASE_URL
#    - set JWT_SECRET to a long random string (see below)
cp .env.example .env

# 2. Start PostgreSQL and create the test database
docker compose up -d
docker compose exec db psql -U queryboard -d queryboard -c "CREATE DATABASE queryboard_test;"

# 3. Install, migrate and seed the server
cd server
npm install
npm run migrate up
npm run migrate up -- -d TEST_DATABASE_URL
npm run seed

# 4. Start the API (http://localhost:4000)
npm run dev
```

In a second terminal, start the client:
```bash
cd client
npm install
npm run dev
```
The client runs at http://localhost:5173 and forwards `/api` requests to the API.

Generate a value for `JWT_SECRET` with:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Check that it works
- `GET /health` returns `{"status":"ok"}`
- `GET /health/db` returns the current database time
- Open the client, register, log in, create a workspace and open it

## Running tests
```bash
cd server
npm test
```
Tests run against the separate `queryboard_test` database.

## Documentation
- [API reference](docs/api.md)
- [Sample data](docs/sample-data.md)

## Roadmap
- [x] Week 1: Setup
- [x] Week 2: Authentication
- [x] Week 3: Workspaces and editor
- [ ] Week 4: Query execution and saved queries
- [ ] Week 5-7: Real-time collaboration
- [ ] Week 8-9: Security and roles
- [ ] Week 10: Polish and deploy

## License
MIT