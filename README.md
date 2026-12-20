# PoundLens v1.0.1

**Follow the public pound.**

Independent UK parliamentary spending explorer. This independent public information release combines official Independent Parliamentary Standards Authority (IPSA) annual spending and published claims with UK Parliament's historical member, constituency and party records.

The included snapshots contain **17 financial years (2010–11 to 2026–27)**, covering all 49 files in IPSA’s annual publication catalogue at the time of collection. The two recent claim files and 2025–26 annual files retain their verified 19 December 2026 snapshot; historical files were captured on 20 December 2026. In total, there are **1,378,858 source records**, including **1,356,104 individual business-cost lines**, 11,384 annual spending records and 11,370 other financial records. Annual spending and financial records are available through 2025–26; the ongoing 2026–27 year contains published claim lines only.

### v1.0.1 — profile usability and council tax

- The member report uses independent card columns, a full-width transport section, an aligned portrait header and a responsive comparison table.
- Select the circular **i** beside a cost to read its meaning, classification limitations and official IPSA guidance. Hover for a tooltip; click or tap for the full explanation. Keyboard users can open it with Enter or Space and close it with Escape. The year-specific handbook is linked for 2025–26 and 2026–27; the historic scheme archive is linked for older years.
- Council tax is separated into residential work accommodation, office/constituency-labelled costs and other/unspecified purpose. The published classifications do not identify private main-home bills or party-political premises. Business rates are shown separately. An expense being residential is not proof of private misuse, nor is a paid status a legal finding.
- This is a presentation-only update to the v1.0 snapshot. Existing report schema, underlying records, historical coverage, amounts, GitHub workflows and automation are unchanged. No regeneration or further download is required.

### v1.0 release

- **Expense-first MP profiles:** housing rent, office rent, work accommodation, TV licences, council tax, utilities, hotels, staffing and personal-use evidence. The transport table separately shows amounts for MP, staff, family/carer, office, accommodation, explicitly private labels and other purposes. Each cost opens the original matching claim records.
- **Private costs are not guessed.** The source does not reliably establish a politician's private main-home expenses, property ownership, or the private part of a mixed-use bill. Work accommodation may support parliamentary work in two locations. Zero matching claim lines is different from unavailable or proven zero private expenditure.
- Light and dark themes apply to the whole interface. Parliament thumbnails are loaded from the official API for confirmed identities with verified copyright credits (642 member IDs; 640 records in the 2025–26 snapshot). A neutral silhouette is shown when the picture or its attribution is unavailable. These are the currently available Parliament photographs, not necessarily the portrait from the selected year.
- A separate **Sources & investigations** section cites the official CSV, the applicable scheme, Parliament's register and Compliance Officer publications. Nine individually reviewed official case records are included, with dates/outcomes and source links, including no-breach decisions. The list is **not exhaustive**. A review, investigation notice or news article is not a finding of criminal wrongdoing. Relevant verified articles include the December 2026 Reuters TV licence fact-check; a clearly labelled external news search is not editorially verified.
- v1 uses schema 2 claim reports, including a fully reconciled purpose × expense-type aggregate. It retains all 17 previously captured years and the same source records. The complete release installs directly over v0.2, v0.3 or v0.3.1.
- GitHub Actions tests the pipeline and exact public-file allowlist, stages weekly data candidates and publishes reviewed main-branch releases to free GitHub Pages.

## Run locally

You need Python 3.12+ (the included static site can also be served with any HTTP static-file server). No Node installation, API key, cloud account, database server, subscription or paid hosting is required to view it.

From the repository root:

```bash
bash scripts/serve.sh 8010
```

