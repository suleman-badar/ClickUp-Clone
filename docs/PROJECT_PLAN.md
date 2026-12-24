# ClickUp Clone — Detailed Project Plan (6 Weeks)

## 1. System Architecture

![ClickUp Clone System Architecture](./docs/architecture.svg)

---

## 2. User Roles & Permissions Matrix (RBAC)

Enforced on **both** backend API middleware (`requireWorkspaceRole(...)`) and frontend UI controls.

| Action / Capability | Owner | Admin | Member | Viewer |
| :--- | :---: | :---: | :---: | :---: |
| Delete Workspace / Change Workspace Settings | ✅ | ❌ | ❌ | ❌ |
| Manage Roles (Promote/Demote Admins) | ✅ | ❌ | ❌ | ❌ |
| Invite / Remove Members (`Member`, `Viewer`) | ✅ | ✅ | ❌ | ❌ |
| Create / Edit / Delete Projects | ✅ | ✅ | ❌ | ❌ |
| View Assigned Projects, Tasks & Dashboard | ✅ | ✅ | ✅ | ✅ |
| Create / Edit Tasks (Status, Priority, Assignee, Due Date) | ✅ | ✅ | ✅ | ❌ |
| Upload / Delete Task Attachments (AWS S3) | ✅ | ✅ | ✅ | ❌ |
| Post Task Comments & Participate in Project Chat | ✅ | ✅ | ✅ | ❌ |

> **Note:** `Viewer` is strictly **read-only** across assigned projects, tasks, and the analytics dashboard.

---

## 3. Detailed Feature Specifications

### 3.1 Authentication & Workspaces
- **Sign-Up / Sign-In / Logout:** Email + password hashed with `bcrypt`; signed JWT stored in secure `HttpOnly` cookies.
- **Workspaces:** Create multiple workspaces, switch active workspace from the sidebar, and view workspace members & roles.
- **Member Invitations:** Owners/Admins generate invite links or invite by email with a pre-selected role (`Admin`, `Member`, or `Viewer`).

### 3.2 Projects & Tasks (Core Engine)
- **Hierarchy:** `Workspace → Project → Task`.
- **Projects:** Name, description, member assignment, and customizable task statuses (default: `To Do`, `In Progress`, `In Review`, `Done`).
- **Tasks:**
  - Fields: `title`, `description`, `status`, `priority` (`Low`, `Medium`, `High`, `Urgent`), `assignee`, `due_date`.
  - **File Attachments (AWS S3):** Backend generates short-lived **S3 Presigned PUT/GET URLs** so files upload and download directly from S3 with file size/type validation.
  - **Task Comments & Mini Activity Feed:** Threaded comments per task plus automatic activity entries (e.g., *"Sara changed status from To Do → In Progress"*).
- **Views:**
  - **Project List View:** Filter by status, priority, assignee, and due date; search by title; quick inline status/priority updates.
  - **My Tasks Page:** Cross-project view of all tasks assigned to the logged-in user, grouped into **Overdue**, **Due Today**, and **Upcoming**.

### 3.3 Analytics Dashboard
- Powered by indexed SQL aggregation queries on **Supabase PostgreSQL**, visualized with **Recharts**:
  - **Tasks by Status** (Donut / Bar chart)
  - **Tasks by Priority** (Bar chart)
  - **Overdue & Due-Soon KPI Cards** (total tasks, completed %, overdue count)
  - **Team Workload** (number of open tasks per workspace member)

### 3.4 Real-Time Project Chat & Notifications (Socket.io)
- **Live Project Chat:** Dedicated real-time chat room per project (`project:<id>`), persisted in PostgreSQL, with online presence indicators. (Accessible to `Owner`, `Admin`, and `Member`; hidden/disabled for `Viewer`.)
- **In-App Notification Bell:** Navbar bell with unread badge and dropdown feed, pushed live via Socket.io (`user:<id>` room) when:
  - A task is assigned to you.
  - Someone comments on a task you created or are assigned to.
  - A deadline reminder fires.

### 3.5 Calendar View
- Displays project or workspace tasks plotted by `due_date` in Month and Week views.
- Clicking a task opens its detail drawer; authorized roles (`Owner`/`Admin`/`Member`) can reschedule due dates directly.

