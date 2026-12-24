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

## 1. Adding or Modifying an API Route

Follow this exact order on every route handler:

1. **Authenticate:** Verify the `HttpOnly` JWT session cookie and load `currentUser`. Return `401` if missing/invalid.
2. **Authorize (RBAC):**
   - Check `workspace_members` for `(workspaceId, currentUser.id)`. Return `403` if not a member.
   - Enforce role matrix:
     - Workspace settings / delete / role changes → `OWNER`
     - Invites / member removal / project CRUD → `OWNER | ADMIN`
     - Task CRUD / S3 uploads / comments / chat → `OWNER | ADMIN | MEMBER`
     - Read assigned projects, tasks, dashboard → `OWNER | ADMIN | MEMBER | VIEWER`
   - For `VIEWER` (and project-scoped routes), also verify `project_members` access.
3. **Validate Input:** Parse `req.json()` / params with a **Zod** schema. Return `400` with clean field errors on failure.
4. **Execute & Side Effects:**
   - Run the minimal Prisma query (select only needed fields; never return `password_hash`).
   - On task status, priority, assignee, or due-date changes, insert a `task_activities` row in the same flow.
   - On task assignment or new comment, insert a `notifications` row and emit `notification:new` to `user:<id>`.
5. **Verify:** Run `npx tsc --noEmit` and a targeted test confirming `401`, `403` (especially `VIEWER` blocked on mutations), `400`, and `200/201`.

---

## 2. Database & Prisma Changes (Supabase PostgreSQL)

1. Edit `prisma/schema.prisma` keeping the 12-table model in `PROJECT_PLAN.md` lean.
2. Ensure required indexes exist on hot query paths:
   - `tasks(project_id, status)`
   - `tasks(assignee_id, due_date)`
   - `tasks(due_date, reminder_sent)`
   - `notifications(user_id, is_read, created_at)`
3. Run migration & regenerate client:
   ```powershell
   npx prisma migrate dev --name <short_descriptive_name>
   npx prisma generate
   ```
4. Never commit `.env` or Supabase credentials. Keep `.env.example` updated whenever a new env var is added.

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
