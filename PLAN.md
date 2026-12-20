# PLAN.md — poundlens v0.1

## Project identity
- **Working name:** poundlens
- **Tagline:** Public money. Public records. Public accountability.
- **Purpose:** Independent, non-partisan platform for exploring, verifying and comparing publicly funded parliamentary expenditure (MPs, constituencies, parties, financial interests, claims, etc.). Extends beyond MPs to BBC, government departments, local authorities, other public organisations.

## Technology stack (all £0)
| Layer | Technology | Cost |
|---|---|---|
| Frontend | Astro, TypeScript, React | £0 |
| UI styling | Tailwind CSS | £0 |
| Charts | Apache ECharts | £0 |
| Backend data processing | Python | £0 |
| Data transforms | Polars, DuckDB | £0 |
| Validation | Pydantic, Pytest | £0 |
| Source control | GitHub public repo | £0 |
| CI/CD | GitHub Actions | £0 |
| Website hosting | Cloudflare Pages | £0 |
| Dynamic API / DB | Cloudflare Workers / D1 (only if needed later) | £0 within limits |
| Domain | Cloudflare-provided `pages.dev` | £0 |

Constraints: no paid subscriptions, no domain purchase initially, no always-running backend server.
Free tier allowances: Cloudflare Pages unlimited static requests, 20k files/project, 25 MiB/file; Workers 100k dynamic req/day; D1 5M rows read/day, 100k rows written/day, 5 GB storage; GitHub Actions free runners for public repos.

## System architecture (static-first)
1. Scheduled GitHub Actions run `bash scripts/build-ipsa.sh data/manifests/ipsa/discovery-*.json` → `data/processed/ipsa/enriched-20261219T190553903988Z/poundlens.duckdb`.
2. Validation & normalization: `warehouse/checks.py`, `warehouse/schema.py` (structural contract, arithmetic balances, ID coverage).
3. Parliament enrichment: `bash scripts/enrich-parliament.sh data/processed/ipsa/enriched-20261219T190553903988Z/poundlens.duckdb data/raw/parliament/history-*/manifest.json` (free UK Parliament API, ≤20 IDs/batch).
4. Publishing: new `backend/publishing/` exports versioned JSON datasets for the website into `apps/web/public/data/`.
5. Frontend: Astro/React/TypeScript static site served via Cloudflare Pages, pulling JSON at build time.
6. Refresh: daily scheduled job compares audit digests vs previous import; on change re-run 1–4 and deploy new dataset; previous version preserved on failure.

## Quality gates (mandatory)
- No unexplained duplicate claims.
- No silent zero-replacement of missing values.
- Verified MP identity mappings.
- Correct financial-year categorisation.
- Correct handling of refunds and rejected claims.
- Reconciliation against official annual totals with documented explanations.
- Traceability of every published figure to source and calculation.
- No deployment when critical data integrity tests fail.
## Remaining frontend website pages

| Page | URL | Purpose |
|---|---|---|
| Homepage | `/` | Explore MPs, total spend, median expenditure per MP |
| National expenditure overview | `/expenditure` | All categories, staffing, accommodation, travel, totals |
| Search MPs | `/mps` | Search by name, constituency, party, year, London/non-London |
| Individual MP profile | `/mps/[id]/[name]` | Photo, career, salary, budget vs actual, trends, claims |
| Compare MPs | `/compare` | Side-by-side comparison of 2–4 MPs across categories |
| Political party analysis | `/parties` | Party info, history, benchmarks |
| Constituency analysis | `/constituencies` | Boundary versions, seats |
| Individual claims explorer | `/claims` | Published claims, refunds, rejected claims |
| Financial interests | `/interests` | Declared interests, external earnings |
| Historical spending | `/history` | Time-series of expenditures |
| Data downloads | `/data` | Downloadable CSV/Parquet snapshots |
| Methodology | `/methodology` | How numbers are derived |
| Sources | `/sources` | Official source metadata and licensing |
| Corrections and changelog | `/changelog` | Versioned releases, QA reports |
| About the project | `/about` | Project charter, tagline, contact |

