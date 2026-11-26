# Git Workflow

> **Project:** Hisaab — *Every rupee, accounted for.*
> **Document status:** Phase 0 — Draft for supervisor review

---

## 1. Repository

| Item | Value |
|---|---|
| Name | `penny-pilot` (`Hadia1792004/penny-pilot`) — renamed from `hisaab-expense-tracker`; GitHub redirects the old name, which must not be reused for a new repository |
| Description | Offline-first personal expense tracker for Android, built with React Native, Expo, TypeScript and SQLite. |
| Topics (tags) | `react-native`, `expo`, `typescript`, `sqlite`, `android`, `expense-tracker`, `personal-finance` |
| Default branch | `main` |
| Visibility | Private during development (supervisor added as collaborator), or public if the supervisor prefers — **to be confirmed with the supervisor** |
| Licence | None until confirmed with the supervisor/university (university projects sometimes have ownership rules) |

## 2. Branching strategy

A simple, phase-based model suitable for one developer:

| Branch | Purpose | Rules |
|---|---|---|
| `main` | Always working, reviewed code and documentation | No direct commits after Phase 0, except small documentation fixes |
| `phase-N/<name>` | All work for one phase, e.g. `phase-3/database-transactions` | Created from `main`; merged back through a pull request when the phase's Definition of Done is met |
| `fix/<short-name>` | Bug fixes found after a phase was merged | Merged through a pull request |
| `chore/<short-name>` | Tooling, dependency or SDK upgrades, e.g. `chore/upgrade-sdk-59` | Merged through a pull request after full regression testing |

```mermaid
gitGraph
    commit id: "docs: phase 0"
    branch phase-1/setup
    commit id: "chore: init expo"
    commit id: "feat: tabs"
    checkout main
    merge phase-1/setup tag: "phase-1-complete"
    branch phase-2/design-system
    commit id: "feat: tokens"
    commit id: "feat: components"
    checkout main
    merge phase-2/design-system tag: "phase-2-complete"
```

## 3. Commit messages

Commit messages follow the [Conventional Commits](https://www.conventionalcommits.org/) format:

```
<type>(<optional scope>): <short summary in present tense>

<optional body: what and why>
```

| Type | Use for | Example |
|---|---|---|
| `feat` | New feature | `feat(transactions): add edit and delete` |
| `fix` | Bug fix | `fix(budgets): use integer threshold for warning status` |
| `docs` | Documentation only | `docs: update database design for budget history` |
| `test` | Adding or changing tests | `test(db): add migration rollback test` |
| `refactor` | Code change without behaviour change | `refactor(money): extract parse helper` |
| `style` | Formatting only | `style: apply prettier` |
| `chore` | Tooling, configuration, dependencies | `chore: add jest-expo` |
| `release` | Version release | `release: v1.0.0` |

Guidelines:
- One logical change per commit; commit at least at the end of each working session.
- Summary ≤ 72 characters, no full stop.
- Never commit failing type checks or tests to `main`.
- Commits that include AI-assisted code are still reviewed and understood by the student before committing.

## 4. Milestones and tags

| Tag | When |
|---|---|
| `phase-0-approved` | Supervisor approves the documentation |
| `phase-1-complete` … `phase-9-complete` | Phase acceptance criteria met and merged |
| `v1.0.0` | Final release (Phase 10, D-98) |

Each phase pull request includes: summary, requirement IDs covered, test results (actual), screenshots for UI changes, libraries added with verification notes.

## 5. Security rules

- Never commit passwords, API keys, keystores, or certificates. `.gitignore` excludes `.env*`, `*.jks`, `*.keystore`, `*.p8`, `*.p12`, `*.key`, `*.pem` and similar files.
- Version 1 needs no secrets. EAS Build manages the Android signing key on Expo's servers; the keystore is not stored in the repository.
- Before every push: `git status` to review exactly what is being committed.
- If a secret is ever committed by mistake: treat it as exposed, revoke/replace it, then remove it from history. Deleting the file in a new commit is not enough.

## 6. Uploading the Phase 0 documentation to GitHub

### 6.1 One-time setup (Windows 10)

1. Install **Git for Windows** from https://git-scm.com/download/win (default options are fine).
2. Create a GitHub account if you don't have one.
3. In a VS Code terminal, set your identity (use the email linked to your GitHub account):
   ```bash
   git config --global user.name "Your Name"
   git config --global user.email "you@example.com"
   ```

### 6.2 Create the repository on GitHub

> **History (Phase 0 set-up, done once):** §6.2 and §6.3 record how the repository was first created, under its original name `hisaab-expense-tracker`. It is now `penny-pilot` (§1); a new clone uses `git clone https://github.com/Hadia1792004/penny-pilot.git`.

1. GitHub → **New repository**.
2. Name `hisaab-expense-tracker`; paste the description from §1.
3. Choose **Private** (recommended until the supervisor decides).
4. **Do not** tick "Add a README", ".gitignore" or "licence" — these files already exist locally.
5. Create the repository and keep the page open (it shows the repository URL).

### 6.3 Push the documentation

From the project folder (the one containing `README.md`, `.gitignore` and `docs/`):

```bash
git init
git add .
git status            # check: README.md, .gitignore and docs/ only
git commit -m "docs: add phase 0 planning documentation"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/hisaab-expense-tracker.git
git push -u origin main
```

The first push opens a browser window to sign in to GitHub.

### 6.4 Share with the supervisor

- **Private repository:** Settings → Collaborators → **Add people** → supervisor's GitHub username or email → role *Read* is enough for review (or *Triage* if they should manage issues).
- **Public repository:** send the repository link.
- Send the supervisor a short message with the link and where to start: `README.md` → `docs/PROJECT_CONTEXT.md` (decision log) → the rest.

### 6.5 Receiving feedback

Recommended: the supervisor opens a **GitHub Issue** for each comment (label `review`), or comments on the commit. Each requested change is made in a commit referencing the issue (`docs: clarify budget history (closes #3)`) and, where it changes a decision, recorded in the Decision Log. After approval, create the tag:

```bash
git tag -a phase-0-approved -m "Phase 0 documentation approved by supervisor"
git push origin phase-0-approved
```

## 7. Pull request workflow (from Phase 1)

1. `git switch main` → `git pull` → `git switch -c phase-N/<name>`.
2. Commit work on the branch; push with `git push -u origin phase-N/<name>`.
3. On GitHub, open a pull request into `main` using the checklist in §4.
4. Self-review the diff (or have the supervisor review if they wish).
5. Merge when the Definition of Done is met; tag the milestone; delete the branch.
