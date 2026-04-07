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

- Node.js 18
- MongoDB 
- Redis (for the background job queue — optional, degrades gracefully without it)



### Running the server

```bash
# Development (with auto-reload)
npm run dev

# Production
npm start
```

Server starts on `http://localhost:3000` by default.



