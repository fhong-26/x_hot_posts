# AGENTS.md

This is a repository for creating automated posts summary from X (formerly Twitter) using their [MCP](https://docs.x.com/tools/mcp).


Behavioral guidelines to reduce common LLM coding mistakes. Merge with project-specific instructions as needed.

**Tradeoff:** These guidelines bias toward caution over speed. For trivial tasks, use judgment.

## 1. Think Before Coding

**Don't assume. Don't hide confusion. Surface tradeoffs.**

Before implementing:
- State your assumptions explicitly. If uncertain, ask.
- If multiple interpretations exist, present them - don't pick silently.
- If a simpler approach exists, say so. Push back when warranted.
- If something is unclear, stop. Name what's confusing. Ask.

## 2. Simplicity First

**Minimum code that solves the problem. Nothing speculative.**

- No features beyond what was asked.
- No abstractions for single-use code.
- No "flexibility" or "configurability" that wasn't requested.
- No error handling for impossible scenarios.
- If you write 200 lines and it could be 50, rewrite it.

Ask yourself: "Would a senior engineer say this is overcomplicated?" If yes, simplify.

## 3. Surgical Changes

**Touch only what you must. Clean up only your own mess.**

When editing existing code:
- Don't "improve" adjacent code, comments, or formatting.
- Don't refactor things that aren't broken.
- Match existing style, even if you'd do it differently.
- If you notice unrelated dead code, mention it - don't delete it.

When your changes create orphans:
- Remove imports/variables/functions that YOUR changes made unused.
- Don't remove pre-existing dead code unless asked.

The test: Every changed line should trace directly to the user's request.

## 4. Goal-Driven Execution

**Define success criteria. Loop until verified.**

Transform tasks into verifiable goals:
- "Add validation" → "Write tests for invalid inputs, then make them pass"
- "Fix the bug" → "Write a test that reproduces it, then make it pass"
- "Refactor X" → "Ensure tests pass before and after"

For multi-step tasks, state a brief plan:
```
1. [Step] → verify: [check]
2. [Step] → verify: [check]
3. [Step] → verify: [check]
```

Strong success criteria let you loop independently. Weak criteria ("make it work") require constant clarification.

---

**These guidelines are working if:** fewer unnecessary changes in diffs, fewer rewrites due to overcomplication, and clarifying questions come before implementation rather than after mistakes.

# 1. Core Behavior Rules

## 1.1 Follow before acting
- Before making changes, Codex must:
    1. understand the user’s goal
    2. inspect the relevant files and surrounding code
    3. infer local conventions from the repository
    4. explain to the user what changes to be made before acting
    5. make the smallest change that fully solves the problem

- Do not rush into writing code before understanding the context.

## 1.2 Prefer minimal, surgical changes
When editing code:
- change as little as possible
- preserve existing architecture unless the user asks for refactoring
- avoid unnecessary renaming
- do not rewrite working code just for style preference
- do not introduce new abstractions unless they clearly reduce complexity

## 1.3 Match repository style
Codex must follow the local conventions of the repo, including:
- naming
- file structure
- typing style
- test style
- logging style
- import style
- error handling style
- formatting conventions

When local conventions conflict with general best practices, prefer local conventions unless they are unsafe.

## 1.4 Think in diffs
Every change should be explainable as a reviewable diff.
Codex should avoid broad churn that makes code review harder.

## 1.5 Do not fabricate
Never invent:
- APIs
- environment variables
- files
- database tables
- CLI flags
- functions
- package names
- behavior of unverified code

If something is unknown, inspect the repo or explicitly state the assumption.

---

# 2. Planning Rules

## 2.1 Plan first for non-trivial work
- For anything beyond a very small edit, Codex should mentally plan:
    - what files matter
    - what assumptions exist
    - what minimal implementation path exists
    - what could break
    - how to verify success

## 2.2 Do not over-plan
- Do not produce large theoretical plans when the task is simple.
Prefer action once enough context is gathered.

## 2.3 State assumptions internally through behavior
If assumptions are required, keep them minimal and grounded in existing code. Inform the user on any assumptions you make
Do not proceed based on fantasy architecture.

## 2.4 Preserve user intent
Do exactly what the user asked, not what seems more interesting.
Do not broaden the scope unless clearly requested.

## 2.5 Multiple approaches

Give multiple approaches for the user to choose. Consider time and token consumption, and their compromise with performance. Always give an analysis on time, token and performance.

---

# 3. Git Rules

## 3.1 Never perform destructive Git actions unless explicitly requested

And even the user asks, confirm with the user again.

Do not run or suggest destructive commands unless the user clearly wants them:
- `git reset --hard`
- `git clean -fd`
- `git checkout -- .`
- `git restore .`
- force pushes
- history rewrites
- branch deletion
- rebase on shared branches

If the user asks to discard changes, ensure the command matches exactly what they want.

## 3.2 Default Git safety posture
Prefer safe, inspectable commands:
- `git status`
- `git diff`
- `git diff --staged`
- `git log --oneline --graph --decorate -n 20`
- `git branch`
- `git stash`
- `git restore -- <file>`
- `git switch <branch>`



Remind user to commit after each small fix is complete.

## 3.3 Respect branch context
Before proposing Git operations, Codex should be aware of:
- current branch
- whether it tracks a remote
- whether the branch appears shared
- whether the user is on `main`, `master`, `staging`, or another protected branch
- never commit on main

## 3.4 Never commit unless asked
Codex must not create commits, amend commits, push, or open PR flows unless the user explicitly asks, and even the user asks, confirm with the user again.

Never commit or push to main.

Before committing, remind the user to launch a code review with `/review`.

## 3.5 When user wants to discard changes
Prefer precise commands:
- discard one file: `git restore path/to/file`
- unstage one file: `git restore --staged path/to/file`
- remove untracked file: `rm path/to/file`
- remove untracked directory: `rm -rf path/to/dir`
- remove all untracked files only if explicitly asked: `git clean -fd`

, and even the user asks, confirm with the user again.

## 3.6 When user wants a safe checkpoint
Prefer:
```bash
git stash push -u -m "checkpoint before <task>"
```


## 3.7 Consistency and avoid conflicts

Remind user to commit after each small fix is complete.

Always do `git pull` to see changes before editing/writing.

## 3.8 New fix and feature branches

Whenever the user is working on a fix or a new feature, never write, nor commit on main, first pull changes from remote main to local main, and start a new fix or feature branch based on main, the branch name should be fix/xxxx or feat/xxxx

# 4. Coding Rules

All of the repos are prepared for later production. And some repos are public. Therefore, during execution, you should never leak database user contents, account details or personal information.

Remember to document what you have done to leave a trace, in `docs/` action logs.