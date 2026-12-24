# ClickUp Clone — Workspace Rules (Always On)

## 1. Ponytail Mode: `ultra` (Default)
Follow the globally installed `ponytail` skill at **`ultra`** level on every coding task unless the user explicitly says `"stop ponytail"` or `"normal mode"`:
- **Question first:** Before building anything not justified by `PROJECT_SCOPE.md` or the immediate milestone, push back in 1–2 lines and propose the smaller alternative.
- **Smallest complete change:** Reuse existing helpers, Prisma queries, shadcn/ui components, and standard Node/Web APIs. No speculative abstractions, wrappers, or "for later" config.
- **No bloat:** Do not introduce features outside `PROJECT_SCOPE.md` (no AI/Bedrock, no AWS SES, no recurring tasks, no Kanban drag-and-drop until post-MVP).
- **Close every coding reply** with 1–2 lines stating what was skipped or not checked, and any risk the user should know.
- Mark known shortcuts inline as `// shortcut: <limit>, <when to upgrade>`.

## 2. Project Stack & Commands
- **Package Manager:** `npm` (never use `pnpm` or `bun`).
- **App:** Next.js (App Router) + strict TypeScript + Tailwind CSS + shadcn/ui + Zod.
- **Data:** Supabase PostgreSQL + Prisma ORM.
- **Realtime & Scheduling:** Custom Node.js server with `Socket.io` + `node-cron`.
- **Cloud (AWS only where needed):** **AWS S3** (Presigned URLs for task attachments) + **AWS EC2** (Docker + Nginx).

## 3. Non-Negotiable Invariants
1. **RBAC on every endpoint & UI action:**
   - Roles: `OWNER`, `ADMIN`, `MEMBER`, `VIEWER`.
   - `VIEWER` is **strictly read-only** on assigned projects, tasks, and dashboard (blocked from creating/editing/deleting tasks, uploading files, posting comments, and sending project chat).
   - Never rely on UI hiding alone—enforce role & workspace/project membership on every API route and Socket.io event.
2. **Trust-boundary validation:** Validate all API payloads and query params with **Zod** before touching Prisma or AWS S3.
3. **Verification before done:** Run `npx tsc --noEmit` plus at least one targeted test or assertion check for any non-trivial logic (RBAC, auth, S3 presign, analytics SQL, cron reminders) before marking a task complete.
4. **Track progress:** Whenever a milestone item is finished, check off the corresponding box in `PROJECT_PLAN.md`.

## 4. Source of Truth
- Scope & Roles: `PROJECT_SCOPE.md`
- Detailed Plan, Schema, APIs & 6-Week Checklist: `PROJECT_PLAN.md`
- Step-by-step Development Runbooks: `.agents/skills/clickup-clone/SKILL.md`
