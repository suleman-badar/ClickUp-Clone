# Architecture & Engineering Decision Log

This document records every technical, architectural, schema and scope decision made for the ClickUp Clone project. Each entry captures the chosen option, its real tradeoffs in the context of this application and every alternative considered and why it was dropped.

---

## ADR 01: Relational Database (PostgreSQL) over NoSQL

* **Status:** Accepted
* **Decision:** Use **PostgreSQL** as the primary database.
* **Why in this app:** A project management tool is inherently relational (`Workspaces → Projects → Tasks → Comments / Activities / Attachments / Notifications`) with strict RBAC join tables (`workspace_members`, `project_members`), foreign key delete rules (`Cascade`, `SetNull`, `Restrict`) and SQL aggregations for the Analytics Dashboard (status counts, priority counts, overdue counts and team workload).
* **Tradeoffs of PostgreSQL in this app:**
  * Schema changes require explicit migrations (`prisma migrate dev`), which adds a step compared to schemaless documents.
  * Storing variable per project shapes (like custom statuses) requires either a join table or a `Json` column (handled via `Project.statuses`).
* **Alternatives Considered and Why Dropped:**
  * **MongoDB (NoSQL):** Weak relational integrity for multi tenant RBAC and join heavy queries; aggregating workload, overdue stats and project scoped permissions across collections becomes awkward and error prone.
  * **SQLite:** Single file database with write locking; unsuitable for a multi user hosted web app with concurrent Socket.io chat and cron writes.

---

## ADR 02: Supabase Free Tier for PostgreSQL Hosting

* **Status:** Accepted
* **Decision:** Host PostgreSQL on **Supabase (Free Tier)** strictly as a managed Postgres database (not using Supabase Auth, Storage or Realtime).
* **Why in this app:** Provides 500 MB managed Postgres 17 with a clean dashboard and connection pooler for \$0, saving the \$160 AWS credit budget for services that genuinely need AWS (S3 and EC2).
* **Tradeoffs of Supabase Free Tier in this app:**
  * Free tier projects **auto pause after 7 days of inactivity**, which could break a live evaluation demo if left idle. Mitigation: our hourly `node-cron` reminder job on EC2 keeps the database active automatically.
  * Requires two connection strings (`DATABASE_URL` pooled on port `6543` for runtime and `DIRECT_URL` on port `5432` for Prisma migrations).
  * 500 MB storage cap (plenty for text records since binary attachments go to AWS S3).
* **Alternatives Considered and Why Dropped:**
  * **AWS RDS PostgreSQL:** Costs ~\$12 to \$15 per month after Free Tier; unnecessary spend for an internship clone project when managed Postgres is available for free.
  * **Neon Free Tier:** Great auto wake behavior, though user preferred Supabase's visual dashboard and familiarity.
  * **PostgreSQL inside Docker on EC2:** Zero extra cost and lowest latency, though adds manual backup/persistence management and ties DB lifecycle to EC2 setup (which starts in Week 6).
  * **Render Free Postgres:** Automatically deleted after 30 days on the free tier, which is shorter than our 6 week timeline.

---

## ADR 03: Prisma ORM over Drizzle ORM

* **Status:** Accepted
* **Decision:** Use **Prisma ORM (`@prisma/client` v6)** with `prisma/schema.prisma`.
* **Why in this app:** Fast nested relational reads and writes (creating a workspace with its `OWNER` membership in one query, loading task drawers with assignees, comments, activities and attachments), a single declarative schema file that evaluators can read in one minute and built in migrations plus `prisma studio`.
* **Tradeoffs of Prisma in this app:**
  * No global `camelCase` to `snake_case` naming config, requiring explicit `@map` and `@@map` annotations.
  * Larger runtime footprint than Drizzle (irrelevant on a warm long running AWS EC2 Node server, though noticeable on serverless Edge functions).
  * Complex custom analytics queries occasionally need `$queryRaw` alongside `groupBy`.
* **Alternatives Considered and Why Dropped:**
  * **Drizzle ORM:** Offers automatic `casing: "snake_case"` and lighter serverless bundles, though splits schema and relations across multiple TypeScript files and adds more boilerplate for nested relational queries in a 6 week build.
  * **Raw SQL (`pg`):** Maximum control, though slows down feature delivery and loses automatic TypeScript type safety across 12 tables.

