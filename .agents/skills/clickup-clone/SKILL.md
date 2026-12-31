---
name: clickup-clone
description: >-
  Project engineering runbook for the ClickUp Clone (Next.js App Router, strict
  TypeScript, npm, Prisma + Supabase PostgreSQL, Zod, Socket.io, node-cron,
  AWS S3 & EC2). Use whenever implementing features, API routes, Prisma schema
  changes, RBAC checks, S3 uploads, Socket.io chat/notifications, node-cron
  reminders, or preparing AWS EC2 deployment in this repository.
---Build a ClickUp-like project management tool where teams can organize work into workspaces, projects, and tasks, with statuses, priorities, assignees, and due dates. Start by defining the project scope (core features, user roles), then move on to development.

# ClickUp Clone — Engineering Runbook

Always operate in **Ponytail `ultra`** mode (question unnecessary complexity first, write the smallest complete change). Read `PROJECT_SCOPE.md` and `PROJECT_PLAN.md` before starting any new milestone.

---

## 1. Adding or Modifying a Backend Feature (4 Layer Express Pattern)

Follow `routes` → `controllers` → `services` → `repositories` inside `backend/src/`:

1. **`routes/*.routes.ts`:** Register endpoints and attach `requireAuth` and `requireWorkspaceRole([...])` middleware only.
2. **`controllers/*.controller.ts`:** Parse and validate `req.body` / `req.params` / `req.query` with **Zod** (throw `AppError(400, ...)` on failure), call the service, set/clear cookies and send JSON responses.
3. **`services/*.service.ts`:** Enforce business and RBAC rules (including `VIEWER` read only and `project_members` checks), trigger `task_activities` / `notifications` side effects and throw `AppError(status, message)`. Never import `prisma` or Express `req`/`res` here.
4. **`repositories/*.repository.ts`:** The sole layer importing `prisma`. Keep `deletedAt: null` filters centralized here and never select `passwordHash`.
5. **Verify:** Run `npm run typecheck`, `npm run build` and a targeted test inside `backend/` confirming `401`, `403` (especially `VIEWER` blocked on mutations), `400` and `200/201`.

---

## 2. Database & Prisma Changes (`backend/prisma/schema.prisma`)

1. Edit `backend/prisma/schema.prisma` keeping the 12 table model lean (soft delete on `User` and `Workspace` only; `updatedAt` on mutable tables).
2. Ensure required indexes exist on hot query paths:
   - `tasks(project_id, status)`
   - `tasks(assignee_id, due_date)`
   - `tasks(due_date, reminder_sent)`
   - `notifications(user_id, is_read, created_at)`
3. Run migration & regenerate client from `backend/`:
   ```powershell
   cd backend
   npx prisma migrate dev --name <short_descriptive_name>
   npx prisma generate
   ```
4. Never commit `.env` or Supabase credentials. Keep `backend/.env.example` and `frontend/.env.example` updated whenever a new env var is added.

---

## 3. Building UI Views & Components

- Use **shadcn/ui + Tailwind CSS** primitives directly—do not build custom wrappers around them.
- **Role-aware UI:** Pass the user's workspace role to views and hide/disable mutation controls (`Edit`, `Delete`, `Upload`, `Comment`, `Chat input`) for `VIEWER`.
- **Keep views aligned to scope:**
  - Week 2: Filterable **Project List View**, Task Detail Drawer, **My Tasks** (*Overdue / Due Today / Upcoming*).
  - Week 3: Task Comments, Mini Activity Feed, **Analytics Dashboard** (`Recharts` backed by SQL aggregations).
  - Week 4: **Live Project Chat** + Navbar **Notification Bell** with unread badge.
  - Week 5: **Calendar View** (tasks by `due_date`).
- Do **not** build Kanban drag-and-drop until all 6-week core milestones are complete.

---

## 4. AWS S3 Presigned Uploads

1. Validate `fileName`, `fileType` (allowlist), and `fileSize` (e.g., max 10 MB) with Zod in `POST /api/tasks/:id/attachments/presign`.
2. Enforce `OWNER | ADMIN | MEMBER` RBAC before issuing a presigned URL.
3. Generate a unique key: `workspaces/<workspaceId>/tasks/<taskId>/<uuid>-<sanitizedFileName>`.
4. Return short-lived Presigned PUT URL (e.g., 60s expiry); browser uploads directly to S3, then confirms metadata via `POST /api/tasks/:id/attachments`.
5. Use short-lived Presigned GET URLs for downloads (keep the S3 bucket private).

---

## 5. Socket.io & `node-cron` Procedures

### Socket.io (Project Chat & Notifications)
- Authenticate every socket connection via the JWT cookie/token during handshake.
- On `join:project`: verify workspace + project membership; block `VIEWER` from `chat:send`.
- Always persist `messages` to PostgreSQL **before** broadcasting `chat:message` to `project:<id>`.
- Join each authenticated user to `user:<id>` for live `notification:new` delivery.

### `node-cron` (Automated Deadline Reminders)
- Run hourly: query tasks where `status != 'DONE'`, `due_date` is within the next 24 hours, and `reminder_sent = false`.
- For each match: create a `notifications` row, emit `notification:new` to `user:<assigneeId>`, and set `reminder_sent = true`.
- Keep the worker idempotent—if it restarts, no duplicate reminders should be sent.

---

## 6. Definition of Done (Every Task / Milestone)

Before replying that a task is complete:
1. Run `npx tsc --noEmit` (must pass with 0 errors).
2. Run a targeted test or assert-based check covering the new non-trivial logic (including RBAC edge cases).
3. Update the matching checkbox(es) in `PROJECT_PLAN.md`.
4. Close your response (Ponytail format) with 1–2 lines naming anything skipped/unchecked and any risk to watch.
