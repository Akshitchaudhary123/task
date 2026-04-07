# Task & Workspace Management System

A production-ready REST API for managing collaborative workspaces and tasks. Built with Node.js, Express, and MongoDB.

## What it does

Users can register, create workspaces, invite teammates, assign roles, and track tasks through a defined workflow. Every significant action is logged asynchronously via a background job queue. The API enforces strict authorization so users can only touch resources they're allowed to.

## Tech Stack

- **Runtime**: Node.js
- **Framework**: Express.js
- **Database**: MongoDB with Mongoose
- **Queue**: Bull (Redis-backed background jobs)
- **Auth**: JWT (access + refresh token pair)
- **Validation**: express-validator
- **Logging**: Winston

## Getting Started

### Prerequisites

- Node.js 18+
- MongoDB (local or Atlas)
- Redis (for the background job queue — optional, degrades gracefully without it)

### Installation

```bash
git clone <your-repo-url>
cd task-management-system
npm install
```

Copy the example env file and fill in your values:

```bash
cp .env.example .env
```

Then edit `.env`:

```
PORT=3000
NODE_ENV=development
MONGODB_URI=mongodb://localhost:27017/task_management
JWT_SECRET=some_long_random_string
JWT_EXPIRES_IN=15m
JWT_REFRESH_SECRET=another_long_random_string
JWT_REFRESH_EXPIRES_IN=7d
REDIS_HOST=localhost
REDIS_PORT=6379
BCRYPT_ROUNDS=12
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX=100
```

### Running the server

```bash
# Development (with auto-reload)
npm run dev

# Production
npm start
```

Server starts on `http://localhost:3000` by default.


## Project Structure

```
src/
├── app.js                  # Express app setup and server bootstrap
├── config/
│   ├── database.js         # MongoDB connection
│   └── redis.js            # Redis client singleton
├── models/
│   ├── User.js             # User schema with password hashing
│   ├── Workspace.js        # Workspace with embedded member roles
│   ├── Task.js             # Task with status machine validation
│   └── ActivityLog.js      # Audit trail (TTL: 90 days)
├── routes/
│   ├── index.js            # Route aggregator
│   ├── auth.routes.js      # /api/v1/auth/*
│   ├── workspace.routes.js # /api/v1/workspaces/*
│   └── task.routes.js      # /api/v1/workspaces/:id/tasks/*
├── controllers/
│   ├── authController.js
│   ├── workspaceController.js
│   └── taskController.js
├── business/
│   ├── authService.js      # Auth logic, token management
│   ├── workspaceService.js # Workspace and membership logic
│   └── taskService.js      # Task CRUD, status transitions, stats
├── middlewares/
│   ├── auth.js             # JWT verification
│   ├── workspaceAccess.js  # Workspace membership + role guards
│   ├── validate.js         # express-validator error formatter
│   ├── errorHandler.js     # Centralized error handler
│   └── rateLimiter.js      # Global + auth-specific rate limits
├── jobs/
│   └── activityQueue.js    # Bull queue for async activity logging
└── utils/
    ├── AppError.js         # Custom error class
    ├── response.js         # Standard response helpers
    ├── tokenHelper.js      # JWT sign/verify helpers
    └── logger.js           # Winston logger

```

## API Overview

Base URL: `http://localhost:3000/api/v1`

All protected routes require:

```
Authorization: Bearer <accessToken>
```

### Auth

| Method | Endpoint          | Auth | Description              |
| ------ | ----------------- | ---- | ------------------------ |
| POST   | /auth/register    | No   | Register new user        |
| POST   | /auth/login       | No   | Login, get token pair    |
| POST   | /auth/refresh     | No   | Refresh access token     |
| POST   | /auth/logout      | Yes  | Invalidate refresh token |
| POST   | /auth/logout-all  | Yes  | Invalidate all sessions  |
| GET    | /auth/me          | Yes  | Get current user         |
| PATCH  | /auth/me          | Yes  | Update name              |
| PATCH  | /auth/me/password | Yes  | Change password          |

