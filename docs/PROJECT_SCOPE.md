# Project Scope — ClickUp Clone

## Core Features
- **Authentication & Workspaces:** Sign-Up/Sign-In, workspace creation, member invitations.
- **Projects & Tasks:** Create projects and tasks.
- **Analytics Dashboard:** Overview of task statuses, priorities, overdue item and team workload.
- **Real-Time Collaboration:** Live project chat.
- **Scheduling:** Automated deadline reminders

---

## User Roles (RBAC)
- **Owner:** Full control over workspace settings, members, roles, projects and tasks.
- **Admin:** Manage projects, invite/remove members and oversee all tasks.
- **Member:** Create/edit tasks, update statuses/priorities/due dates, upload files and participate in chat/comments.
- **Viewer:** Read only access to assigned projects, tasks and dashboard

---

## Tech Stack
- **App:** Next.js (TypeScript), Tailwind CSS, shadcn/ui, Socket.io, `node-cron`
- **Database:** PostgreSQL (Supabase) + Prisma ORM
- **Cloud (AWS):** S3 (attachments), EC2 (deployment)

---

## Timeline (6 Weeks)
- **Weeks 1–3:** Auth, RBAC, Workspaces, Projects, Tasks, S3 Uploads, My Tasks, Comments and Dashboard.
- **Weeks 4–6:** Real Time Chat & Notifications, Calendar, Scheduling & Reminders, Testing and AWS EC2 Deployment.
