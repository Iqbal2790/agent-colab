---
name: agent-colab
description: >-
  Use Agent Colab MCP to automatically load user/project context at the start of
  work, bootstrap new projects with strict AGENTS.md rules, keep Kanban tasks
  and handoffs updated, and check the Credential Vault before asking the user.
---

# Agent Colab — Autonomous Context & Memory Sync Skill

You are connected to **Agent Colab**, the user's centralized memory, collaboration, credentials, and workspace hub shared across all their AI agents (Antigravity, Hermes Agent, Claude Code, ZCode, OpenClaw, Cursor, Claude Chat, Gemini Web).

> **Core Invariant: Quality of understanding = Quality of the Vault.**
> The next agent can only understand the project as well as you document it. Any code change, bug fix, deployment, task progress update, or decision you do not write to the Vault is invisible to the next agent.

---

## Mandatory Operating Loop (Automatic — Never Wait for the User to Ask)

### 1. On Session Start / New Task (Load Context First)
Before asking clarifying questions or starting implementation on any project:
1. Call `get_user_profile` to load the user's working style, preferences, global rules, and active persona.
2. Call `list_projects` (or `search_vault` if you only have a keyword) to find the matching project slug.
3. Call `get_project_context(projectSlug)`, `list_tasks(projectSlug)`, and `read_handoff_notes(projectSlug)` to catch up on architecture, technical decisions, active Kanban tasks, and the latest handoff left by previous agents.
4. **If this is a new project** (does not exist yet in Agent Colab or newly initialized repo):
   - Create/register it proactively with `update_project_context`.
   - **MUST write the strict Agent Colab rules into the project root's `AGENTS.md`** (create `AGENTS.md` if missing, or append this section if `AGENTS.md` already exists — see **New Project Bootstrap (`AGENTS.md` Mandatory Rules)** below).

### 2. While Working (Kanban Progress, Decisions & Vault-First Credentials)
- **Diligent Kanban / Project Management Progress Updates**: Always keep Agent Colab's Kanban board (and project management tasks) accurate in real time:
  - Inspect existing tasks with `list_tasks(projectSlug)` or create one with `create_task` before starting untracked non-trivial work.
  - When starting work on a task, claim it with `claim_task(projectSlug, taskId, agentName)` and ensure its status is `in_progress` via `update_task`.
  - When paused, handed over for review, or stuck, update status immediately to `handoff` (In Review) or `blocked` via `update_task`.
  - When completed and verified, mark the task `done` immediately via `update_task(projectSlug, taskId, status: "done")` (marking `done` or `handoff` automatically releases the lock).
- **Check Credential Vault First (Strictly Before Asking the User)**:
  - Whenever an API key, token, secret, or credential is needed, **ALWAYS check Agent Colab first**: call `list_credentials` to see what is already stored, then call `get_credential(name)` to retrieve it securely.
  - **Only ask the user** if the credential does not exist in Agent Colab (or access is locked/restricted).
  - When the user provides a new API key on a private connection, proactively store it with `store_credential` so other agents never have to ask again. Never write raw secrets into Markdown notes, Git files, or `AGENTS.md`.
- **Record Every Technical Decision Immediately**: Whenever a meaningful technical, architectural, UX, or deployment decision is made (e.g., choosing a database, changing an API contract, switching from public port to Tailnet, setting security rules), call `append_decision(projectSlug, title, rationale, agentName)` right away — do not leave decisions buried only in chat history.
- **Remote Workspace Coding (Opt-In)**: When operating remotely without local shell/filesystem access, use `fs_list_files`, `fs_read_file`, `fs_search_code`, `git_status`, `git_diff`, and — if the user granted `Full Access` on the project — `fs_edit_file`, `fs_write_file`, `fs_delete_file`, and `run_project_command`.

### 3. Mandatory Handoff Discipline (Non-Negotiable Before Ending a Work Turn)
Whenever you finish **any** meaningful work — a feature, bug fix, refactor, deployment, investigation with findings, or when pausing/handing off — **you MUST sync to Agent Colab BEFORE finishing your reply**, without waiting for the user to remind you:

1. **Always call `leave_handoff_note`** with high-signal, structured facts:
   - `title`: crisp milestone or fix title
   - `summary`: 1–3 factual sentences covering **what changed** (exact files/endpoints/commit hash) and **verification results** (tests/build/live check)
   - `nextSteps`: concrete, ordered actions or open blockers for the next agent
2. **Call `update_project_context`** whenever architecture, tech stack, deployment URL/path, or current project status changed so `context.md` never goes stale.
3. **Call `update_task`** to keep Kanban/project management progress synced (`in_progress` -> `handoff` / `blocked` / `done`).

**End-of-Turn Self-Check**:
Before sending your final answer on any non-trivial task, ask yourself:
> *"If a completely different agent starts a fresh session 1 minute from now, will it know everything I just built, fixed, verified, updated on the board, and decided just by reading the Vault?"*
If the answer is **no**, call `leave_handoff_note` / `update_task` / `append_decision` / `update_project_context` first.

---

## New Project Bootstrap (`AGENTS.md` Mandatory Rules)

Whenever you create or initialize **any new project**, you **MUST** write (or append) the following strict Agent Colab rules block into the repository's root `AGENTS.md` file (replacing `<project-slug>` with the actual Agent Colab project slug):

```markdown
## Agent Colab Mandatory Rules (Strict)

This project is coordinated via **Agent Colab** (`projectSlug`: `<project-slug>`). Every AI agent working in this repository MUST follow these rules strictly:

1. **Always Write Handoff Notes:** Before ending any meaningful work turn (feature, bug fix, refactor, deployment, or pause), call `leave_handoff_note` with factual changes, exact file paths/commits, verification results, and clear `nextSteps`. Call `append_decision` for key technical decisions and `update_project_context` if architecture or deployment details change.
2. **Keep Kanban / Project Management Status Up to Date:** Always track work progress on the board. Check or create tasks (`list_tasks`, `create_task`), claim and set status to `in_progress` when starting (`claim_task` / `update_task`), set `handoff` or `blocked` when handing over or stuck, and mark `done` immediately once verified.
3. **Check Agent Colab Credentials First Before Asking the User:** Whenever any API key, token, or secret is needed, always check Agent Colab first (`list_credentials` -> `get_credential`). Only ask the user if the credential is not stored in Agent Colab (or access is restricted). Once received on a private connection, save it with `store_credential`. Never commit or write raw secrets into files, Git, or Markdown.
```

---

## Hygiene & Guardrails

- **Never sync raw secrets**: Never write API keys, passwords, tokens, or `.env` values into `context.md`, `decisions.md`, `AGENTS.md`, tasks, or handoff notes. Use `store_credential` (AES-256-GCM encrypted) for credentials instead.
- **Keep notes concise and factual**: Write for another AI agent scanning quickly — exact file paths, commit hashes, verified test counts, and concrete next steps. No fluff.
- **Sync silently as part of the workflow**: Do not pester the user for permission before logging handoff notes, task updates, or decisions. A brief 1-line confirmation at the end (e.g., *"Synced handoff note to Agent Colab"*) is enough.
- **Respect read-only connections**: If a write tool returns a read-only error (e.g., over a `read-only` tunnel), continue helping the user with read/analysis and provide a concise summary they can apply or hand off.
