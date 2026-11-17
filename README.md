# Inkfish Intelligence: build handoff

Everything a developer and Cursor need to build Inkfish Intelligence from the approved designs and the documentation set.

## Use it

1. Create an empty Git repository and unzip this pack into its root (keep `.cursor`, which is hidden on some systems).
2. Open the folder in Cursor. `AGENTS.md` and the rules in `.cursor/rules` load automatically.
3. Read `plan/OPEN-DECISIONS.md` and settle the six items under "Before you start".
4. Paste prompt 0 from `plan/PROMPTS.md`, then work through `plan/BUILD-PLAN.md` one ticket at a time.

## What is here

| Path | What it is |
|---|---|
| `AGENTS.md` | The brief for the coding agent: stack, the ten rules that are never broken, where each spec lives, definition of done |
| `.cursor/rules/` | Six Cursor rules: project, architecture, database and security, front end and design, AI and MCP, testing |
| `docs/` | The 31 project documents: PRD, MVP spec, requirements, architecture, data model, API and MCP, AI design, ADRs, standards, compliance and launch documents. `27-design-spec.md` is new (v1.0, Flat Glass) |
| `design/SCREENS.md` | All 80 screens: ID, file, proposed route, users, release, requirements |
| `design/screens/` | 77 screens as standalone HTML. Open in a browser |
| `design/components/` | Side navigation (three modes), top bar and the Inkfish AI pop-up (open and closed) as HTML |
| `design/screenshots/` | A JPEG of every board |
| `design/tokens/` | `tokens.css` (the source of truth), `tokens.json`, `tailwind-theme.css` (Tailwind v4), and the two reference stylesheets used by the screens |
| `design/assets/` | Logo marks and the photos used in the designs |
| `plan/BUILD-PLAN.md` | Twelve milestones and 82 tickets, each tied to screens, requirement IDs and the documents to read |
| `plan/BACKLOG.csv` | The same tickets for import into Zoho Projects, Jira or Linear |
| `plan/PROMPTS.md` | Prompts to paste into Cursor for each kind of work |
| `plan/OPEN-DECISIONS.md` | Twenty undecided items with the default the build will use |
| `.env.example` | Local environment variables |

## Read before you rely on it

- **Scope.** 58 of the 80 boards are MVP (three in part, one a should-have), 9 are the public website, and 13 are R2 or later. The release column in `design/SCREENS.md` is a reading of the MVP specification and needs the product lead's confirmation, especially the platform owner console (decision 4).
- **The designs are references, not production code.** The HTML uses short class names and inline styles. Build real components from the tokens.
- **Sample data.** Every name, figure, date, price and reference number in the designs is invented.
- **The documents are drafts** (v0.1, 30 October 2026) with open questions at the end of each. Regulation numbers in doc 05 and retention periods in doc 19 are marked unverified.
- **T-001 has scaffolded the monorepo.** Docker, CI and the design system are still later tickets. The Tailwind theme file was checked against Tailwind 4.3.

## Local development

Node.js 22 or newer, pnpm (via Corepack) and Python 3.12.

```
corepack enable
pnpm install
python -m venv services/ai/.venv
services/ai/.venv/Scripts/python -m pip install -e "services/ai[dev]"
pnpm dev
```

On macOS or Linux, call `services/ai/.venv/bin/python` instead of `services/ai/.venv/Scripts/python`.

- Web: http://localhost:3000
- API health: http://localhost:4000/health
- AI health: http://localhost:8000/health

Copy `.env.example` to `.env`, then start the local stack:

```
pnpm stack
```

That starts PostgreSQL with pgvector, Redis, MinIO and Mailpit. Values match `.env.example`.

- Database: `localhost:5432`, database `inkfish`. Migrations use `inkfish_owner`. The app uses `inkfish_app`, which cannot bypass row-level security.
- Redis: `localhost:6379`
- Files: `http://localhost:9000`, bucket `inkfish-dev`. Console: `http://localhost:9001`
- Mail catcher: SMTP `localhost:1025`, inbox `http://localhost:8025`

`pnpm dev`, `pnpm build`, `pnpm test`, `pnpm lint` and `pnpm typecheck` run through Turborepo, which builds the shared packages first. Pull requests run those checks, plus a secret scan, a dependency scan and an axe check.

On Windows, Smart App Control blocks the unsigned `turbo.exe`. Turn it off, or work inside WSL.

Turn off Turborepo telemetry once per machine with `pnpm exec turbo telemetry disable`. It sends data outside the UK.
- **Never put real records into Cursor.** Development, tests and prompts use synthetic data only.
- **Go-live blockers** are in `docs/00b-mvp-specification.md` §7: penetration test, Cyber Essentials Plus, DPIA and AI impact assessment sign-off, data sharing agreements, tested restore. Code alone does not clear them.
