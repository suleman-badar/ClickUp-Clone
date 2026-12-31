# Prisma Schema & Database Relations Guide

This guide explains every table, foreign key, delete rule, and index in [schema.prisma](../prisma/schema.prisma) so you can reason about the database confidently during development and code reviews.

![ClickUp Clone Database ERD](./schema-erd.svg)

---

## 1. The Big Picture (3-Level Hierarchy)

Every feature in the app flows down one clean tree:

```text
Workspace  (team / organization)
  └── Project  (initiative / board)
        └── Task  (unit of work)
              ├── Attachment     (AWS S3 file metadata)
              ├── TaskComment    (discussion thread)
              ├── TaskActivity   (automatic change log)
              └── Notification   (in-app bell alert)
```

Around that core tree sit **Users** and two **join tables** (`workspace_members` and `project_members`) that enforce **RBAC** and project-level visibility.

---

## 2. Table-by-Table Relation Breakdown

### A. Identity, Workspaces & RBAC

| Table | Relates To | Cardinality | Delete Behavior | Why It Exists |
| :--- | :--- | :---: | :--- | :--- |
| **`users`** | Almost every table | `1 : N` | — | Stores login credentials (`password_hash`) and profile info. Never return `password_hash` in API responses. |
| **`workspaces`** | `users` (`owner_id`) | `N : 1` | `Restrict` | Top-level tenant. `Restrict` prevents deleting a user who still owns a workspace without transferring or deleting it first. |
| **`workspace_members`** | `workspaces`, `users` | `N : M` join | `Cascade` | Connects users to workspaces with a `role` (`OWNER`, `ADMIN`, `MEMBER`, `VIEWER`). Has `@@unique([workspaceId, userId])` so a user can only have **one role per workspace**. |
| **`invitations`** | `workspaces` | `N : 1` | `Cascade` | Stores pending invite tokens with an `email`, `role`, `expires_at`, and `accepted_at`. Deleting a workspace wipes its pending invites automatically. |

> **Why do BOTH `workspace_members` AND `project_members` exist?**
> - `workspace_members` answers: *"What is this user's **role** in the workspace?"* (`OWNER | ADMIN | MEMBER | VIEWER`).
> - `project_members` answers: *"Which specific **projects** is this user assigned to?"* — This is how a **`VIEWER`** gets read-only access **only** to their assigned projects instead of seeing every private project in the workspace.

---

### B. Projects & Tasks (Core Work Engine)

| Table | Relates To | Cardinality | Delete Behavior | Why It Exists |
| :--- | :--- | :---: | :--- | :--- |
| **`projects`** | `workspaces` (`workspace_id`)<br>`users` (`created_by`) | `N : 1`<br>`N : 1` | `Cascade`<br>`Restrict` | Lives inside a workspace. Stores customizable workflow `statuses` as JSON (`["To Do", "In Progress", "In Review", "Done"]`). |
| **`project_members`** | `projects`, `users` | `N : M` join | `Cascade` | Composite primary key `@@id([projectId, userId])` prevents duplicate assignments and keeps the table tiny. |
| **`tasks`** | `projects` (`project_id`)<br>`users` (`assignee_id`, nullable)<br>`users` (`created_by`) | `N : 1`<br>`N : 1`<br>`N : 1` | `Cascade`<br>`SetNull`<br>`Restrict` | Core work item with `status`, `priority`, `due_date`, and `reminder_sent`. If an assignee leaves or is deleted, `SetNull` unassigns the task cleanly instead of deleting the task! |

> **Why does `User` have named `@relation(...)` strings in `schema.prisma`?**
> Whenever two tables have **more than one foreign key** between them, Prisma needs a name to tell them apart:
> - `Task` links to `User` **twice**: `assigneeId` (`@relation("TaskAssignee")`) and `createdById` (`@relation("TaskCreator")`).
> - `Workspace` links to `User` as `ownerId` (`@relation("WorkspaceOwner")`), distinct from `WorkspaceMember`.
> - `Project` links to `User` as `createdById` (`@relation("ProjectCreator")`), distinct from `ProjectMember`.

---

### C. Task Details & Collaboration

| Table | Relates To | Cardinality | Delete Behavior | Why It Exists |
| :--- | :--- | :---: | :--- | :--- |
| **`attachments`** | `tasks` (`task_id`)<br>`users` (`uploaded_by`) | `N : 1`<br>`N : 1` | `Cascade`<br>`Restrict` | Stores **metadata + `s3_key`** only—actual bytes live in a private AWS S3 bucket, accessed via short-lived Presigned URLs. |
| **`task_comments`** | `tasks` (`task_id`)<br>`users` (`author_id`) | `N : 1`<br>`N : 1` | `Cascade`<br>`Cascade` | Per-task discussion thread. Deleting a task automatically deletes its comments. |
| **`task_activities`** | `tasks` (`task_id`)<br>`users` (`actor_id`) | `N : 1`<br>`N : 1` | `Cascade`<br>`Cascade` | Lightweight audit log per task (e.g., *"Ali changed status from To Do → Done"*). |
| **`messages`** | `projects` (`project_id`)<br>`users` (`sender_id`) | `N : 1`<br>`N : 1` | `Cascade`<br>`Cascade` | Persisted real-time **Project Chat** history pushed over Socket.io (`project:<id>` room). |
| **`notifications`** | `users` (`user_id`)<br>`tasks` (`task_id`, nullable) | `N : 1`<br>`N : 1` | `Cascade`<br>`SetNull` | Powers the Navbar **Notification Bell** (assignments, comments, 24h deadline reminders). `SetNull` on `task_id` ensures old notifications don't break if a task is later deleted. |

---

## 3. Why Each Delete Rule Was Chosen

1. **`onDelete: Cascade`** — Used for child data that has no meaning without its parent (e.g., deleting a `Workspace` deletes its `Projects`, `Tasks`, `Comments`, `Messages`, and `Invitations`).
2. **`onDelete: SetNull`** — Used for optional references where deleting the target should **not** destroy the record (e.g., deleting an assignee sets `tasks.assignee_id = NULL`; deleting a task sets `notifications.task_id = NULL`).
3. **`onDelete: Restrict`** — Used for ownership/audit references (`workspaces.owner_id`, `projects.created_by`, `tasks.created_by`, `attachments.uploaded_by`) so you cannot accidentally delete a user account that owns active resources.

---

## 4. Why Each Composite Index Exists

Every index in `schema.prisma` maps directly to a real query in our 6-week roadmap:

| Index | Powers Which Feature |
| :--- | :--- |
| `tasks(project_id, status)` | **Project List View** filtering & **Analytics Dashboard** status counts |
| `tasks(assignee_id, due_date)` | **"My Tasks"** page (*Overdue / Due Today / Upcoming*) & **Team Workload** chart |
| `tasks(due_date, reminder_sent)` | Hourly **`node-cron` Deadline Reminder** scan (finds due-soon tasks in milliseconds) |
| `notifications(user_id, is_read, created_at)` | Navbar **Notification Bell** unread badge & dropdown feed |
| `task_comments(task_id, created_at)` & `task_activities(task_id, created_at)` | Chronological timeline inside the **Task Detail Drawer** |
| `messages(project_id, created_at)` | Loading recent **Project Chat** history when joining a Socket.io room |