---

## ADR 04: Explicit `@map` / `@@map` for `snake_case` Database Naming

* **Status:** Accepted
* **Decision:** Keep `@map("...")` and `@@map("...")` in `prisma/schema.prisma` so TypeScript uses `camelCase` and PostgreSQL uses `snake_case`.
* **Why in this app:** Keeps PostgreSQL tables and columns idiomatic (`SELECT created_at FROM tasks` without double quotes in Supabase SQL Editor) while keeping TypeScript code idiomatic (`task.createdAt`).
* **Tradeoffs of `@map` in this app:**
  * Adds visual verbosity in `prisma/schema.prisma` and must be remembered whenever adding a new multi word column.
* **Alternatives Considered and Why Dropped:**
  * **Dropping `@map` / `@@map`:** Shorter `schema.prisma`, though forces quoted identifiers (`SELECT "createdAt" FROM "Task"`) in every raw SQL query or Supabase SQL Editor check.

---

## ADR 05: Native PostgreSQL UUIDs for Primary Keys

* **Status:** Accepted
* **Decision:** Use `@id @default(uuid()) @db.Uuid` across all tables (except `ProjectMember`, which uses a composite primary key `@@id([projectId, userId])`).
* **Why in this app:** Prevents sequential ID enumeration in URLs (`/api/workspaces/<uuid>`), uses native 16 byte binary storage in Postgres and validates cleanly with `z.string().uuid()` before hitting the database.
* **Tradeoffs of UUIDs in this app:**
  * Random UUID v4 values are slightly less index locality friendly at millions of rows than monotonic IDs (negligible at internship and small team scale).
  * Longer URLs compared to short integers.
* **Alternatives Considered and Why Dropped:**
  * **Auto increment integers (`Int` / `BigInt`):** Leaks total counts of users, workspaces and tasks and makes ID guessing trivial if an authorization bug ever occurred.
  * **CUID (`cuid()`):** Stored as variable length text (~25 bytes) rather than native 16 byte Postgres `uuid`.

---

## ADR 06: Selective AWS (S3 and EC2) over All AWS Serverless

* **Status:** Accepted
* **Decision:** Use **AWS only where cloud infrastructure genuinely beats Node.js**: **AWS S3** (private file attachments via Presigned URLs) and **AWS EC2** (Docker + Nginx hosting). Keep Auth, WebSockets and Scheduling inside Node.js.
* **Why in this app:** Keeps local development fast, avoids multi service AWS glue code and keeps monthly spend around \$12 to \$16 out of the \$160 AWS credit budget while still demonstrating real cloud architecture.
* **Tradeoffs of Selective AWS in this app:**
  * Single EC2 instance is not auto scaled horizontally out of the box (acceptable for internship evaluation traffic; Socket.io would need a Redis adapter if scaled to multiple instances later).
  * Requires managing a basic `Dockerfile` and Nginx reverse proxy config on EC2.
* **Alternatives Considered and Why Dropped:**
  * **All AWS Serverless (Cognito + API Gateway WebSockets + DynamoDB + EventBridge + SQS + Lambda + Amplify):** Heavy configuration overhead, slow local debugging, vendor lock in and overkill for a solo 6 week project.

---

## ADR 07: 3 Level Hierarchy (`Workspace → Project → Task`)

* **Status:** Accepted
* **Decision:** Model work in 3 clean levels: `Workspace → Project → Task`.
* **Why in this app:** Matches the assignment brief word for word ("organize work into workspaces, projects and tasks, with statuses, priorities, assignees and due dates") and keeps both the database and UI focused on core functionality.
* **Tradeoffs of 3 Levels in this app:**
  * Less granular grouping than full production ClickUp (no intermediate Folders or Subtasks yet). Adding lightweight subtasks later only requires one nullable `parent_task_id` column on `tasks`.
* **Alternatives Considered and Why Dropped:**
  * **Full 6 Level ClickUp Hierarchy (`Workspace → Space → Folder → List → Task → Subtask`):** Adds 2 extra tables, complex sidebar tree state and redundant CRUD screens without improving evaluation of the core requirements.