### 3.6 Automated Deadline Reminders (`node-cron`)
- Scheduled `node-cron` worker runs periodically (e.g., every hour) inside the Node.js server:
  - Queries tasks with `status != 'DONE'`, `due_date` within the next 24 hours, and `reminder_sent = false`.
  - Inserts a record into `notifications`, emits a live Socket.io alert to the assignee, and marks `reminder_sent = true` to prevent duplicates.
  - *(Bonus: daily DB query also keeps the Supabase free-tier database active automatically.)*

---

## 4. Database Schema (Supabase PostgreSQL + Prisma)

| Table | Key Columns | Purpose |
| :--- | :--- | :--- |
| `users` | `id`, `name`, `email` (unique), `password_hash`, `avatar_url`, `created_at` | User accounts |
| `workspaces` | `id`, `name`, `slug` (unique), `owner_id`, `created_at` | Top-level team container |
| `workspace_members` | `id`, `workspace_id`, `user_id`, `role` (`OWNER\|ADMIN\|MEMBER\|VIEWER`), `joined_at` | Workspace membership & RBAC |
| `invitations` | `id`, `workspace_id`, `email`, `role`, `token` (unique), `expires_at`, `accepted_at` | Pending member invites |
| `projects` | `id`, `workspace_id`, `name`, `description`, `statuses` (JSON), `created_by`, `created_at` | Projects inside a workspace |
| `project_members` | `project_id`, `user_id` | Controls which projects `Viewer` (and members) can access |
| `tasks` | `id`, `project_id`, `title`, `description`, `status`, `priority`, `assignee_id`, `due_date`, `reminder_sent`, `created_by`, `created_at`, `updated_at` | Core task entity |
| `attachments` | `id`, `task_id`, `file_name`, `file_type`, `file_size`, `s3_key`, `uploaded_by`, `created_at` | S3 attachment metadata |
| `task_comments` | `id`, `task_id`, `author_id`, `content`, `created_at` | Per-task discussion thread |
| `task_activities` | `id`, `task_id`, `actor_id`, `action`, `created_at` | Automatic status/assignee/due-date change log |
| `messages` | `id`, `project_id`, `sender_id`, `content`, `created_at` | Persisted project chat messages |
| `notifications` | `id`, `user_id`, `task_id`, `type`, `message`, `is_read`, `created_at` | In-app notification bell records |

**Key Indexes:**
- `tasks(project_id, status)` — fast List View & Dashboard status aggregation
- `tasks(assignee_id, due_date)` — fast **My Tasks** & workload queries
- `tasks(due_date, reminder_sent)` — fast `node-cron` reminder scans
- `notifications(user_id, is_read, created_at)` — fast unread bell queries

---

## 5. Core API & WebSocket Contract

### REST API Endpoints
- **Auth:** `POST /api/auth/signup`, `POST /api/auth/signin`, `POST /api/auth/signout`, `GET /api/auth/me`
- **Workspaces & Invites:** `GET/POST /api/workspaces`, `PATCH/DELETE /api/workspaces/:id`, `POST /api/workspaces/:id/invites`, `POST /api/invites/:token/accept`, `PATCH/DELETE /api/workspaces/:id/members/:userId`
- **Projects:** `GET/POST /api/workspaces/:id/projects`, `GET/PATCH/DELETE /api/projects/:id`
- **Tasks & My Tasks:** `GET/POST /api/projects/:id/tasks`, `GET/PATCH/DELETE /api/tasks/:id`, `GET /api/workspaces/:id/my-tasks`
- **Comments & Activity:** `GET/POST /api/tasks/:id/comments`, `GET /api/tasks/:id/activities`
- **S3 Attachments:** `POST /api/tasks/:id/attachments/presign`, `POST /api/tasks/:id/attachments`, `DELETE /api/attachments/:id`
- **Dashboard:** `GET /api/workspaces/:id/analytics` (and `?projectId=...`)
- **Chat & Notifications:** `GET /api/projects/:id/messages`, `GET /api/notifications`, `PATCH /api/notifications/:id/read`

