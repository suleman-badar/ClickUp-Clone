---
name: decision-log
description: >-
  Enforces user ownership of every meaningful technical, architectural, library,
  schema, security or scope decision and maintains docs/DECISIONS.md in ADR
  format. Use before making any non trivial choice in this repository and after
  every decision the user approves.
---

# Decision Ownership & ADR Logging Workflow

The user must make every meaningful technical decision in this project and understand its tradeoffs before code is written. Never make silent architectural choices.

## 1. When to Pause and Ask First

Before implementing code, stop and ask the user whenever a task involves choosing between real alternatives in any of these areas:

1. **Dependencies & libraries:** Adding an npm package or choosing between libraries (for example calendar library, chart library, rich text editor, S3 SDK helper).
2. **Database & schema:** Adding tables, changing primary keys, choosing column types (`Json` vs join table), delete rules or indexing strategies.
3. **Auth, security & RBAC:** Session lifetime, token storage, role permissions, invite validation, CORS or S3 upload limits.
4. **Architecture & infrastructure:** API design patterns, WebSocket room/event design, cron cadence, Docker/Nginx or AWS configuration.
5. **Scope & UX tradeoffs:** Anything that changes what a user role can do or adds/drops a feature.

Skip asking for trivial local code style details (variable names, small refactors that do not change behavior).

## 2. How to Present a Decision

For each choice, present a concise comparison before coding:

1. **What we need to decide** (one clear sentence).
2. **Recommended option** and **why it fits this app**.
3. **Tradeoffs of the recommended option** (honest downsides in the context of this app's requirements and 6 week timeline).
4. **Alternatives** (1 to 3 realistic options) and **why each would be dropped**.

Wait for the user's answer before writing code that depends on that choice.

## 3. Logging Every Approved Decision in `docs/DECISIONS.md`

Immediately after the user makes a decision, append a new numbered entry (`ADR NN`) to `docs/DECISIONS.md` using this exact structure:

```markdown
## ADR NN: Short Decision Title

* **Status:** Accepted
* **Decision:** What was chosen.
* **Why in this app:** Concrete reason tied to this project's requirements.
* **Tradeoffs of [Chosen Option] in this app:**
  * Real downside or limit in this project's context.
* **Alternatives Considered and Why Dropped:**
  * **Alternative A:** Concrete reason it was dropped.
  * **Alternative B:** Concrete reason it was dropped.
```

If the user reverses an earlier decision later, mark the old ADR `Superseded by ADR NN` instead of deleting it so the full reasoning history stays intact.