## Backend logic (Python)
Existing (already passing): contracts/ipsa.py, discovery/ipsa.py, money.py, warehouse/*, parliament/*.

To add for v0.1:
- `backend/publishing/` — export validated JSON (spending by category, budgets, claims, member profiles).
- `backend/ingestion/` — thin wrapper around `warehouse.ipsa.build(...)` for scheduled runs.
- `backend/transformations/`, `backend/validation/`, `backend/analytics/`, `backend/schemas/`, `backend/config/`.

## Data model (relational, integer pennies)
members, member_terms, parties, constituencies, financial_years, expense_claims, expense_categories, annual_budgets, annual_expenditure, remuneration, financial_interests, data_sources, ingestion_runs, data_revisions.

## Automated refresh (GitHub Actions)
- `ci.yml`: run unit + integration tests (`make test`), install Node deps.
- `ingest.yml`: scheduled daily cron — build DuckDB + enrich parliament; keep active (GitHub disables scheduled workflows after 60 days of inactivity).
- `data-quality.yml`: contract audits, checksum mismatches, ID coverage; gate before publish.
- `deploy.yml`: if digests changed → rebuild static datasets + push to Cloudflare Pages.
## Folder structure (final)
```
westminster-ledger/
├── .github/workflows/  ci.yml / ingest.yml / data-quality.yml / deploy.yml
├── apps/web/   src/{components,layouts,pages,services,charts,styles,types}, public/, package.json
├── backend/    ingestion/ transformations/ validation/ analytics/ publishing/ schemas/ config/
│   └── src/poundlens/  contracts/ discovery/ money/ parliament/ warehouse/
├── data/       manifests/ reference/ samples/
├── tests/      unit/ integration/ contract/ data_quality/ accessibility/ e2e/
├── docs/       architecture.md methodology.md data-dictionary.md source-register.md decisions/
├── pyproject.toml  Makefile  bootstrap_poundlens.sh  scripts/{build-ipsa.sh,enrich-parliament.sh}
├── requirements/  LICENSE  CONTRIBUTING.md  SECURITY.md  README.md
```

## Free hosting limitations (verified Dec 2026)
Cloudflare Pages unlimited static requests / 20k files / 25 MiB file; Workers 100k dynamic req/day; D1 5M rows read/day, 100k writes/day, 5 GB storage; GitHub Actions free runners for public repos. Large datasets partitioned into manageable files; previous validated datasets remain available if a new import fails.

## Development roadmap
- **Phase 1 — Foundation:** GitHub repo + CI/CD, latest completed financial-year dataset (2025-26), homepage, MP directory, individual MP profiles, free Cloudflare deployment.
- **Phase 2 — Advanced analytics:** historical 2010 data, individual claims explorer, MP/party comparisons, benchmarks, downloads.
- **Phase 3 — Wider transparency:** financial interests, additional earnings, ministerial/hospitality data, historical party/constituency analysis.
- **Phase 4 — Public spending expansion:** BBC funding, government departments, local authorities, other public organisations.

## GitHub setup
1. Enable branch protection: require PR reviews + status checks.
2. Commit all changes, push to `main`.
3. Use Dependabot / pip-audit for dependency security.
4. Run locally (see commands), push → Actions run.
5. Monitor workflow activity (avoid disable after 60 days).

## Exact terminal commands

```bash
# 0. Navigate
cd /Users/dom/gitrepo/poundlens

# 1. Bootstrap Python (creates .venv, checks Python 3.12+)
bash bootstrap_poundlens.sh
source .venv/bin/activate

# 2. Install Python deps (pyproject.toml)
pip install -e ".[dev]"

# 3. Install Node deps for the frontend
npm install          # apps/web/package.json

# 4. Build local IPSA DuckDB (QA build)
bash scripts/build-ipsa.sh data/manifests/ipsa/discovery-20261219T170308941413Z.json

# 5. Parliament enrichment (offline, using pre-zipped manifest)
mkdir -p ~/Downloads/poundlens-parliament-20261219
unzip -o -q ~/Downloads/poundlens-parliament-20261219.zip -d ~/Downloads/poundlens-parliament-20261219/
bash scripts/enrich-parliament.sh data/processed/ipsa/enriched-20261219T190553903988Z/poundlens.duckdb \
    ~/Downloads/poundlens-parliament-20261219/manifest.json

# 6. Run tests
make test            # python -m unittest discover -s tests/unit -v && python -m unittest discover -s tests/integration -v

# 7. Run frontend dev server (static, http://localhost:4321)
npm run dev -w apps/web

# 8. Deploy to Cloudflare Pages (triggered by push to main / manually)
gh workflow run --repo {owner}/{repo} deploy.yml
```

Stop here for today: everything above is scaffolded; next session implements the `publishing/` export module and the 15 Astro pages, then commits/pushes to GitHub for Actions to run.