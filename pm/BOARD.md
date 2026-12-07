# Board

## Guidelines
<!-- Owner-only. Agents and the driver never modify this section. -->

## Tasks

### T-001 Survey the repository and propose tasks
- status: proposed
- approved: no
- machine: contti
- review: trust
- purpose: backlog
- branch: task/T-001-survey-the-repository-and-propose-tasks
- model: default
- last-run: 2026-12-07 09:59 · hold · run 1

Goal: Read this repository and propose the next tasks for its board, so the owner can choose what to work on.
Done when: The result block's proposed list has 5 to 15 concrete tasks in priority order. Each is small enough for one unattended session and has a one-line goal that says what is true when it is finished. No files are changed.
Notes: Read-only: do not edit, create or commit any files.
Start with README, CLAUDE.md or AGENTS.md, docs and the code layout. Look for stated plans and next steps, TODO/FIXME comments, missing or failing tests, and half-finished work. Prefer the project's own stated plans over new ideas, and keep each task to one change.
In details, summarise the project's current state in a few sentences and list anything that needs the owner's decision.
Shelved by the producer 2026-12-07: The survey is finished: the repository holds only a licence and the board. Running it again would find the same, and what comes next depends on the owner's answer to Q-1.

Report: The repository is empty apart from an MIT license and the task board. It has no README, code, plans or TODOs, so there is nothing to base a list of next tasks on. Below are provisional setup tasks that fit any project, but the real list needs the owner to say what the project is meant to be.

Current state: the checkout holds only `LICENSE` (MIT, 2026) and `pm/BOARD.md`. The board's Guidelines section is empty. There is no README, CLAUDE.md, AGENTS.md, docs folder, source code, tests or build/check configuration. Git history is one "Initial commit" plus three board commits. The only name for the project is "fuible", and it appears only in the working directory path, not in any file. I searched the tree with Glob; no TODO/FIXME search was needed because there is no code. No files were changed, there was nothing to test, and no checks were run.

Decisions the owner needs to make:
(1) What is "fuible" (its purpose, who uses it, and what the first useful version does)? Every real task depends on this.
(2) Which language, framework and package manager should it use?
(3) Which checks should the driver run (tests, lint, type-check)? None are configured, so agents' work cannot be checked automatically yet.
(4) Should anything go in the board's Guidelines section, such as where preview images belong or commit style?

The proposed list below is a provisional plan for setting up the project. It is not drawn from any plan the project wrote down, because there isn't one. Items 1–2 need an answer to (1). Items 3–6 need an answer to (2). Replace this list once those are answered.

### T-002 Write README from owner brief
- status: proposed
- approved: no
- purpose: backlog

Goal: a README saying what fuible is, its scope and its first milestone, written from a short description the owner provides
Notes: Proposed by the agent working on T-001 (run 1).
Why not now: needs the owner's answer to decision (1); nothing in the repo describes the project

### T-003 Add AGENTS.md conventions
- status: proposed
- approved: no
- purpose: backlog

Goal: one file telling unattended agents how to build, test and lay out work in this repo
Notes: Proposed by the agent working on T-001 (run 1).
Why not now: depends on the stack choice in decision (2)

### T-004 Scaffold the chosen stack
- status: proposed
- approved: no
- purpose: backlog

Goal: a minimal project skeleton for the chosen language that builds and runs a "hello" entry point
Notes: Proposed by the agent working on T-001 (run 1).
Why not now: depends on decision (2)

### T-005 Add a test runner with one passing test
- status: proposed
- approved: no
- purpose: backlog

Goal: running the test command passes with one sample test, so the driver has something real to check
Notes: Proposed by the agent working on T-001 (run 1).
Why not now: needs the scaffold first

### T-006 Add a .gitignore for the stack
- status: proposed
- approved: no
- purpose: backlog

Goal: build output and dependency folders stay out of commits
Notes: Proposed by the agent working on T-001 (run 1).
Why not now: depends on decision (2)

### T-007 Configure driver verification checks
- status: proposed
- approved: no
- purpose: backlog

Goal: the driver runs the project's test (and lint, if chosen) commands on every task branch
Notes: Proposed by the agent working on T-001 (run 1).
Why not now: needs the test runner first and the owner's answer to decision (3)

### T-008 Break the first milestone into feature tasks
- status: proposed
- approved: no
- purpose: backlog

Goal: a new survey turns the README's milestone into 5–15 concrete feature tasks
Notes: Proposed by the agent working on T-001 (run 1).
Why not now: can't be done until the README states what the project should do