---

## ADR 08: 4 Role Workspace RBAC with Strictly Read Only `VIEWER`

* **Status:** Accepted
* **Decision:** Enforce 4 workspace roles (`OWNER`, `ADMIN`, `MEMBER`, `VIEWER`) in `workspace_members` plus project level scoping in `project_members`, with `VIEWER` strictly read only (no task edits, no file uploads, no comments and no project chat).
* **Why in this app:** Directly satisfies the assignment's user roles requirement and prevents unauthorized mutations at both the API middleware (`requireWorkspaceRole`) and UI layers.
* **Tradeoffs of This RBAC Model in this app:**
  * Maintaining `project_members` adds an extra join check on project scoped queries for `VIEWER` access.
  * Does not support custom per user permission overrides (fixed 4 role matrix).
* **Alternatives Considered and Why Dropped:**
  * **3 Roles (`Owner`, `Member`, `Viewer`):** Simpler, though misses realistic delegation where an `Admin` manages projects and invites without owning workspace deletion rights.
  * **Allowing `VIEWER` to comment/chat:** Dropped to keep `VIEWER` cleanly and unambiguously read only.

---

## ADR 09: Stateless JWT Cookies (`jose`) and `bcryptjs` for Authentication

* **Status:** Accepted
* **Decision:** Hash passwords with `bcryptjs` (cost 10) and store signed HS256 JWTs (`jose`, 7 day expiry) in `HttpOnly`, `SameSite=Lax` cookies.
* **Why in this app:** Zero extra database tables for sessions, immune to XSS token theft (unlike `localStorage`), pure JavaScript `bcryptjs` avoids native C++ build failures on Windows and Docker Alpine while `jose` works cleanly across Next.js runtimes.
* **Tradeoffs of Stateless JWT and `bcryptjs` in this app:**
  * **No instant server side token revocation:** If a user's account is compromised or they are logged out on another device, an existing JWT stays valid until its 7 day expiry (unless a token blocklist or DB sessions table is added later).
  * `bcryptjs` is slightly slower and less memory hard than `argon2` (acceptable at our scale; cost 10 is still secure against brute force).
* **Alternatives Considered and Why Dropped:**
  * **Database backed sessions (`sessions` table):** Allows instant server side revocation, though adds an extra table and a DB write/read on every session lifecycle event.
  * **Amazon Cognito / Clerk:** External vendor lock in and extra sync complexity for custom PostgreSQL RBAC.
  * **Node native `crypto.scrypt` or `argon2`:** `argon2` requires native compilation (can break on Windows/Alpine); `crypto.scrypt` requires writing custom salt/format serialization helpers compared to `bcryptjs`'s battle tested single call format.

---

## ADR 10: Custom Project Statuses as a `Json` Column (`Project.statuses`)

* **Status:** Accepted
* **Decision:** Store each project's allowed task statuses as a JSON string array on `Project.statuses` (default `["To Do","In Progress","In Review","Done"]`).
* **Why in this app:** Lets every project customize its workflow stages without adding a separate table, join or migration overhead.
* **Tradeoffs of JSON Statuses in this app:**
  * PostgreSQL cannot enforce a foreign key constraint between `Task.status` and `Project.statuses`, so validation must happen in our Zod/API layer.
  * Renaming a status requires updating matching `tasks.status` rows in a transaction.
* **Alternatives Considered and Why Dropped:**
  * **Separate `project_statuses` table:** Stronger relational integrity and easier per status metadata (colors, order), though adds another CRUD surface and join on every task query for minimal gain in our 6 week scope.

---

## ADR 11: Exact Email Match on Workspace Invite Acceptance

* **Status:** Accepted
* **Decision:** Require the signed in user's email to exactly match `invitation.email` when accepting `/api/invites/[token]/accept`.
* **Why in this app:** Prevents leaked or forwarded invite URLs from granting workspace access (especially `ADMIN` or `MEMBER` roles) to an unintended person.
* **Tradeoffs of Exact Email Match in this app:**
  * Slightly stricter UX: if a teammate was invited at `work@company.com` but signed up with `personal@gmail.com`, they must sign up or sign in with the invited email.
