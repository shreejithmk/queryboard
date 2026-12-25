# QueryBoard

Collaborative real-time SQL workspace: write and run SQL together, like Google Docs for queries.

> 🚧 Work in progress: building in public over 10 weeks.

## Planned features
- Real-time shared SQL editor with live cursors (Yjs CRDT)
- Run queries on PostgreSQL and share results
- Saved queries and workspaces with roles
- Sandboxed, read-only query execution

## Tech stack
React · Node.js/Express · PostgreSQL · Yjs · WebSockets · Docker

## Project structure
```
queryboard/
├── client/              # React app (Vite)
├── server/              # Express API
├── db/migrations/       # SQL migrations
├── docs/                # Documentation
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

# 1. Create your environment file, then set the same password
#    in POSTGRES_PASSWORD, DATABASE_URL and TEST_DATABASE_URL,
#    and set JWT_SECRET to a long random string
cp .env.example .env

# 2. Start PostgreSQL and create the test database
docker compose up -d
docker compose exec db psql -U queryboard -d queryboard -c "CREATE DATABASE queryboard_test;"

# 3. Install and migrate the server (dev and test databases)
cd server
npm install
npm run migrate up
npm run migrate up -- -d TEST_DATABASE_URL

# 4. Start the API (http://localhost:4000)
npm run dev
```

### Check that it works
- `GET /health` returns `{"status":"ok"}`
- `GET /health/db` returns the current database time

## Running tests
```bash
cd server
npm test
```
Tests run against the separate `queryboard_test` database.

## API
See [docs/api.md](docs/api.md).

## Roadmap
- [x] Week 1: Setup
- [x] Week 2: Authentication
- [ ] Week 3-4: Workspaces, editor, query execution
- [ ] Week 5-7: Real-time collaboration
- [ ] Week 8-9: Security and roles
- [ ] Week 10: Polish and deploy

## Status
Weeks 1-2 complete: project setup, user registration and login with JWT, protected routes, React login and register pages, and automated auth tests.