### Workspaces

| Method | Endpoint                               | Roles        | Description           |
| ------ | -------------------------------------- | ------------ | --------------------- |
| POST   | /workspaces                            | any member   | Create workspace      |
| GET    | /workspaces                            | any member   | List your workspaces  |
| GET    | /workspaces/:id                        | member       | Get workspace details |
| PATCH  | /workspaces/:id                        | owner, admin | Update workspace      |
| DELETE | /workspaces/:id                        | owner        | Archive workspace     |
| POST   | /workspaces/:id/members                | owner, admin | Add member            |
| DELETE | /workspaces/:id/members/:memberId      | owner, admin | Remove member         |
| PATCH  | /workspaces/:id/members/:memberId/role | owner        | Change member role    |
| GET    | /workspaces/:id/activity               | member       | Get activity feed     |

### Tasks

| Method | Endpoint                             | Description             |
| ------ | ------------------------------------ | ----------------------- |
| POST   | /workspaces/:id/tasks                | Create task             |
| GET    | /workspaces/:id/tasks                | List tasks (filterable) |
| GET    | /workspaces/:id/tasks/stats          | Status breakdown counts |
| GET    | /workspaces/:id/tasks/:taskId        | Get task                |
| PATCH  | /workspaces/:id/tasks/:taskId        | Update task fields      |
| PATCH  | /workspaces/:id/tasks/:taskId/status | Change status           |
| DELETE | /workspaces/:id/tasks/:taskId        | Delete task             |

### Task Filters (query params)

- `status` — todo | in_progress | in_review | done | cancelled
- `priority` — low | medium | high | urgent
- `assignedTo` — user ID, or `unassigned`
- `search` — full-text search on title/description
- `dueAfter`, `dueBefore` — ISO date strings
- `sort` — field name, prefix with `-` for descending (e.g. `-createdAt`)
- `page`, `limit` — pagination

### Task Status Machine

Tasks follow a defined transition graph:

```
todo → in_progress → in_review → done
                  ↓
              cancelled
```

Attempting an invalid transition returns a 400. The status update endpoint also accepts an optional `version` field for optimistic concurrency control — if the version doesn't match what's in the database, the server returns 409 so the client knows to refresh first.

## Roles and Permissions

| Action              | viewer | member | admin | owner |
| ------------------- | ------ | ------ | ----- | ----- |
| View workspace      | ✓     | ✓     | ✓    | ✓    |
| Create/update tasks | ✗     | ✓     | ✓    | ✓    |
| Delete own tasks    | ✗     | ✓     | ✓    | ✓    |
| Delete any task     | ✗     | ✗     | ✓    | ✓    |
| Add/remove members  | ✗     | ✗     | ✓    | ✓    |
| Update workspace    | ✗     | ✗     | ✓    | ✓    |
| Change member roles | ✗     | ✗     | ✗    | ✓    |
| Delete workspace    | ✗     | ✗     | ✗    | ✓    |

## Token Strategy

Access tokens expire in 15 minutes. Refresh tokens last 7 days. When a refresh token is used, it's rotated — the old one is invalidated and a new pair is issued. If a refresh token is reused after rotation (which would indicate theft), all sessions for that user are immediately invalidated.

## Activity Logging

All significant actions (logins, workspace changes, task updates, etc.) are queued via Bull and written to MongoDB asynchronously. If Redis is unavailable, the system falls back to writing directly to the database so no events are lost. Logs are automatically purged after 90 days via a TTL index.

## Rate Limiting

- Global: 100 requests per 15 minutes per IP
- Auth endpoints: 20 requests per 15 minutes per IP

## Security Notes

- Passwords are hashed with bcrypt (12 rounds by default)
- JWT secrets should be long random strings — don't reuse them across environments
- Error messages never expose internal details or stack traces in production
- All inputs are validated and sanitized before hitting business logic
- Workspace membership is checked at the middleware level before any business logic runs