* **Alternatives Considered and Why Dropped:**
  * **Open invite link (any signed in user with token can join):** More convenient during demos, though weaker security if a link is accidentally shared in a group chat.

---

## ADR 12: Scope Discipline (Deferring Kanban, AI Bedrock, AWS SES and Recurring Tasks)

* **Status:** Accepted
* **Decision:** Focus the 6 week roadmap strictly on the core brief (`Workspaces`, `Projects`, `Tasks`, `RBAC`, `S3 Uploads`, `My Tasks`, `Comments`, `Activity Feed`, `SQL Analytics Dashboard`, `Socket.io Project Chat & Notifications`, `Calendar View`, `node-cron Deadline Reminders` and `EC2 Deployment`). Defer Kanban drag and drop to post MVP; remove AWS Bedrock AI, AWS SES emails and recurring tasks.
* **Why in this app:** Eliminates scope creep so core reliability, security and evaluation polish come first. Drag and drop Kanban is purely a UI layer on top of the exact same task status API and can be added cleanly after Week 6 if time allows.
* **Tradeoffs of Trimmed Scope in this app:**
  * No email delivery for deadline reminders (reminders are in app via Socket.io and the Notification Bell).
  * No Kanban drag and drop board during the initial 6 weeks (List View and Calendar View cover task management).
* **Alternatives Considered and Why Dropped:**
  * **Building Kanban in Week 2 or 3:** Risks losing days to `dnd-kit` edge cases before core APIs, RBAC and Dashboard work end to end.
  * **Including AI Bedrock and AWS SES:** Adds extra AWS service setup, IAM policies, SES sandbox verification friction and cost without being requested by the assignment brief.

---

## ADR 13: `Socket.io` and `node-cron` on AWS EC2 for Real Time and Scheduling

* **Status:** Accepted
* **Decision:** Run a custom Node.js server hosting Next.js + **Socket.io** (live project chat and notification push) + **`node-cron`** (hourly 24 hour deadline scanner) inside Docker on **AWS EC2**.
* **Why in this app:** Native Node libraries keep real time rooms and scheduled jobs simple, testable locally and free of AWS serverless glue code.
* **Tradeoffs of In Process `Socket.io` and `node-cron` in this app:**
  * Tied to a single running Node process; if scaled horizontally across multiple EC2 instances later, `Socket.io` would need a Redis adapter and `node-cron` would need distributed locking so two servers do not run the same reminder job simultaneously.
  * If the EC2 server is down during a scheduled hour, missed reminders run on the next hourly tick (handled safely by checking `due_date <= now + 24h AND reminder_sent = false`).
* **Alternatives Considered and Why Dropped:**
  * **AWS API Gateway WebSockets + Lambda + DynamoDB:** Serverless scaling, though requires managing connection tables, Lambda cold starts and complex local emulation.
  * **AWS EventBridge Scheduler + SQS + Lambda:** Production grade distributed scheduling, though excessive infrastructure for one hourly deadline scan.

---

## ADR 14: Selective Soft Delete (`User` and `Workspace`) and Audit Timestamps

* **Status:** Accepted
* **Decision:**
  1. Add `deletedAt` (`deleted_at`, indexed) to **`User`** and **`Workspace`** only, plus `deletedById` (`deleted_by` → `users.id`, `onDelete: SetNull`) on **`Workspace`** to record who deleted the workspace.
  2. Add `updatedAt` (`updated_at`) to every mutable business table: `User`, `Workspace`, `WorkspaceMember`, `Project`, `Task` and `TaskComment`.
  3. Keep `Project`, `Task`, `Attachment`, `TaskComment`, join tables and append only tables hard deleted.
* **Why in this app:**
  * `User` cannot be hard deleted without breaking `onDelete: Restrict` audit references (`workspaces.owner_id`, `projects.created_by`, `tasks.created_by`, `attachments.uploaded_by`); soft delete enables clean account deactivation while preserving authorship history.
  * `Workspace` has the highest blast radius in the app; soft deleting with `deletedAt` and `deletedById` prevents accidental permanent loss of an entire team's data and logs who initiated deletion.
  * Hard deleting `Attachment` deletes both the DB row and the S3 object cleanly with no orphaned cloud storage.