Open [http://127.0.0.1:8010](http://127.0.0.1:8010) in your browser. Stop old servers with Ctrl-C. Use the new port to avoid accidentally viewing an older checkout. The header should show **v1.0.1**; [release.json](http://127.0.0.1:8010/release.json) should report version 1.0.0 and schema 2.

The website reads the versioned JSON files under `apps/web/data/`, `apps/web/archive/`, and `apps/web/reports/`. They are included in the repository, so no live source download or enrichment is needed before opening the site. Opening index.html directly via file:// is unsupported because browsers restrict local fetches.

### Features

- Search by name, constituency or member ID; filter by financial year, service period and party affiliation.
- Sort annual reported spending, office/staffing/accommodation/travel costs, salary and published claim payments separately.
- Compare up to four records in the selected period, including detailed expense categories.
- Open a member profile for a prominent expense breakdown, budgets, financial disclosures, political and constituency history, claim categories and individual published lines.
- Filter claim lines by category and status, export filtered tables as CSV, and share profile URLs within the same running site.
- Review original official source URLs, checksums, retrieval dates and reporting scope.

The profiles intentionally omit free-text claim narratives, staff details and journey endpoints. The local raw sources are retained separately for detailed source review.

## Rebuild or refresh the data

DuckDB is a free, embedded database used by the Python data pipeline. It is not required by the frontend. The following command installs the pinned dependency in a project virtual environment and builds a **new candidate**, without replacing the included website data:

```bash
bash scripts/refresh-report-candidate.sh data/processed/review-candidate
```

It downloads all four configured IPSA sources, verifies and audits them, builds the local warehouse, retrieves Parliament histories in batches of up to 20 member IDs, enriches a copy of the warehouse, then exports and validates the candidate. It also generates matching purpose, expense and decision reports from the exact raw CSV hashes. IPSA may revise the recent data, and the public APIs may be temporarily unavailable. If a download, schema check or identity match fails, inspect the logs and use the existing snapshot while the issue is addressed.

For the original warehouse already built on 19 December 2026, you can reuse its exact member-history snapshot without downloading anything:

```bash
bash scripts/refresh-site.sh --database data/processed/ipsa/build-20261219T172437989938Z/poundlens.duckdb --output data/processed/candidate-site
```

Use the original database path printed by your own build if it differs. In that mode, the script automatically extracts the included `data/reference/parliament-20261219.zip` and verifies its manifest. There is no dependency on Downloads or a separately extracted folder. If you have already enriched the warehouse, pass that database instead. To use a different verified Parliament manifest, use `--history path/to/manifest.json`.

Inspect the resulting candidate and its source dates and checksums. To test it independently, copy `apps/web/` and replace the copy's `data/` and corresponding recent-year `reports/` files together. Keep its `archive/` directory and older reports. After review, promote both sets of files in one commit. Never publish refreshed claim data with mismatched report files. The low-level `refresh-site.sh` command builds only the original recent-year snapshot; the preferred full refresh command above builds both.

For an existing snapshot with the exact corresponding raw CSVs, regenerate just recent-year reports:

```bash
PYTHONPATH=backend/src .venv/bin/python -m poundlens.reports.build build \
  --data apps/web/data --reports data/processed/report-candidate \
  --raw-root data/raw --scope modern
```

The report builder fails if the raw hashes or individual source rows do not match the snapshot; it will never match revised claims by claim number alone. Historical report rebuilds require the original historical raw cache (use `--raw-root path/to/raw-cache --scope history`).

## Historical archive: 2010–11 to 2024–25

The original v0.1 recent-year warehouse is unchanged. The historical importer is a separate, standard-library Python pipeline that verifies each official CSV, explicitly maps known historical headers, checks all claim rows and arithmetic, preserves their source row numbers, and enriches identifiable source labels with verified Parliament histories. It produces an independent archive plus a file-by-file SHA-256 manifest. It does not need a cloud database or DuckDB. The existing archive is already included, so no download or build is needed to view it.

Build a **new local candidate** (large download, 45 IPSA CSVs and Parliament histories):

```bash
bash scripts/build-history.sh
```

Or use an explicit output directory and raw cache:

```bash
bash scripts/build-history.sh data/processed/history-candidate/archive data/raw/ipsa-history
PYTHONPATH=backend/src python3.12 -m poundlens.reports.build build \
  --archive data/processed/history-candidate/archive \
  --reports data/processed/history-candidate/reports \
  --raw-root data/raw/ipsa-history --scope history
```

A new raw-cache directory forces a fresh snapshot; reusing an existing directory verifies cached files and downloads missing ones. A failed build never replaces `apps/web/archive/`. Use a fresh candidate output path for each build. Verify the candidate and review labels/money exceptions before replacing the archive and corresponding report files together. The original modern-year refresh (`scripts/refresh-site.sh`) remains separate. The archive is intentionally frozen to 2010–11 through 2024–25; a future release must extend the current-year source configuration as the catalogue grows.

To rebuild using already downloaded, checksum-verified CSVs and history manifests:

```bash
PYTHONPATH=backend/src python3.12 -m poundlens.archive.build \
  --raw data/raw/ipsa-history \
  --history path/to/parliament-manifest.json \
  --output data/processed/history-candidate
```

Use another `--history` for each supplementary manifest. The reference ZIPs in `data/reference/` contain the Parliament history batches used by this release. IPSA raw files are not bundled; exact capture hashes and URLs are recorded in `apps/web/archive/catalog.json`.

### Historical coverage and review limitations

- Earlier annual layouts have different column names, budget availability, and published totals. Older annual figures use IPSA’s own overall total; later figures sum the available spending categories. The 2010–11 annual reporting coverage differs substantially from published claims. Missing values are not zero.
- All historical source rows are accounted for, but the site focuses on money, MP/constituency labels, claim identifiers, dates, categories, cost types and statuses. It does not republish claim narratives, journey endpoints, or connected-party/staff personal details. The original official CSVs remain linked for full records.
- The 2019–20 file contains two annual and financial rows for one member ID. Both are retained, and the combined annual figure is intentionally unavailable to avoid an unsupported summation. The year summary includes only member records with an available value, so it excludes that ambiguous total. One 2011–12 financial row has an invalid ID and is retained separately.
- 948 historical monetary cells have fractions of a penny; display amounts use integer pence rounded half-up, and the exact original token is retained in the source record notes. Other unparseable tokens are unavailable, with their original wording retained. All claim money is exact, signed integer pence.
- Parliament supplied histories for all valid historical member IDs. 128 historical member-year records still require identity-label review (including the missing-ID record). Their party and service are unavailable rather than guessed. Year-by-year links follow the published source ID and therefore need caution where identity is unresolved. These are identity-review records, not findings of misuse.

## Tests

From the repository root, using the environment created by the original warehouse build or refresh script:

```bash
PYTHONPATH=backend/src .venv/bin/python -m unittest discover -s tests/unit -b
PYTHONPATH=backend/src .venv/bin/python -m unittest discover -s tests/integration -b
PYTHONPATH=backend/src .venv/bin/python -m poundlens.release.verify apps/web/data
PYTHONPATH=backend/src .venv/bin/python -m poundlens.archive.verify apps/web/archive
PYTHONPATH=backend/src .venv/bin/python -m poundlens.reports.build verify
node --test tests/web/*.test.mjs
python3 scripts/check-public.py
```

Node is optional for viewing the site, but is needed for the JavaScript model tests. Tests cover source checksums, parsing, preservation of signed money and repeated lines, arithmetic, member history, identity checks, party changes, data export verification, filtering, sorting and CSV encoding.

## GitHub and free publishing

This repository is public and uses `main` as its default branch. Commit code, docs, workflows, reference archives and static JSON files (`apps/web/data/`, `apps/web/archive/`, `apps/web/reports/`). Keep raw downloads, generated DuckDB files, local audit manifests, virtual environments, and credentials out of Git. Review `git status` and `git diff --cached --stat` before committing.

### Merge the working version

If you are on `feature/historical-data-and-usability`, commit and push the v1.0.1 changes there. Open a pull request with base `main` and compare `feature/historical-data-and-usability`. Wait for CI and review the changes, then merge. If you use a different feature branch, substitute its name.

### Publish using GitHub Pages (free for a public project)

1. Open repository **Settings → Pages**. Under **Build and deployment → Source**, select **GitHub Actions**.
2. Open **Settings → Secrets and variables → Actions → Variables**. Add repository variable `POUNDLENS_PUBLISH` with the exact value `true`. This is an explicit publication opt-in; the workflow is skipped until enabled.
3. In **Actions → Publish PoundLens → Run workflow**, select `main` and run it. The workflow runs the tests and all snapshot and report verifications before packaging `apps/web/`, then publishes using GitHub Pages.
4. Open the deployment URL shown in the workflow, expected to be `https://neapolitanowl.github.io/poundlens/`. Future pushes/merges into `main` run the verified deployment automatically. Configure the `github-pages` environment to permit only the default branch.

See [GitHub Pages setup](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) and [limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits). The included static site is under the 1 GB published-site limit. Standard hosted Actions for public repos and Pages are free within their terms and quotas; high bandwidth may require a different hosting arrangement. No paid server, database, or domain is required. The project is currently a non-commercial public information site; review host terms before adding commercial services.

### Automated updates

- **CI:** executes Python and JavaScript tests and both snapshot and report verifications on pushes/PRs. A manually triggered CI run also produces a downloadable preview artifact.
- **Refresh data candidate:** runs every Monday at 06:17 UTC on `main`, and can be run manually from Actions. It downloads the four configured recent-year IPSA CSVs, captures Parliament history, tests/reconciles the candidate, and stores its `data/` and `reports/` as a review artifact. IPSA publishes in arrears and may revise files; this schedule checks for updates, not a promise of newly published data each week.
- **Optional automated review PR:** add repository variable `POUNDLENS_AUTO_PR=true` under Settings → Secrets and variables → Actions → Variables. Under Settings → Actions → General → Workflow permissions, allow GitHub Actions to create and approve pull requests. The workflow uses narrowly scoped write/PR permissions in the proposal job only. It opens a PR only when the official CSV checksums change and no previous automated refresh PR is open. It does not approve or merge it. Review the PR, approve/rerun CI if GitHub requires it for bot-created PRs, and merge manually to publish. If disabled, download the candidate ZIP and promote the reviewed files manually.
- **Historical data candidate:** manual workflow rebuilds 2010–11 to 2024–25 and matching reports, creating an artifact without replacing the site.
- **Publish PoundLens:** verifies everything and deploys only reviewed `main` when `POUNDLENS_PUBLISH=true`.

If the weekly workflow fails on a changed source schema, checksum, ID match, missing total or reconciliation, the published site remains unchanged. Review logs before changing the pipeline. GitHub may disable scheduled workflows after 60 days of inactivity in public repositories; re-enable them from Actions. The configured four recent-year source files must be extended at financial-year rollover (2027–28 in the current setup). No unreviewed data is silently published.

#### Manual promotion from an Actions artifact

Download and extract `poundlens-data-candidate` from the successful run. On a clean review branch, inspect its `data/` and `reports/`, copy the candidate `data/` contents to `apps/web/data/` and candidate `reports/` contents to `apps/web/reports/`, preserving older reports, then run:

```bash
PYTHONPATH=backend/src .venv/bin/python -m poundlens.release.verify apps/web/data
PYTHONPATH=backend/src .venv/bin/python -m poundlens.reports.build verify
bash scripts/serve.sh
```

Review the site locally, commit the paired data changes, push, and merge a PR. No API key or personal access token is required for the included workflows.

## Methodology and data rights

This is an independent public information project. It does not allege wrongdoing from an amount, rank or timing. Published claim payments and annual spending totals have different coverage; never add the two together. Older annual spending uses IPSA’s reported overall total, while newer annual spending sums the available expenditure components. Missing or ambiguous components are visible. Salary, unpaid amounts and repayments are separate measures. Negative amounts remain signed. Commons days use inclusive recorded calendar dates, capped at the snapshot date. They do not establish budget entitlement or equal coverage. An MP may change party, and former members may have post-service transactions.

The data is attributed to the [IPSA annual publications](https://www.theipsa.org.uk/mp-staffing-business-costs/annual-publications) and [UK Parliament Members API](https://members-api.parliament.uk/). See [IPSA's guide](https://www.theipsa.org.uk/a-guide-to-mps-business-costs) for publication and coverage limitations.

Contains public sector information licensed under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/).

Contains Parliamentary information licensed under the [Open Parliament Licence v3.0](https://www.parliament.uk/site-information/copyright-parliament/open-parliament-licence/).

Licence exclusions and data protection obligations still apply. Review source and identity limitations before enabling public deployment. Portraits are separately governed by [Parliament’s photographic-imagery terms](https://www.parliament.uk/site-information/copyright-parliament/use-of-parliamentary-photographic-images/) and the [official attribution list](https://www.parliament.uk/site-information/copyright-parliament/use-of-parliamentary-photographic-images/official-portraits-copyright-information/). No image files are repackaged: the browser requests the official Thumbnail endpoint only for a credited, verified identity. The external server can receive the visitor’s IP address; the page sends no referrer. Other people use generic silhouettes. No user accounts or analytics are added. Review image terms and hosting restrictions before commercialising.

Repository software licensing is separate from official source data; see the repository's LICENSE file.

## Repository

```
apps/web/                    Static frontend and reviewed data
backend/src/poundlens/       Download, audit, warehouse, identity and export pipeline
apps/web/archive/            Sharded historical snapshot + provenance manifest
apps/web/reports/            Purpose/type/decision/context reports tied to source hashes
data/reference/              Official member-history snapshots for offline rebuild
data/raw/                    Local original files (ignored)
data/processed/              Local databases and new candidates (ignored)
docs/                        Architecture and methodology
requirements/                Pinned DuckDB dependency
scripts/                     Run and refresh
tests/                       Python and JavaScript tests
.github/workflows/           CI, scheduled refresh, manual history and opt-in publishing
```

- [Architecture](docs/architecture.md)
- [Methodology](docs/methodology.md)
- [Claim-purpose and compliance reporting](docs/claim-reporting.md)
- [IPSA discovery](docs/ipsa-discovery.md)
- [IPSA contracts](docs/ipsa-contracts.md)
- [IPSA warehouse](docs/ipsa-warehouse.md)
- [Parliament histories](docs/parliament-history.md)
- [Source register](docs/source-register.md)
- [Contributing](CONTRIBUTING.md) and [Security](SECURITY.md)
