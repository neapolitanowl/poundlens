# PoundLens v0.2.0

**Follow the public pound.**

Independent UK parliamentary spending explorer. This local review release combines official Independent Parliamentary Standards Authority (IPSA) annual spending and published claims with UK Parliament's historical member, constituency and party records.

The included snapshots contain **17 financial years (2010–11 to 2026–27)**, covering all 49 files in IPSA’s annual publication catalogue at the time of collection. The two recent claim files and 2025–26 annual files retain their verified 19 December 2026 snapshot; historical files were captured on 20 December 2026. In total, there are **1,378,858 source records**, including **1,356,104 individual business-cost lines**, 11,384 annual spending records and 11,370 other financial records. Annual spending and financial records are available through 2025–26; the ongoing 2026–27 year contains published claim lines only.

### What’s new

- Search by name or constituency immediately; select the financial year and spending measure, then optionally filter by party or service period.
- Sort the directory, select up to four MPs to compare, and export filtered results or individual claim lines as CSV.
- Open an MP to see annual budgets, salary, published claim breakdown and a year-by-year history. The national history chart links directly to each year.
- Responsive layout with a collapsible overview on mobile and quick links inside member profiles.
- Historical files are split by year and claim bucket: the browser loads only the selected year’s summary and the relevant claim partition, not the entire archive.

## Run locally

You need Python 3.12+ (the included static site can also be served with any HTTP static-file server). No Node installation, API key, cloud account, database server, subscription or paid hosting is required to view it.

From the repository root:

```bash
bash scripts/serve.sh
```