* **Tradeoffs of This Soft Delete Design in this app:**
  * Every workspace or user lookup (`getCurrentUser`, `signin`, `requireWorkspaceRole`, `GET /api/workspaces`, `invites/accept`) must filter `deletedAt: null`.
  * Cross workspace queries such as the hourly `node-cron` deadline scanner must filter `project: { workspace: { deletedAt: null } }` so tasks inside a soft deleted workspace never trigger reminders.
  * Standard `@unique` on `User.email` and `Workspace.slug` prevents reusing an email or slug from a soft deleted record unless replaced later with a PostgreSQL partial unique index (`WHERE deleted_at IS NULL`).
* **Alternatives Considered and Why Dropped:**
  * **Soft delete on all 6 core tables (`User`, `Workspace`, `Project`, `Task`, `Attachment`, `TaskComment`):** Rejected because `PROJECT_SCOPE.md` has no Trash/Restore UI, soft deleting `Attachment` creates orphaned S3 files requiring a purge job while filtering `deletedAt: null` across every List View, My Tasks, Calendar and Analytics query adds unnecessary complexity.
  * **Hard delete everywhere:** Rejected because `User` deactivation would fail on `onDelete: Restrict` foreign keys and `Workspace` deletion would leave zero audit trace.

---

## ADR 15: Separate Next.js Frontend (`frontend/`) and Node.js + Express Backend (`backend/`)

* **Status:** Accepted
* **Decision:** Split the repository into two dedicated apps:
  * **`frontend/`:** Next.js (App Router, TypeScript, Tailwind CSS) strictly for UI pages and components (port `3000`). No Prisma client or backend API routes live in `frontend/`.
  * **`backend/`:** Node.js + Express (TypeScript, Prisma, Zod, `Socket.io`, `node-cron`, AWS S3 SDK) owning all REST APIs, database access, RBAC middleware, WebSockets and scheduled jobs (port `4000`), with `backend/prisma/schema.prisma`.
* **Why in this app:** The project already requires a persistent Node.js server for `Socket.io` project chat and `node-cron` deadline reminders. Consolidating REST APIs, WebSockets, Prisma and cron inside one Express backend gives clean separation of concerns without hacking a custom server around Next.js.
* **Tradeoffs of Separate Frontend and Express Backend in this app:**
  * Two `package.json` files and two dev processes (`backend` on `4000`, `frontend` on `3000`).
  * Requires explicit CORS configuration (`origin: FRONTEND_URL`, `credentials: true`) for `HttpOnly` JWT cookies locally, forwarding `Cookie` headers in Next.js Server Components and Nginx reverse proxy path routing (`/api` and `/socket.io` → Express) on AWS EC2.
* **Alternatives Considered and Why Dropped:**
  * **Monolithic Full Stack Next.js (`src/app/api/**/route.ts` + custom `server.ts`):** Zero CORS setup and single `package.json`, though mixes frontend and backend code in `src/app/` and requires wrapping Next.js inside a custom HTTP server for `Socket.io` and `node-cron`.

---

## ADR 16: 4 Layer Backend Architecture (`routes` → `controllers` → `services` → `repositories`)

* **Status:** Accepted
* **Decision:** Structure `backend/src/` into four explicit layers:
  * **`routes/`:** Express route registration and auth/RBAC middleware wiring only.
  * **`controllers/`:** Zod request validation, cookie handling and HTTP JSON responses.
  * **`services/`:** Business rules, password hashing, JWT signing and RBAC checks, throwing typed `AppError` exceptions.
  * **`repositories/`:** The sole layer interacting with Prisma and soft delete (`deletedAt: null`) filters.
* **Why in this app:** Enforces clean separation of concerns between HTTP transport, business logic and database queries, keeps soft delete filters centralized inside repositories and presents a standard enterprise Node/Express layout for internship code reviews.
* **Tradeoffs of 4 Layers in this app:**
  * Four files per feature domain (more boilerplate and thin pass through functions on simple CRUD endpoints compared to calling Prisma directly from services).
