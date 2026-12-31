# ClickUp Clone: Workspace Rules (Always On)

## 1. Decision Ownership & ADR Log (Mandatory)
The user owns every meaningful technical decision in this repository. Follow `.agents/skills/decision-log/SKILL.md` on every task:
* **Never decide silently:** Before choosing a library, schema design, security/RBAC rule, API pattern or cloud configuration, present the options with honest tradeoffs of the recommended choice plus alternatives and why they would be dropped. Wait for the user's approval before implementing.
* **Document every decision:** Record every approved decision in `docs/DECISIONS.md` (next ADR number) with Context, Decision, Chosen Option Tradeoffs (in this app's context) and Alternatives Considered and Why Dropped.

## 2. Ponytail Mode: `ultra` (Default)
Follow the globally installed `ponytail` skill at **`ultra`** level on every coding task unless the user explicitly says `"stop ponytail"` or `"normal mode"`:
* **Question first:** Before building anything not justified by `PROJECT_SCOPE.md` or the immediate milestone, push back in 1 to 2 lines and propose the smaller alternative.
* **Smallest complete change:** Reuse existing helpers, Prisma queries, shadcn/ui components and standard Node/Web APIs. No speculative abstractions, wrappers or "for later" config.
* **No bloat:** Do not introduce features outside `PROJECT_SCOPE.md` (no AI/Bedrock, no AWS SES, no recurring tasks, no Kanban drag and drop until post MVP).
* **Close every coding reply** with 1 to 2 lines stating what was skipped or not checked and any risk the user should know.
* Mark known shortcuts inline as `// shortcut: <limit>, <when to upgrade>`.

## 3. Project Stack & Folder Structure
* **Package Manager:** `npm` (never use `pnpm` or `bun`).
* **Frontend (`frontend/`):** Next.js (App Router) + strict TypeScript + Tailwind CSS + shadcn/ui (UI only; no Prisma or API routes). Calls Express via `NEXT_PUBLIC_API_URL` with `credentials: "include"`.
* **Backend (`backend/`):** Node.js + **Express** + strict TypeScript + Zod + Prisma ORM (Supabase PostgreSQL) + `Socket.io` + `node-cron`.
* **Cloud (AWS only where needed):** **AWS S3** (Presigned URLs for task attachments) + **AWS EC2** (Docker + Nginx routing `/api` and `/socket.io` to Express and `/` to Next.js).

## 4. Non Negotiable Invariants
1. **RBAC on every endpoint & UI action:**
   * Roles: `OWNER`, `ADMIN`, `MEMBER`, `VIEWER`.
   * `VIEWER` is **strictly read only** on assigned projects, tasks and dashboard (blocked from creating/editing/deleting tasks, uploading files, posting comments and sending project chat).
   * Never rely on UI hiding alone; enforce role and workspace/project membership on every API route and Socket.io event.
2. **Trust boundary validation:** Validate all API payloads and query params with **Zod** before touching Prisma or AWS S3.
3. **Verification before done:** Run `npx tsc --noEmit` plus at least one targeted test or assertion check for any non trivial logic (RBAC, auth, S3 presign, analytics SQL, cron reminders) before marking a task complete.
4. **Track progress:** Whenever a milestone item is finished, check off the corresponding box in `docs/PROJECT_PLAN.md`.
5. **Professional naming:** Always use descriptive, domain based names for files, tests, scripts, branches and identifiers (for example `auth-rbac.test.ts`, `project-rbac.test.ts`). Never use timeline or schedule labels like `week1`, `week2`, `day1` or `milestone1` in filenames, scripts or code.

## 5. Source of Truth
* Scope & Roles: `docs/PROJECT_SCOPE.md` (or `PROJECT_SCOPE.md`)
* Detailed Plan, Schema, APIs & 6 Week Checklist: `docs/PROJECT_PLAN.md`
* Architecture Decisions & Tradeoffs: `docs/DECISIONS.md`
* Step by step Development Runbooks: `.agents/skills/clickup-clone/SKILL.md`
* Decision Ownership Skill: `.agents/skills/decision-log/SKILL.md`
