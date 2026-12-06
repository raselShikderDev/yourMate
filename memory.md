# yourmate Memory

This file contains persistent context about the yourmate project for cross-session recall.

## Project Overview

- **Name**: yourmate (also referred to as yourMate)
- **Type**: Bun monorepo e-commerce application
- **Backend**: Express 5, TypeScript, Prisma ORM, PostgreSQL 16, Redis
- **Frontend**: Next.js App Router, React 19, TypeScript, Tailwind CSS, shadcn/ui, Redux Toolkit
- **Monorepo Structure**: `yourCommerce/Backend/` and `yourCommerce/Frontend/`

## Key Decisions

- Technology stack is fixed (see Architecture-and-Delivery-Plan.md)
- No second ORM, query library, or state library allowed
- Bun is the intended runtime, not just installer
- Redux Toolkit + createAsyncThunk for state (no RTK Query)
- Axios for HTTP communication

## Active Tasks

- Setting up minimum viable backend and frontend configurations
- Creating .claude settings and memory files
- Configuring GitHub repository access

## Files Created

- `memory.md` - This file
- `.claude/settings.json` - Claude Code settings
- `.env.example` files (root, Backend, Frontend)
- `BUILD_LOG.md` - Track creation progress

## Project Structure & Execution

The project uses Bun Workspaces. Core commands are mapped in the root `package.json`:
- **Development**: `bun run dev:backend` and `bun run dev:frontend`
- **Infrastructure**: `bun run docker:up` / `bun run docker:down`
- **Testing**: `bun run test` (executes backend tests)
- **Build**: `bun run build:backend` and `bun run build:frontend`

Backend entry point: `Backend/src/server.ts`
Frontend entry point: `Frontend` (Next.js App Router)

## Notes

- Project docs located in `docs/` directory
- Full architecture in `docs/YourMate-Architecture-and-Delivery Plan.md`
- Full generated code in `docs/yourMate E-Commerce App.md`
- GitHub access should be limited to this repo only
