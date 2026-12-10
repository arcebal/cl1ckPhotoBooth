# REQ.md

Required rules and the project roadmap. This file is stack-agnostic: the language
and framework are decided in STARTER.md and saved in BRAIN.md, not here.

## How This File Works
- It activates when STARTER.md finishes the interview (the BUILD step).
- BRAIN.md says WHAT to build. REQ.md says HOW to build it and tracks WHAT IS DONE.
- Part A is the rules. Part B is the roadmap, generated from BRAIN.md and ticked off as we go.

## Rules for the AI
- Read this whole file and BRAIN.md before writing any code.
- Follow Part A in every task. If a rule conflicts with BRAIN.md, tell me, and BRAIN.md wins for project decisions.
- Explain your code in simple terms so I can discuss it confidently.
- Ask me before risky changes (deleting files, changing the structure, adding dependencies).
- Update the roadmap in Part B after every finished task.

---

# PART A: REQUIRED RULES

## A1. Before I Code
1. Read the task fully. Ask questions if anything is unclear.
2. Sketch first: the flow, the data, or the screens (wireframe, ERD, or a list of steps).
3. Break the task into small steps I can finish and test one at a time.

## A2. OOP for Modular Programming (when the project uses objects)
- **Abstraction:** hide complicated logic behind a simple interface. Other code uses it without knowing how it works inside.
- **Encapsulation:** keep data private and expose it only through clear methods.
- **Inheritance:** reuse behavior from a parent class, only for a true "is-a" relationship.
- **Polymorphism:** different classes respond to the same method call in their own way.
- **Composition over inheritance:** combine small objects instead of building deep inheritance chains.

If the project does not use classes, apply the same idea with modules and functions: small parts, clear inputs and outputs, hidden internals.

## A3. SOLID
- **S**ingle responsibility: one class or function does one job.
- **O**pen/closed: add behavior by extending, not by rewriting working code.
- **L**iskov substitution: a child class must work wherever its parent is used.
- **I**nterface segregation: small, focused interfaces beat one giant one.
- **D**ependency inversion: depend on abstractions, not on concrete details.

## A4. Clean Code
- **DRY:** do not repeat the same logic. Put it in one place.
- **KISS:** pick the simplest solution that works.
- **YAGNI:** do not build what is not needed yet.
- Keep functions small and focused.
- Use clear names (`getPatientQueue`, not `data2`).
- Comments explain WHY, not WHAT.
- Follow the style already used in the project.

## A5. UI/UX: Shneiderman's 8 Golden Rules (when the project has a screen)
1. **Strive for consistency:** same terms, colors, layouts, fonts, and action sequences across similar screens.
2. **Enable shortcuts:** guides for beginners, fast paths (shortcuts, macros) for frequent users.
3. **Offer informative feedback:** every action gets a response, subtle for minor actions, clear messages for major ones.
4. **Design dialogs to yield closure:** multi-step tasks have a beginning, middle, and end, finishing with a confirmation ("Saved", order summary).
5. **Prevent errors:** disable invalid buttons, use date pickers instead of free text, give clear recovery steps when errors happen.
6. **Permit easy reversal:** Undo, Redo, Back, and Cancel so users can explore safely.
7. **Keep users in control:** the user starts actions. No surprise pop-ups, auto-play, or sudden layout shifts.
8. **Reduce short-term memory load:** simple screens, auto-fill, visible breadcrumbs, clear labels.

## A6. Git Workflow
- Never work directly on `main`. One branch per task or feature.
- Branch names: `feature/short-name`, `fix/short-name`, `docs/short-name`.
- Commit small and often. One idea per commit.
- Commit messages start with a verb and stay short (`Add login validation`, `Fix queue sorting bug`).
- Pull the latest changes before starting and before merging.
- Team work: pull request plus review before merging. Solo work: still use branches so mistakes are easy to undo.
- Resolve merge conflicts carefully: read both sides, then test before committing.

## A7. Debugging and Testing
- Read the full error message and stack trace first. The file and line number are usually in it.
- Reproduce the bug before fixing it.
- Change one thing at a time, then test again.
- Use logs or a debugger instead of guessing.
- Write basic tests for important logic (calculations, validations, core features).
- Test the unhappy paths too: empty inputs, wrong inputs, missing data.

## A8. Security Basics
- Validate and sanitize all user input, on the server too.
- Never hardcode passwords, API keys, or tokens. Use environment variables (`.env`).
- Add `.env` and other secret or generated files to `.gitignore` BEFORE the first commit.
- Never store plain-text passwords. Use proper hashing.
- Give users only the access they need (least privilege).

## A9. Structure and Documentation
- Separate concerns (UI, logic, and data in different places).
- Group files by feature or by layer, and stay consistent once chosen.
- Keep configuration in config files, not scattered in the code.
- No dead code, unused files, or commented-out blocks left behind.
- README must cover: what it is, how to install, how to run, how to test.
- Keep BRAIN.md updated (Decisions Log, Current Status).

## A10. Definition of Done (a task is done only when all are true)
- It works for the normal case AND the bad-input cases.
- It follows A1 to A9.
- No secrets in the code.
- It is committed with a clear message.
- The roadmap box is ticked and BRAIN.md is updated.
- I can explain how it works.

## A11. Scope Guard
- During the MVP, build ONLY features marked MVP in BRAIN.md.
- If a new idea comes up, add it to "Later" in BRAIN.md. Do not build it now.

---

# PART B: ROADMAP

## How to Use This Roadmap
1. When the BUILD step starts, scan BRAIN.md and replace the "(generated)" lines below with real tasks from BRAIN.md (one task per feature).
2. Show me the finished roadmap, then start Phase 0 right away.
3. Mark `[x]` only when the task meets A10 (Definition of Done). Otherwise keep `[ ]`.
4. Update this file after every task, so RESUME always knows where we stopped.
5. Work top to bottom, one phase at a time. At the end of each phase, give a 3-line summary.
6. Before Phase 3, ask me which "Later" features I want first.

## Phase 0: Setup
- [ ] Create the repo and the working branch
- [ ] Set up `.gitignore` and `.env` before the first commit
- [ ] Create the folder structure (A9)
- [ ] Add a README skeleton

## Phase 1: MVP Build
One task per MVP feature in BRAIN.md, in a sensible build order (data first, then logic, then screens).
- [ ] Accounts: users create an account (user record: name/email, auth via Supabase)
- [ ] Photos: capture 4 shots (camera or upload), solo or duo/group, with filters/effects
- [ ] Duo/group live link: optional link so the other person joins and both appear in one photo
- [ ] Strip: choose strip design, then export PDF/JPEG or print

## Phase 2: Testing and Bug Fixing
- [ ] Test every MVP feature, including bad inputs
- [ ] Log every bug found in the Bug Log below
- [ ] Fix all bugs, then re-test
- [ ] Check the UI against the 8 Golden Rules (if there is a UI)

## Phase 3: Later Features
Taken from "Should have" first, then "Later" in BRAIN.md. Each one is built, tested, and fixed before the next.
- [ ] (generated) Later feature 1
- [ ] (generated) Later feature 2

## Phase 4: Wrap Up
- [ ] Final bug pass
- [ ] No secrets in the code or in Git history
- [ ] README complete
- [ ] BRAIN.md Decisions Log and Current Status up to date
- [ ] I can explain every part of the code

## Bug Log
| # | Bug | Found in | Status |
|---|-----|----------|--------|
| 1 |     |          | Not done |

Status values: `Not done` or `Done`.