Open [http://127.0.0.1:8000](http://127.0.0.1:8000) in your browser. Stop the server with Ctrl-C. If port 8000 is busy use `bash scripts/serve.sh 8080` and open port 8080.

The website reads the versioned JSON files under `apps/web/data/`. They are included in the repository, so no live source download or enrichment is needed before opening the site. Opening index.html directly via file:// is unsupported because browsers restrict local fetches.

### Features

- Search by name, constituency or member ID; filter by financial year, service period and party affiliation.
- Sort annual reported spending, office/staffing/accommodation/travel costs, salary and published claim payments separately.
- Compare up to four records in the selected period and measure.
- Open a member profile to inspect budgets, financial disclosures, political and constituency history, claim categories and individual published lines.
- Filter claim lines by category and status, export filtered tables as CSV, and share profile URLs within the same running site.
- Review original official source URLs, checksums, retrieval dates and reporting scope.

The profiles intentionally omit free-text claim narratives, staff details and journey endpoints. The local raw sources are retained separately for detailed source review.

## Rebuild or refresh the data

DuckDB is a free, embedded database used by the Python data pipeline. It is not required by the frontend. The following command installs the pinned dependency in a project virtual environment and builds a **new candidate**, without replacing the included website data:

```bash
bash scripts/refresh-site.sh --output data/processed/candidate-site
```

It downloads all four configured IPSA sources, verifies and audits them, builds the local warehouse, retrieves Parliament histories in batches of up to 20 member IDs, enriches a copy of the warehouse, then exports and validates the candidate. IPSA may revise the recent data, and the public APIs may be temporarily unavailable. If a download, schema check or identity match fails, inspect the logs and use the existing snapshot while the issue is addressed.

For the original warehouse already built on 19 December 2026, you can reuse its exact member-history snapshot without downloading anything:

```bash
bash scripts/refresh-site.sh --database data/processed/ipsa/build-20261219T172437989938Z/poundlens.duckdb --output data/processed/candidate-site
```

Use the original database path printed by your own build if it differs. In that mode, the script automatically extracts the included `data/reference/parliament-20261219.zip` and verifies its manifest. There is no dependency on Downloads or a separately extracted folder. If you have already enriched the warehouse, pass that database instead. To use a different verified Parliament manifest, use `--history path/to/manifest.json`.

Inspect the resulting candidate and its source dates and checksums. To test it independently, make a copy of the web directory, replace the copy’s `data/` files with the recent-year candidate, and serve the copy using Python. Keep its `archive/` directory. After reviewing the new snapshot, replace the tracked JSON files in `apps/web/data/` and commit them. The existing snapshot remains available in Git history.

## Historical archive: 2010–11 to 2024–25

The original v0.1 recent-year warehouse is unchanged. The historical importer is a separate, standard-library Python pipeline that verifies each official CSV, explicitly maps known historical headers, checks all claim rows and arithmetic, preserves their source row numbers, and enriches identifiable source labels with verified Parliament histories. It produces an independent archive plus a file-by-file SHA-256 manifest. It does not need a cloud database or DuckDB. The existing archive is already included, so no download or build is needed to view it.

Build a **new local candidate** (large download, 45 IPSA CSVs and Parliament histories):

```bash
bash scripts/build-history.sh
```

Or use an explicit output directory and raw cache:

```bash
bash scripts/build-history.sh data/processed/history-candidate data/raw/ipsa-history
```

A new raw-cache directory forces a fresh snapshot; reusing an existing directory verifies cached files and downloads missing ones. A failed build never replaces `apps/web/archive/`. Use a fresh candidate output path for each build. Verify the candidate and review labels/money exceptions before replacing the archived frontend files. The original modern-year refresh (`scripts/refresh-site.sh`) remains separate. The archive is intentionally frozen to 2010–11 through 2024–25; a future release must extend the current-year source configuration as the catalogue grows.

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
- Parliament supplied histories for all valid historical member IDs. 128 historical member-year records still require identity-label review (including the missing-ID record). Their party and service are unavailable rather than guessed. Year-by-year links follow the published source ID and therefore need caution where identity is unresolved. These are review candidates, not findings of misuse or publication approval.

## Tests

From the repository root, using the environment created by the original warehouse build or refresh script:

```bash
PYTHONPATH=backend/src .venv/bin/python -m unittest discover -s tests/unit -b
PYTHONPATH=backend/src .venv/bin/python -m unittest discover -s tests/integration -b
PYTHONPATH=backend/src .venv/bin/python -m poundlens.release.verify apps/web/data
PYTHONPATH=backend/src .venv/bin/python -m poundlens.archive.verify apps/web/archive
node --test tests/web/*.test.mjs
```

Node is optional for viewing the site, but is needed for the JavaScript model tests. Tests cover source checksums, parsing, preservation of signed money and repeated lines, arithmetic, member history, identity checks, party changes, data export verification, filtering, sorting and CSV encoding.

## GitHub

Commit the project code, docs, workflows, reference archives and the static JSON snapshots (including `apps/web/archive/`). Keep raw downloads, generated DuckDB files, local audit manifests, virtual environments and any credentials out of Git (the repository ignores these).

The **CI** workflow tests every push and pull request, verifies all historical archive checksums and totals, and produces a downloadable static preview artifact. The **Historical data candidate** workflow is manual and builds the older archive independently; it does not replace the tracked archive. The **Refresh data candidate** workflow can be triggered manually via Actions and downloads a new data candidate as an artifact. It never overwrites the reviewed snapshot or pushes data automatically. The workflows use public GitHub-hosted Linux runners. For a public repository using standard hosted runners, usage is free subject to GitHub limits; private-repository allowances and billing differ. No workflow deploys the site or requires secrets.

To share a future version, you can host the contents of `apps/web/` on a static host such as Cloudflare Pages. Check its current free-tier conditions before deployment. There is no automatic public deployment configured in this preview.

## Methodology and data rights

This is an independent review preview. It does not allege wrongdoing from an amount, rank or timing. Published claim payments and annual spending totals have different coverage; never add the two together. Older annual spending uses IPSA’s reported overall total, while newer annual spending sums the available expenditure components. Missing or ambiguous components are visible. Salary, unpaid amounts and repayments are separate measures. Negative amounts remain signed. Commons days use inclusive recorded calendar dates, capped at the snapshot date. They do not establish budget entitlement or equal coverage. An MP may change party, and former members may have post-service transactions.

The data is attributed to the [IPSA annual publications](https://www.theipsa.org.uk/mp-staffing-business-costs/annual-publications) and [UK Parliament Members API](https://members-api.parliament.uk/). See [IPSA's guide](https://www.theipsa.org.uk/a-guide-to-mps-business-costs) for publication and coverage limitations.

Contains public sector information licensed under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/).

Contains Parliamentary information licensed under the [Open Parliament Licence v3.0](https://www.parliament.uk/site-information/copyright-parliament/open-parliament-licence/).

Licence exclusions and data protection obligations still apply. Review before public deployment. Repository software licensing is separate from official source data; see the repository's LICENSE file.

## Repository

```
apps/web/                    Static frontend and reviewed data
backend/src/poundlens/       Download, audit, warehouse, identity and export pipeline
apps/web/archive/            Sharded historical snapshot + provenance manifest
data/reference/              Official member-history snapshots for offline rebuild
data/raw/                    Local original files (ignored)
data/processed/              Local databases and new candidates (ignored)
docs/                        Architecture and methodology
requirements/                Pinned DuckDB dependency
scripts/                     Run and refresh
tests/                       Python and JavaScript tests
.github/workflows/           CI and manual refresh
```

- [Architecture](docs/architecture.md)
- [Methodology](docs/methodology.md)
- [IPSA discovery](docs/ipsa-discovery.md)
- [IPSA contracts](docs/ipsa-contracts.md)
- [IPSA warehouse](docs/ipsa-warehouse.md)
- [Parliament histories](docs/parliament-history.md)
- [Source register](docs/source-register.md)
- [Contributing](CONTRIBUTING.md) and [Security](SECURITY.md)