* **Alternatives Considered and Why Dropped:**
  * **3 Layer (`routes` → `controllers` → `services` calling Prisma directly):** Less boilerplate, though couples business logic services directly to Prisma queries rather than isolating data access in repositories.
  * **2 Layer (`routes` containing inline handlers):** Fastest to write initially, though harder to read, test and maintain as Weeks 2 to 5 add Projects, Tasks, Comments, S3, Analytics and Socket.io.

---

## ADR 17: Minimal `types/` Directories (`backend/src/types/express.d.ts` and `frontend/src/types/`)

* **Status:** Accepted
* **Decision:**
  * In **`backend/src/types/`**, keep only `express.d.ts` to centralize global `Express.Request` augmentations (`req.user`, `req.membership`). Database types come directly from `@prisma/client` and validation types are inferred from Zod schemas.
  * In **`frontend/src/types/`**, maintain shared API response interfaces (starting with `workspace.ts`) because `frontend/` does not import Prisma and shares response shapes across Server Components and Client Components.
* **Why in this app:** Maintains a single source of truth on the backend (zero hand written model types that drift from `schema.prisma`) while removing scattered `declare global` blocks and duplicated frontend response interfaces.
* **Tradeoffs of Minimal `types/` in this app:**
  * Small service input shapes remain inline in each service file rather than collected in a separate backend DTO directory.
* **Alternatives Considered and Why Dropped:**
  * **Full per domain `types/` folder in `backend/` (`auth.types.ts`, `workspace.types.ts`):** Adds a 5th file per domain and risks duplicating Prisma/Zod definitions without adding type safety.
  * **No `types/` folder at all:** Leaves `declare global` scattered across middleware files and duplicates API response shapes across frontend pages and components.

---

## ADR 18: Project Visibility Scoping (`OWNER`/`ADMIN`/`MEMBER` All Workspace Projects, `VIEWER` Assigned Only)

* **Status:** Accepted
* **Decision:** Inside a workspace, `OWNER`, `ADMIN` and `MEMBER` can view all workspace projects by default, while `VIEWER` can only view projects they are explicitly assigned to in `project_members`. Only `OWNER` and `ADMIN` can create, edit or delete projects and manage `project_members`.
* **Why in this app:** Mirrors real ClickUp's default visibility model (team members see shared workspace projects while external guests/viewers only see explicitly shared projects) without adding an extra `isPrivate` column or forcing admins to manually assign every `MEMBER` to every new project.
* **Tradeoffs of Option A in this app:**
  * Cannot hide a confidential project from regular `MEMBER` users yet (would require adding an `isPrivate` boolean on `Project` later if needed).
* **Alternatives Considered and Why Dropped:**
  * **Strict per project assignment for both `MEMBER` and `VIEWER`:** Adds manual admin overhead on every newly created project for small teams and diverges from ClickUp's default shared workspace behavior.

---

## ADR 19: Uniform `ApiResponse` Envelope (`ApiResponse.ok`, `.created`, `.error`)

* **Status:** Accepted
* **Decision:** Standardize every Express HTTP response (success and error) through `ApiResponse` (`backend/src/lib/response.ts`) returning `{ success, statusCode, message, data?, details? }`, with helper methods `ApiResponse.ok(res, data, message)`, `ApiResponse.created(res, data, message)` and `ApiResponse.error(res, statusCode, message, details)`.
* **Why in this app:** Guarantees one predictable response contract across every controller, auth/RBAC middleware and the global error handler so the Next.js frontend and API consumers always know where status, human readable message, payload (`data`) and validation errors (`details`) live.
* **Tradeoffs of a Uniform Envelope in this app:**
  * Every frontend `fetch` caller must unwrap `body.data` on success and read `body.message` on errors.
  * Slight extra bytes per JSON payload compared to raw objects.
* **Alternatives Considered and Why Dropped:**
  * **Direct JSON payloads + `AppError` only:** Less unwrapping in frontend code, though produces inconsistent shapes between success responses (`{ workspaces }`, `{ ok: true }`) and error responses (`{ error }`).
