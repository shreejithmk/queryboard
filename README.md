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
#    in POSTGRES_PASSWORD and DATABASE_URL
cp .env.example .env

# 2. Start PostgreSQL
docker compose up -d

# 3. Install and migrate the server
cd server
npm install
npm run migrate up

# 4. Start the API (http://localhost:4000)
npm run dev
```

In a second terminal, start the client:
```bash
cd client
npm install
npm run dev
```
The client runs at http://localhost:5173.

### Check that it works
- `GET /health` returns `{"status":"ok"}`
- `GET /health/db` returns the current database time

## Roadmap
- [x] Week 1: Setup
- [ ] Week 2: Authentication
- [ ] Week 3-4: Workspaces, editor, query execution
- [ ] Week 5-7: Real-time collaboration
- [ ] Week 8-9: Security and roles
- [ ] Week 10: Polish and deploy

## Status
Week 1 complete: React client, Express server, PostgreSQL via Docker, and database migrations are set up.