### Socket.io Events
- `join:project` / `leave:project` — subscribe to a project chat room (RBAC-checked on JWT handshake)
- `chat:send` → broadcasts `chat:message` to room
- `notification:new` → pushed to `user:<id>` room on assignment, comment, or deadline reminder

---

## 6. 6-Week Execution Roadmap

### Weeks 1–3: Core Platform (Auth, RBAC, Tasks, S3, My Tasks, Comments & Dashboard)

#### Week 1 — Foundation, Auth, RBAC & Workspaces
- [ ] Initialize Next.js (App Router) + TypeScript + Tailwind CSS + shadcn/ui
- [ ] Connect **Supabase PostgreSQL** and write initial Prisma schema + migrations
- [ ] Implement Sign-Up, Sign-In, Logout (JWT HTTP-only cookies + `bcrypt`)
- [ ] Build Workspace CRUD, workspace switcher, member invitations, and RBAC middleware (`Owner`, `Admin`, `Member`, `Viewer`)

#### Week 2 — Projects, Tasks, S3 Uploads & My Tasks
- [ ] Build Project CRUD + project member assignment (enforcing `Viewer` read-only boundaries)
- [ ] Build Task CRUD with Zod validation (status, priority, assignee, due date)
- [ ] Build filterable/sortable **Project List View** and Task Detail Drawer
- [ ] Integrate **AWS S3 Presigned URLs** for secure task file uploads & downloads
- [ ] Build **"My Tasks"** page (grouped by *Overdue*, *Due Today*, *Upcoming*)

#### Week 3 — Comments, Activity Feed & Analytics Dashboard
- [ ] Implement **Task Comments** and automatic **Task Activity Feed** inside the Task Drawer
- [ ] Write SQL aggregation endpoints for the **Analytics Dashboard** (status breakdown, priority breakdown, overdue count, team workload)
- [ ] Build Dashboard UI with **Recharts** + workspace/project filters

---

### Weeks 4–6: Real-Time Collaboration, Calendar, Scheduling, Testing & AWS Launch

#### Week 4 — Real-Time Chat & Notifications (Socket.io)
- [ ] Set up custom Node.js + **Socket.io** server with JWT authentication & RBAC room checks
- [ ] Build **Live Project Chat** UI with persisted message history and online presence
- [ ] Build **In-App Notification Bell** (real-time push on task assignment & new comments + mark-as-read)

#### Week 5 — Calendar View & Automated Deadline Reminders
- [ ] Build **Calendar View** displaying tasks by `due_date` (Month/Week toggle + task drawer)
- [ ] Implement **`node-cron`** deadline reminder worker (24h due-soon check → DB notification + live Socket.io push)
- [ ] Verify deduplication (`reminder_sent`) and edge cases (completed/overdue tasks)

#### Week 6 — Testing, Polish & AWS EC2 Deployment
- [ ] Write automated tests for Auth, RBAC permission boundaries (`Viewer` blocked from mutations), and Task CRUD APIs
- [ ] Create realistic seed script for demo workspaces/projects/tasks
- [ ] Containerize app with `Dockerfile` + `docker-compose.yml` and configure Nginx reverse proxy (including WebSocket upgrade headers for Socket.io)
- [ ] Deploy to **AWS EC2**, configure S3 CORS/IAM least-privilege policy, set AWS Budgets alert, and finalize `README.md`

---

## 7. Tech Stack & AWS Budget Summary

| Service | Usage | Estimated Monthly Cost |
| :--- | :--- | :--- |
| **Next.js + Socket.io + `node-cron`** | Full-stack app, real-time chat & reminders | \$0 |
| **Supabase PostgreSQL + Prisma** | Relational database (Free Tier) | \$0 |
| **AWS S3** | Task file attachments (Presigned URLs) | ~\$0–\$1 / mo |
| **AWS EC2** (`t3.small` or `t4g.small`) | Docker + Nginx production hosting | ~\$12–\$15 / mo |
| **Total** | | **~\$12–\$16 / month** (well within \$160 AWS credits) |

> **Optional Post-MVP Polish (only if time remains after Week 6):** Add a Kanban Board view (`dnd-kit`) on top of the existing task status API.
