# PoundLens v2.2.5

**Public money. Public information.**

[Release 2.2.5: profiles, regional records, procurement connections and installation](docs/RELEASE-2.2.5.md). Previous social studio and deployment instructions: [2.2.4](docs/RELEASE-2.2.4.md).

Independent UK parliamentary spending explorer. This independent public information release combines official Independent Parliamentary Standards Authority (IPSA) annual spending and published claims with UK Parliament's historical member, constituency and party records.

The included snapshots contain **17 financial years (2010–11 to 2026–27)**, covering all 49 files in IPSA’s annual publication catalogue at the time of collection. The two recent claim files and 2025–26 annual files retain their verified 19 December 2026 snapshot; historical files were captured on 20 December 2026. In total, there are **1,378,858 source records**, including **1,356,104 individual business-cost lines**, 11,384 annual spending records and 11,370 other financial records. Annual spending and financial records are available through 2025–26; the ongoing 2026–27 year contains published claim lines only.

### v1.5.0 — connected public records and statistics

- Topic-first homepage: public travel, sports/cultural events, TV licences, housing, private-use wording/adjustments, and reviewed official findings. Neutral topic labels do not assert personal leisure, illegality or a loophole.
- 15 reviewed ministerial source tables (138 rows, including 98 additional rows), April–September 2026. Eleven added tables: DfE, Cabinet Office, DESNZ, HM Treasury, MOD, Home Office, MOJ travel; DBT July, Business/Innovation/Science/Trade September, DCMS August/September hospitality. This is not complete or live. Source URLs and row positions are preserved; descriptions are paraphrased. IDs link to the verified member-year data or reviewed Parliament profiles, with source-only names and unconfirmed party labels retained.
- Filter ministerial records by topic, person, party, organisation, department, and data status. Same-event links and same-provider lookups are separate; contract and donation searches do not assert a financial relationship. The five inconsistent reported totals and malformed DCMS figure are excluded from exact-value sums and remain visible for review. Nil, N/A, pending and unavailable remain distinct.
- Government travel is a reported trip cost, potentially for multiple people. Hospitality is a declared estimate of the value received (including accompanied guests where applicable), not cash transferred to the minister or evidence of a government purchase; the provider’s funding and related travel may differ. Separate official, press and policy records.
- Party comparisons support specific claim categories, and direct links from topics, member profiles, party records and statistics use versioned query parameters.
- Statistics page calculates coverage from existing source metadata, displays historical claim/annual series and year-specific recorded party coverage, and links to published 2024 election demographic estimates. No visitor counts are fabricated and no visitor demographics are collected.
- **Free analytics option:** [Cloudflare Web Analytics](https://developers.cloudflare.com/web-analytics/get-started/) can be configured without moving from GitHub Pages. The owner must first create a site in their Cloudflare dashboard for `neapolitanowl.github.io`, then share only its public beacon snippet/token, never an account/API secret. Before enabling any beacon, review path scope (only `/poundlens/`), CSP, privacy notice, and restrict any published metrics to site-specific aggregate data. Do not infer visitor age, ethnicity or political affiliation. The current site sends optional Google Analytics events only after affirmative consent; see the GA4 setup below.
- Existing IPSA, historical, Treasury and other published snapshots are unchanged.

### v1.4.0 — linked ministerial disclosures and mobile MP profiles

- New `ministerial.html` explorer, linked from every verified MP profile and the all-year directory. Search by minister, destination, event, organisation, department or record type. Filtered person links use independently confirmed Parliament member IDs; source-only names remain unlinked.
- Four complete reviewed tables (40 rows): No. 10 overseas travel July–September 2026; DCMS overseas travel April–June and July–September 2026; DCMS hospitality July 2026. Each row links to its government source and publication date. This is a curated starter dataset, not a full register or automated scrape.
- Government travel costs and third-party hospitality estimates are displayed separately. The original DCMS World Cup amount `£9,919,24` has malformed punctuation: display approximately £9,919, retain the literal source string and exclude it from exact totals. Pending and nil returns are not zero. No changes to IPSA or national expenditure data.
- Policy announcements and media reporting are separate contextual cards, with the original links, response where reported, and limitations. Show same-event relationships only when verified by the source date/event; no inferred misconduct, financial causation or aggregate double-counting.
- MP dialog uses a single scrolling content panel, fixed header, background page lock and explicit internal section scrolling. Mobile profiles are full-viewport; closing restores the previous page position.
- Source data and review logic are in `apps/web/ministerial-records.mjs`; extend by reviewing the complete official tables, verifying IDs and row counts, recording source provenance, keeping uncertain values null, and adding tests. No automated unreviewed media claims or disclosure rows are published.

### v1.3.0 — all-year people directory, ministerial travel and automation repair

- Directory searches the historical trend index and modern member rows across financial years. It uses the recorded open constituency terms from both official Parliament history snapshots, independently of expense coverage, and also checks current Commons membership through the Parliament API by name or constituency. A current MP can appear even without a matching expense record. Missing records are unavailable, never £0. Live lookup is optional; historical results remain accessible if Parliament is unavailable. Broad searches may need refining.
- The government spending page has a separate ministerial travel section. Starter dataset: all five rows in Cabinet Office / No. 10's overseas travel return for July–September 2026, published 15 December, transcribed from its official CSV preview. Pending amounts and nil returns are preserved. This is not all ministerial expenditure and is not added to MP or national totals.
- The old IPSA Ingest workflow is now a manual candidate build using fresh official inputs, not npm or machine-specific files. The weekly Refresh data candidate schedule remains the automatic refresh (with review before publication). Data Quality installs the pinned DuckDB requirements, runs integration tests and checks the upstream candidate result.
- Existing published expense snapshots and their checksums remain unchanged.

### v1.2.2 — cached navigation hotfix

- Versioned internal page links, search forms, legacy bookmark redirects and frontend asset URLs. This prevents new navigation from reusing an older cached homepage. Existing cached unversioned URLs may still require a fresh URL or browser cache expiry.
- No underlying data or donation changes.

### v1.2.1 — checkout and responsive layout hotfix

- Corrected Buy Me a Coffee profile to `poundlens`. Both the creator page and widget endpoint returned HTTP 200 during release preparation. The modal has a prominent direct-checkout link independent of iframe rendering.
- Restored consistent panel padding on the home and government pages; improved records-grid breakpoints, navigation wrapping, responsive filters and dark-mode secondary text.
- No expense or public-record snapshot changes.

### v1.2.0 — public records, MP activity and voluntary support

- **Departments:** actual 2021–22 to 2025–26 expenditure from HM Treasury PESA 2026 table 1.11, 24 departmental groups and separate accounting adjustments. £million values are converted to pounds for display. The 2026–27 plans are not mixed with outturn.
- **Councils:** the MHCLG Revenue Outturn Summary workbooks for England, 2024–25 and 2025–26. 409 and 403 individual authority records are included respectively, selected by individual authority codes and certification fields. This is not all UK councils, nor a total of capital and revenue spending. The latest official return has incomplete coverage. Source certification and signed figures are retained.
- **Contracts:** 140 Contracts Finder awards and 111 Find a Tender awards with named recipients, from complete paginated API windows (17–18 December and 17–20 December 2026 respectively). This is a short initial snapshot, not all historical contracts or actual payment totals. Search titles, buyers, suppliers and official identifiers. The data retains original notice links and does not sum overlapping notices. Value is the published award value only; missing amounts are unavailable; currencies are not converted.
- **MP records:** current (unexpired) register snapshot from the Parliament Interests API (4,084 entries, 585 members, 21 December 2026). The initial schema-1 snapshot stored only monetary values, dates and categories. The v2.1.1 detail refresh below adds selected registered context and original entry links; raw address/contact fields are not copied. The profile opens live official Commons voting history and Hansard contribution summaries on demand. Hansard debate links are original statements, not auto-selected accusations. Neither feeds nor news searches constitute a finding.
- **Political donations:** official Electoral Commission 2026 Q3 table, 22 parties, separate reported, private donation and public funding values. The published DUP accepted total differs from its components, and the reported aggregate accepted total differs from the sum of the accepted column. Both are retained and flagged instead of silently corrected. Direct link to the donor-level official database; this release does not replicate the full donation history.
- **Inflation:** ONS CPI D7BT 12-month financial-year average, 2025–26 purchasing power. Historical MP and government trend panels can switch between nominal amounts and CPI-adjusted amounts. Incomplete years and missing figures remain unavailable in adjusted mode; CPI is not the Treasury GDP deflator.
- **Evidence archive:** searchable selected IPSA cases, the linked Committee on Standards multi-member case, one original Commons statement compared with an official finding, and the documented PESA correction. This is curated, not a comprehensive investigation archive. Official responses and context are included only when documented.
- **Security:** static hosting, no credentials, no payment handling, allowlisted public files, escaped external text, no automatically inserted news narratives, no raw addresses from the new register or procurement responses. External requests are limited to approved official Parliament endpoints and the provider's iframe. GitHub Pages uses the CSP meta element; Cloudflare Pages also applies `_headers`. No website is guaranteed attack-proof.

#### Refresh contracts and registered interests

Run **Actions → Refresh public records candidate → Run workflow**, or locally:

```bash
python3 scripts/refresh-transparency.py --output data/processed/transparency-candidate --days 7
```

This runs weekly on Mondays, fetches a bounded rolling award window and current register, checks pagination and rejects incomplete captures. It creates an artifact, not an automatic publication. Review the complete candidate, source checksums, coverage, unusual labels, corrections and any changes to published values. Then copy the reviewed `contracts.json` and `interests.json` to `apps/web/transparency/`, retaining the source checksums in documentation, run `python3 scripts/check-public.py` and create a PR. Existing MP refresh and publish workflows remain separate. Department, council, CPI and quarterly donation snapshots require a reviewed source refresh when their publishers release new data. Editorial cases and corrections must remain human-reviewed. No paid service or API key is needed for the website.


### v1.1.0 — public spending and transparency

- The new home page gives MPs’ expenses and government spending their own searches. The existing MP explorer, claim drill-downs, comparisons and history are retained on `mps.html`.
- The MP profile now has its own year selector. It offers years with a confirmed matching identity and does not guess identity continuity.
- **Party comparison:** sum the selected spending measure for members' recorded affiliation during that financial year. Members with multiple affiliations are listed together in a separate group; unconfirmed affiliations are separate. It is not a ledger of money paid to a political party. Records, available figures and the mean are shown alongside totals. Annual costs and claim payments are never added together.
- **Government spending:** HM Treasury's July 2026 PESA table 4.2, from 2003–04 through 2025–26, with category search, a year selector, historical comparisons, source links and CSV. Money is stored as integer units of £100 million in nominal prices. Subcategories overlap their parents. The earlier 2004–05 defence transcription was corrected from £28.9bn to £29.8bn using the original Treasury spreadsheet. All 506 series values (22 series × 23 years) were checked against that workbook, and the original discrepancy is retained in the correction archive. The November 2026 release is linked separately; no revisions are mixed into the July series.
- **Evidence and news:** independently labelled original statements, official findings, responses, linked participants and current external news searches for each confirmed member. No automated allegation generation or unreviewed article republication. The editorial registry is a starter collection, not exhaustive. More cases require source review under the [editorial policy](docs/editorial-policy.md).
- The redesigned centred logo, full dark mode, mobile layouts and separate About page retain the existing PoundLens name until a new brand is approved.
- All content is free to access. The voluntary support button opens a secure Buy Me a Coffee checkout for the poundlens profile. No payment information is collected by PoundLens.
- No server or log-in is required. Content security policy, exact output/file-size checks and optional Cloudflare Pages response headers reduce attack surface. They cannot guarantee availability.

The v1.1 update does not replace or download the existing IPSA snapshots; a separate small government-data file is added.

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

Open [http://127.0.0.1:8010](http://127.0.0.1:8010) in your browser. Stop old servers with Ctrl-C. Use the new port to avoid accidentally viewing an older checkout. The header should show **v1.3.0**; [release.json](http://127.0.0.1:8010/release.json) should report version 1.3.0 and report schema 2.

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

Create a new feature branch from an up-to-date `main`, commit and push the v1.3.0 changes, and open a pull request with base `main`. Wait for CI, review the changes, and merge. Do not stage raw files or local credentials. If the exact static output check flags old Astro files or `node_modules`, move them outside `apps/web/` (keep any tracked legacy code in `apps/legacy-astro/`); never loosen the allowlist to publish development dependencies.

### Publish using GitHub Pages (free for a public project)

1. Open repository **Settings → Pages**. Under **Build and deployment → Source**, select **GitHub Actions**.
2. Open **Settings → Secrets and variables → Actions → Variables**. Add repository variable `POUNDLENS_PUBLISH` with the exact value `true`. This is an explicit publication opt-in; the workflow is skipped until enabled.
3. In **Actions → Publish PoundLens → Run workflow**, select `main` and run it. The workflow runs the tests and all snapshot and report verifications before packaging `apps/web/`, then publishes using GitHub Pages.
4. Open the deployment URL shown in the workflow, expected to be `https://neapolitanowl.github.io/poundlens/`. Future pushes/merges into `main` run the verified deployment automatically. Configure the `github-pages` environment to permit only the default branch.

See [GitHub Pages setup](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) and [limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits). The included static site is under the 1 GB published-site limit. Standard hosted Actions for public repos and Pages are free within their terms and quotas; high bandwidth may require a different hosting arrangement. No paid server, database, or domain is required. The project is currently a non-commercial public information site; review host terms before adding commercial services.

### Free alternative address and hosting

The current GitHub Pages URL can remain available. For a new public address, Cloudflare Pages provides a free project subdomain (`<project>.pages.dev`) if the project name is available. This is not an owned domain, and neither subdomain nor trade mark availability is guaranteed. Wait until the brand has been approved.

1. Create a free Cloudflare account, protect it with two-factor authentication, and connect the GitHub repository via the Pages Git integration. Limit access to this repository.
2. Create a Pages project (not a Worker), select the approved name, production branch `main`, framework preset **None**, root directory repository root, build output directory `apps/web`, and build command `python3 scripts/check-public.py`. Use Python 3 if prompted.
3. Set main-branch CI as a required review/check before merging; verify the local site and the new deployment. The static `_headers` file is applied on Cloudflare Pages, not GitHub Pages.
4. Keep the GitHub Pages address as a fallback or link to the new address. Verify HTTPS, headers, redirects, data, and mobile layout after deployment. No domain purchase is necessary.

See [Cloudflare Pages limits](https://developers.cloudflare.com/pages/platform/limits/) and [custom headers](https://developers.cloudflare.com/pages/configuration/headers/).

### Configure corrections and voluntary donations

The donation destination in `apps/web/site-config.mjs` is already set to [buymeacoffee.com/poundlens](https://buymeacoffee.com/poundlens). The popup loads the official provider widget only when the visitor clicks Donate; a prominent direct checkout link is available above the embedded form. In Buy Me a Coffee's dashboard, select the **Supporters** settings, set your currency to GBP (where available), configure **Suggested Amounts** to 3, 5 and 10, and customise the post-payment thank-you message. Check the public checkout for a custom amount option. These are provider-side settings; the site cannot set or confirm them for you. The provider, not PoundLens, handles the confirmation and sends the configured thank-you. A click, iframe load or close is never treated as a payment. The payment flow requires an end-to-end test after configuring your account.

Suggested thank-you: “Thank you for supporting PoundLens. Your contribution helps keep independently maintained, factual public spending information free and accessible to everyone. Every contribution is voluntary and never influences our reporting.”

Use a dedicated project email address for `correctionsEmail`, never your personal address. Both configuration values are public; never commit API keys or other secrets. A private corrections contact remains unconfigured until you provide one. Do not invite sensitive reports through public issues.

Before expanding the evidence section, enable private vulnerability reporting in GitHub, provide a working private corrections/privacy contact, and request UK media/data-protection legal advice on the About page and publication policy. The policy is not legal immunity. Review host and source terms before accepting donations or commercialising. See [security guidance](SECURITY.md) and the [editorial policy](docs/editorial-policy.md).

### Automated updates

- **CI:** executes Python and JavaScript tests and both snapshot and report verifications on pushes/PRs. A manually triggered CI run also produces a downloadable preview artifact.
- **Refresh data candidate:** runs every Monday at 06:17 UTC on `main`, and can be run manually from Actions. It downloads the four configured recent-year IPSA CSVs, captures Parliament history, tests/reconciles the candidate, and stores its `data/` and `reports/` as a review artifact. IPSA publishes in arrears and may revise files; this schedule checks for updates, not a promise of newly published data each week.
- **Optional automated review PR:** add repository variable `POUNDLENS_AUTO_PR=true` under Settings → Secrets and variables → Actions → Variables. Under Settings → Actions → General → Workflow permissions, allow GitHub Actions to create and approve pull requests. The workflow uses narrowly scoped write/PR permissions in the proposal job only. It opens a PR only when the official CSV checksums change and no previous automated refresh PR is open. It does not approve or merge it. Review the PR, approve/rerun CI if GitHub requires it for bot-created PRs, and merge manually to publish. If disabled, download the candidate ZIP and promote the reviewed files manually.
- **Historical data candidate:** manual workflow rebuilds 2010–11 to 2024–25 and matching reports, creating an artifact without replacing the site.
- **Publish PoundLens:** verifies everything and deploys only reviewed `main` when `POUNDLENS_PUBLISH=true`.

If the weekly workflow fails on a changed source schema, checksum, ID match, missing total or reconciliation, the published site remains unchanged. Review logs before changing the pipeline. GitHub may disable scheduled workflows after 60 days of inactivity in public repositories; re-enable them from Actions. The configured four recent-year source files must be extended at financial-year rollover (2027–28 in the current setup). No unreviewed data is silently published.

Government-spending releases and reviewed evidence are currently maintained separately: replace the versioned PESA transcription only after verifying the official table, date, definitions and reconciliation. Do not automatically publish scraped headlines, statements, or allegations. The current news links run a fresh external search when clicked; they are not an embedded feed. See the [editorial policy](docs/editorial-policy.md).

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

Licence exclusions and data protection obligations still apply. Review source and identity limitations before enabling public deployment. Portraits are separately governed by [Parliament’s photographic-imagery terms](https://www.parliament.uk/site-information/copyright-parliament/use-of-parliamentary-photographic-images/) and the [official attribution list](https://www.parliament.uk/site-information/copyright-parliament/use-of-parliamentary-photographic-images/official-portraits-copyright-information/). No image files are repackaged: the browser requests the official Thumbnail endpoint only for a credited, verified identity. The external server can receive the visitor’s IP address; the page sends no referrer. Other people use generic silhouettes. No user accounts are added; analytics is optional and consent-gated (see the GA4 setup below). Review image terms and hosting restrictions before commercialising.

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

### Named political donors (v1.5)
The dated Electoral Commission register snapshot at `apps/web/transparency/donors.json` contains all 600 visible Q3 2026 results from the documented accepted-date search (captured 21 December 2026). It excludes residential addresses and postcodes. The four funding types are kept distinct: cash (£81,469,496.35), non-cash support (£396,639.92), public funds (£5,475,848), and exempt trust (£1,000). These are register-row amounts, not a reconciliation of the separate Electoral Commission quarterly press summary or personal MP income. Twenty-three entries have a displayed accepted date of 30 June; preserved and flagged. Names and primary record references can be searched and exported. The source is a reviewed snapshot, not a live feed or a complete historical donation archive. Refresh only after a new official capture, uniqueness and totals validation, and review the source scope and date anomalies. Do not add the register and quarterly totals together. Donor-industry/policy timelines distinguish chronology from evidence of influence or rule-breaking.

## PoundLens 2.0.0 — deployment and operation

Version 2 keeps the existing reviewed IPSA, Parliament, Treasury and other registered data. It adds a reader-first layer, not new unverified spending totals. The home page shows the national Treasury context, a postcode or constituency search and a separate search for government spending. Each MP report opens with business costs, published claim payments, repayments and salary, then a household benchmark and a comparable full-year national median where available. Household expenditure is the published ONS average of £676.60/week in 2024–25, annualised to £35,183.20; it is not household income or an individual tax contribution. National median comparisons exclude incomplete/ambiguous annual records and are not adjusted for geography or workload. Zero/unavailable expense groups remain accessible.

The Treasury explorer retains PESA Table 4.2 and adds 78 Table 5.2 sub-function rows for 2021–22 to 2025–26 (in published £million units), including separately labelled overlapping “of which” rows. Table 5.3 current/capital service expenditure is explained for 2025–26. Per-person estimates use ONS mid-year UK populations; the household option is available for 2025–26 using ONS's 29m households. No missing denominator is extrapolated. Sources: [ONS Family Spending](https://www.ons.gov.uk/peoplepopulationandcommunity/personalandhouseholdfinances/expenditure/bulletins/familyspendingintheuk/april2024tomarch2025), [ONS UK population series](https://www.ons.gov.uk/peoplepopulationandcommunity/populationandmigration/populationestimates/timeseries/ukpop), [ONS households](https://www.ons.gov.uk/peoplepopulationandcommunity/birthsdeathsandmarriages/families/bulletins/familiesandhouseholds/2025), [HM Treasury PESA 2026](https://www.gov.uk/government/statistics/public-expenditure-statistical-analyses-2026).

### Run locally

From the project root, no Node application or npm install is needed.

```bash
git fetch origin
git switch feat/v2-reader-first
python3 -m http.server 8010 --bind 127.0.0.1 --directory apps/web
```

Open http://127.0.0.1:8010/. To run the QA checks with a Python 3.12 environment and Node:

```bash
python -m pip install -r requirements/warehouse.txt
PYTHONPATH=backend/src python -m unittest discover -s tests/unit -b
PYTHONPATH=backend/src python -m unittest discover -s tests/integration -b
node --test tests/web/*.test.mjs
python scripts/check-public.py
node scripts/build-connections.mjs --check
node scripts/build-seo.mjs apps/web /tmp/poundlens-seo-preview
```

The SEO command writes generated pages outside the repository for a generation check. Deployment builds them in the temporary Actions checkout only after the exact site allowlist and data manifests pass. The generated static pages have unique names and IDs, real summary data, individual financial-year links and source references; no redirect-only doorway pages. Unverified IDs are excluded. Do not commit generated profiles into the source snapshot. Search indexing and ranking are not guaranteed.

### Data connections and journey fields

`scripts/build-connections.mjs` produces the reviewed evidence graph at `apps/web/transparency/cross_references.json`. It links explicit reviewed event keys plus compatible dates and official row references. Shared event does not prove a shared payment. Same-name supplier/donor lookups are investigative leads only and are not verified identity links. The funding timeline is bound to the two exact Electoral Commission references, and the meeting predates the donations. Donor biographies need verified primary sources or attributable independent reporting; unknown names receive only the published donor classification and search links.

For an exact raw IPSA CSV preserved by discovery, run:

```bash
python scripts/build-journeys.py --snapshot apps/web/data --raw-root data/raw --output data/processed/journey-candidate
```

The generator validates source SHA-256 and row counts, retains only safe allowlisted broad locations, bounded nights/mileage, controlled travel/description labels, and explicit source withholding. It never copies arbitrary details or precise addresses. The candidate is **not** public. Review matching source records, check disclosure and privacy, mark the resulting JSON `stage: reviewed` only after approval, and copy the approved file to `apps/web/journeys/<year>.json`. The publication verifier fails if the schema, source hash or values do not match. History can be built with `--snapshot apps/web/archive/<year>` and the matching raw files. No approved new journey sidecars are bundled in 2.0.0; existing claim rows and original source links still work.

### GA4 — configuration required once

The actual Google measurement ID `G-4YW4CCHJ5E` is loaded only after affirmative analytics consent. We intentionally use the direct Google tag rather than loading GTM container `GTM-KHHSZ49G` as well; an unknown container may fire other tags and double-count. Necessary-only blocks the tag. Cookie settings allows withdrawal. Typed searches, postcodes and URL query strings must not be sent to Google; fixed topic codes and public Parliament IDs are used instead. Configure the GA property before allowing public collection:

1. GA Admin → Data streams → PoundLens: **turn Enhanced Measurement off** (especially site search, outbound clicks and browser history changes). Turn Google signals and advertising personalisation off. Set the reporting time zone to United Kingdom and appropriate retention.
2. Admin → Custom definitions → Create event-scoped custom dimensions using event parameters `lookup_type` and `lookup_key`. The event is `poundlens_lookup`. Reporting will accrue only after setup and consent.
3. Enable the Google Analytics Data API in a Google Cloud project. Create a dedicated read-only reporting service account, grant its email Viewer access on the GA property, and create its credentials securely. Never put the key in code/README or chat.
4. GitHub Settings → Secrets and variables → Actions → Variables: create `GA4_PROPERTY_ID` using the numeric **property ID**, not stream ID 16597498997, GTM container, or measurement ID.
5. Actions → Secrets: create `GA4_SERVICE_ACCOUNT_JSON` containing the service-account JSON. Do not expose it in logs or commit it. Restrict access and rotate if suspected exposed.

The deployment generates a real aggregate for yesterday in UK time: page views, GA active users and at most five fixed topic codes with ≥10 consented selections. Unavailable or privacy-thresholded data is not invented. No user-level history, demographics guesses or raw search strings are published. Verify live consent with browser devtools and GA Realtime after setup; GA reporting may be delayed.

### Free scheduled publishing and social drafts

GitHub Pages still deploys only when repository variable `POUNDLENS_PUBLISH=true` and the default branch passes verification. The Publish PoundLens and Refresh data candidate workflows have UTC slots gated to 08:30 and 17:30 Europe/London (BST/GMT). GitHub may delay scheduled runs. Refresh validates official recent IPSA data and creates a review artifact. Set `POUNDLENS_AUTO_PR=true` if you want the existing automated data review PRs, and enable workflow PR creation in repository Actions settings. **No automated merge.** Historical and ministerial snapshots remain reviewed/controlled, not a claim that every official dataset is refreshed twice daily. Analytics and sitemap are rebuilt for deployment from the currently approved snapshot.

Each morning or manual publish, the workflow produces a `poundlens-social-draft` artifact with a 1080×1080 post, 1080×1920 story, and a caption. It rotates neutral source-based themes. Facebook/Instagram/X account creation, permissions and credentials are not configured; the current workflow does not send any posts. Recommended: create dedicated PoundLens Facebook and Instagram professional pages, and X if desired; first review/post the free drafts manually. Automated news accusations or unreviewed posts are deliberately not generated; add verified editorial updates through reviewed PRs. Later integration with the official platform APIs requires the appropriate accounts, API permissions/credentials and any platform limits or charges. Do not promise free automated posting on every platform.

Publish after review: open the PR, confirm CI (including browser smoke), use your preferred merge strategy, and let Publish PoundLens update the existing Pages URL. Submit `https://neapolitanowl.github.io/poundlens/sitemap.xml` in Google Search Console after deployment. Free GitHub Pages remains the hosting; no need for a paid server or domain.

## v2.1 reader-first refinements

The MP profile now shows government trips and hospitality first, and compares
MP-labelled parliamentary travel and residential work-accommodation claims
with clearly dated household references. Staff, office and family travel are
excluded from that comparison. The benchmarks are not an estimate of an MP's
private expenses: rent uses the ONS March 2025 UK private-rent estimate,
council tax the 2025–26 England per-dwelling average, energy the 2025 DESNZ
standard-consumption model, and TV the applicable standard colour licence
(2025–26 or 2026–27). Individual MP utilities cannot be separated into electricity,
gas and water from the grouped claims; no fabricated household travel average
or private bill is displayed. Use the original records and source links.

Claim amounts identify IPSA as public payer; a payment does not imply the MP
received cash personally (direct supplier payment and reimbursement may not
be distinguishable). Repayment is shown separately. Government travel costs
and declared hospitality values are never added together. Donor details
show declarations from the current snapshot, not lifetime funding or proof
of influence. Exact supplier-name overlaps are potential leads, not verified
legal-entity matches.

### Journey detail recovery

Use **Actions → Prepare journey details for review → Run workflow** after
merging v2.1 (optional financial year, e.g. `2025-26`). This retrieves only
official IPSA CSV downloads whose SHA-256 matches the published source.
The job creates an artifact containing only allowed broad city labels, safe
descriptions, mileage and nights; raw CSVs are not included in the artifact.
If IPSA has revised the source, the job skips that year rather than attaching
details to the wrong claim. Some old/aggregated rows lack this information.
Review the artifact and commit the corresponding JSON files to
`apps/web/journeys/` via a PR. No automatic publication of unreviewed journey
data occurs. For local raw snapshots:

```bash
python3 scripts/build-journeys.py --snapshot apps/web/data --archive apps/web/archive \
  --raw-root data/raw --output /tmp/poundlens-journeys --prepare-public
```

Review these allowlisted files before installing. Do not publish raw addresses,
postcodes, journey descriptions, or hotel names. Run `python3 scripts/check-public.py`
and the CI workflow before merging. Refreshes remove stale sidecars rather than
showing routes from a different source file.

The homepage top-five strip is hidden until GA4 provides usable aggregates. The optional combined report ranks fixed topics and verified Parliament member IDs only, requiring at least ten distinct measured users per entry. No searches or postcode values are exported.

## v2.1.1 — mobile layout, search, sharing and funding

- Phone and tablet layouts have larger touch targets, consistently sized Donate and theme controls, greater panel spacing and a separate scroll area for the MP dialog.
- Both MP search boxes use the same Postcodes.io lookup. Case and whitespace are normalised. A recognisable postcode prefix (e.g. N19 or SW1A) triggers a debounced, cancellable lookup. A complete outward code (e.g. N19) uses the Postcodes.io outward-code endpoint for the full list of July 2024 constituencies in that district. Incomplete prefixes use up to 100 matching postcodes; these results are not necessarily exhaustive. For a letter-only area (e.g. SW), use the explicit Search as postcode area button, so initials and names remain ordinary searches. Enter the full postcode to identify one constituency. The MP table still uses the selected financial year; earlier boundaries may differ. The postcode is not sent to Parliament's search or analytics. Names, surnames, party names and published constituency/place labels remain searchable, and the current Parliament directory supplies location matches where available. No comprehensive street or locality gazetteer is claimed.
- Sharing uses locally rendered platform marks for WhatsApp, Facebook, X and Messenger. No social scripts are loaded. Messenger uses the device share menu where supported; on other browsers it copies the report URL and offers a link to Messenger. There is no Meta app ID or direct Send Dialog integration.
- Named-source summaries show the total reported value and recipient-party totals across the entire captured donation snapshot, alongside the distinct cash, non-cash, public and exempt-trust amounts. These are declared values, not lifetime totals or personal MP income.
- **Ministerial expenses** displays government travel costs separately from hospitality supplied by the named provider. The Cabinet Office's [publication guidance](https://www.gov.uk/government/publications/ministers-gifts-and-hospitality-publication-guidance/ministers-gifts-and-hospitality-publication-guidance) describes received hospitality, not expense reimbursement. Do not infer reimbursement or the ultimate source of a provider's own funds from a hospitality declaration.

### Verify the Google Analytics tag

PoundLens uses the direct GA4 measurement ID **G-4YW4CCHJ5E**, not GTM-KHHSZ49G. The latter identifies a Tag Manager container and may contain unrelated tags. Do not paste an unconditional GTM snippet on top of the existing integration. Under basic consent mode Google requests are blocked until the visitor affirmatively opts in, so automated tests that never interact with consent may report no tag. No advertising storage is enabled. Verify the Measurement ID in Google Analytics Admin → Data streams; keep Enhanced Measurement off to prevent automatic search/URL collection. In a browser without tracking blockers, visit the live site, accept analytics, open [About / Privacy](https://neapolitanowl.github.io/poundlens/about.html#privacy) and check the tag status. In [Tag Assistant](https://tagassistant.google.com/), connect to the same site, accept analytics if prompted and inspect the **G-4YW4CCHJ5E** tag. Confirm events in GA4 Realtime. A script-loaded state is not proof that GA accepted an event. If you choose Necessary only, script loading is intentionally blocked. Reporting to the Statistics page is a separate configuration: see the GA4 property ID and service-account instructions above.


### v2.1.1 final stabilisation — layout and analytics verification

The cookie controls are now a non-modal top-layer popover (with a fixed-position fallback); rejecting optional analytics stays as easy as accepting it. The previous CI failure was a real pointer-event interception, not a data-pipeline failure. The home cards align the figures and the MP profile starts with the selected year and annual totals/salary, followed by the expense and household views. Snapshot data and release version are unchanged; updated CSS and scripts have a new UI cache key.

**Verify GA4 collection, separately from analytics reporting:**

1. GA4 Admin → Data streams → PoundLens: confirm measurement ID `G-4YW4CCHJ5E` and stream URL `https://neapolitanowl.github.io/poundlens/`. Stream ID `16597498997` is not the GA4 numeric property ID. Disable Enhanced Measurement, Google signals and ad personalisation as described above. Do not add the GTM container.
2. After deployment succeeds, open the live site in a fresh browser session with tracking blockers disabled for this test. Accept analytics. Visit About → Privacy, check the tag status and click **Send analytics test event**. This is available only after consent and successful script loading. It requests `poundlens_diagnostic` with debug mode enabled. The status may observe a collection request but only GA4 confirms receipt.
3. In GA4, inspect Reports → Realtime and Admin → DebugView. Look for `page_view` and `poundlens_diagnostic`. If no events appear, use Tag Assistant while consent is granted; in browser DevTools Network filter for `gtag/js` and `g/collect`. Verify the measurement ID on the request and check whether network policy, blockers or CSP blocked it. Do not share request URLs containing identifiers.
4. Once Realtime works, configure `GA4_PROPERTY_ID` and `GA4_SERVICE_ACCOUNT_JSON` in GitHub for aggregated on-site statistics. This step is independent of tag collection; the reporting action cannot fix a missing live tag.
5. Cookie settings → Necessary only must stop and remove accessible GA cookies. Testing the Google tag before consent may correctly report no tag.

The Playwright test mocks Google endpoints (no real visitors are recorded), clicks both consent choices using normal pointer interactions, and checks layout and DOM order. A successful mock test is not proof that the live GA property receives events.


### v2.1.1 — payment clarity and profile sharing

- Ministerial records, MP profiles, connected records, and summaries distinguish a benefit actually reported as received from a named provider (declared value) from public travel expenditure. The reported provider is not necessarily the ultimate funder.
- The current reviewed registers do not establish whether each government travel bill was paid directly or reimbursed, or whether the government paid for a declared hospitality item. Unestablished settlement fields are omitted from individual cards; the payment guide explains those limits. The UI distinguishes public expenses from provider-supplied benefits without assuming that missing payment data means zero public cost. A confirmed purchase or reimbursement would require additional, matched source evidence. Values, totals, nil returns, and the World Cup source-format flag are unchanged.
- The MP profile header now includes compact, accessible share actions for the selected MP and financial year, visible during scrolling. On phones and tablets the buttons occupy a separate header row. All record pages now use icon-only 30px visual share controls with accessible names and larger 44px touch targets. The ministerial record footer combines original source links and sharing; payment facts are aligned with their own labels. Messenger uses the device sharing menu or copy-and-paste fallback.
- Run the web tests and browser smoke check before publishing; no new packages or data migrations are required.

- Travel presentation uses London as an explicitly **assumed reference departure** where a reviewed ministerial travel record has a stated non-London destination but no departure. This is not a confirmed itinerary; the original record, amounts, and data remain unchanged.

### v2.1.1 — explain registered financial interests

The old snapshot kept only a top-level monetary `Value`. Detailed register
snapshots (schema 2) retain selected published fields, the exact same-member
parent declaration ID, current version only, nested visit destinations, and
individual donor funding amounts. The profile separates money received for
outside work, expected payments, ongoing remuneration arrangements, in-kind
benefits, overseas visits and other interests. Payer, work, dates, hours and
their qualifications appear where provided; donations of payments are marked
without inferring whether the MP kept them. No grand total or hourly rate is
calculated. No amount is presumed to be an IPSA claim, and declared donor names
are not proof of ultimate funding or influence. Unknown currency is not
converted to pounds. Amounts are not added across different currencies.

The existing schema-1 snapshot remains readable with a visible detail-coverage
notice. **To populate the detailed cards, refresh the interests snapshot once**:

```bash
candidate="data/processed/interests-$(date +%Y%m%d-%H%M%S)"
python3 scripts/refresh-transparency.py --interests-only --output "$candidate"
# Inspect candidate interests.json and source-checksums.json. Review the selected
# narratives for accuracy, personal information and parent links before copying.
python3 -m json.tool "$candidate/interests.json" | less
# After review:
cp "$candidate/interests.json" apps/web/transparency/interests.json
python3 scripts/check-public.py
node --test tests/web/*.test.mjs
PYTHONPATH=backend/src python3 -m unittest discover -s tests/unit -b
```

The existing scheduled candidate workflow also creates schema-2 snapshots; this
command changes only registered-interest data, not contracts or expenses. No
address/contact fields, unfiltered API payloads or private ultimate-payer names
are exported. Only allowlisted text is retained, with conservative contact
filtering; the candidate still requires human review because free-text can
contain sensitive detail. Source links remain available when fields are absent
or withheld. Dates reflect the original registration and publication, not the
selected MP financial year. Refresh is not an automatic publication.

### v2.1.1 — ministerial spending filters

Filter disclosures by All records, Public spending, or Hospitality received.
The filter preserves the other search choices and is included in the page URL.
Only the relevant amount and breakdown are shown for a selected spending type.
Nil and not-applicable entries can still be found under All records. The
Connected records toggle is independent; related declarations remain linked for
context. Ordering can place either type first, then newest within that type.
The departure label reads `London (assumed)`, with the explanation that this
is an illustrative reference point retained in the payment guide. No source
amounts or records change.

### v2.1.1 — historical public records and permanent editions

The new Historical records page distinguishes the financial year of spending,
the accepted donation quarter, the date of a published disclosure and the date
a register was captured. MP expenses and government function spending already
have multi-year data. Departments and council outturns retain their own year
selectors. Contracts add notice financial-year filtering; reviewed official
cases add publication-year filtering. Ministerial records have a financial-year
filter. Named donor and party-funding tabs and the MP register of interests
can reopen a saved edition. Do not sum overlapping notice/register snapshots.

**Before this release and whenever reviewed transparency data changes:**

```bash
python3 scripts/archive-public-records.py
python3 scripts/archive-public-records.py --verify-current
python3 scripts/check-public.py
git add apps/web/transparency/history
```

The capture command archives the currently reviewed public JSON files and
curated ministerial/evidence modules, using canonical JSON and SHA-256.
Identical editions are stored once. Source totals and record amounts are not
changed. The publication verifier requires every current edition to have a
saved copy and refuses unexpected files or checksum mismatches. This prevents
a replacement from silently discarding the only published copy. Commit the
archive as part of the reviewed release. Existing IPSA year archives and data
manifests remain separate. Only use publication-ready reviewed data; for
corrections or personal-information removal explicitly update the catalogue
and every affected edition. Site size limits still apply.

To bring back an older, previously reviewed published Git version (select the
actual reviewed tag/commit, not an unreviewed candidate):

```bash
git log --all -- apps/web/transparency/donors.json
python3 scripts/archive-public-records.py --from-ref donors <reviewed-commit>
```

For historical procurement, capture short, bounded UTC windows. The start/end
refer to notice publication/update windows, not a claim that all awards in
that financial year are covered. The current interests register is deliberately
not copied as if it described an earlier date.

```bash
python3 scripts/refresh-transparency.py --contracts-only --days 7 --end-date 2025-01-08 --output data/processed/contracts-2025-01-01
# Inspect against official notices and review names and values first:
python3 scripts/archive-public-records.py --import-reviewed contracts data/processed/contracts-2025-01-01/contracts.json
python3 scripts/archive-public-records.py --verify-current
```

Other older official releases must be normalised to the existing reviewed schema,
reconciled and independently reviewed before using
`--import-reviewed DATASET JSON_FILE`. The history page links to official
Treasury, council, Electoral Commission, ministerial and Parliament archives.
A quarterly donor snapshot is not a complete lifetime donor total.
Earlier ministerial disclosures can be imported as reviewed ministerial
snapshots with original rows and source dates; their archive entries can be
searched and filtered separately. Older historical figures have not been
invented or filled with zeroes. A historical register is not reconstructed by
filtering today's unexpired entries. Analytics cannot be recreated for periods
where no consenting traffic was measured.

### v2.2.0 — historical coverage, council discovery and record citations

The historical explorer links source editions, preserves reviewed snapshots, and
contains the accepted-date Electoral Commission party-funding export for
2001–2026 plus parsed ministerial travel, hospitality, meeting and gift returns.
It separates amounts, benefits and meetings, and preserves the source URL and
row number. Funding rows do not represent all political loans or all historic
public funding; Northern Ireland's publication coverage differs. Original
documents with unsupported layouts remain source links. Coverage is not
exhaustive.

The council directory uses official administrative area codes and Postcodes.io.
Compatible English revenue outturn figures include the additional 2017–18 to
2023–24 series; historic codes are retained. Council-level service budgets and
outturns are not individual councillor allowances or transactions. The site
links to each nation's official publications and discovery links for local
allowances and expenditure; the links are not a claim that every council's
records have been parsed. Earlier Treasury releases, historic interest
registers and unsupported ministerial files remain accessible as source links.

`daily-data.yml` checks the official linked sources at 05:00 UTC, uses
conditional HTTP validation where supplied and verifies changed source editions.
If records and coverage are unchanged it does not commit. The timestamp is
preserved in a workflow report; scheduled publication consumes the latest
completed report without creating daily timestamp-only commits. The IPSA
refresh runs daily and checksums are verified before publication. Previously
reviewed history and transparency candidates continue to require review where
new schemas or personal-information controls are involved. A failed source
check retains its previous verified slice and is reported as incomplete.

Use a clean staging directory for web builds:

```bash
python3 scripts/archive-public-records.py
python3 scripts/verify-expanded.py
python3 scripts/check-public.py
STAGE=$(mktemp -d)
cp -R apps/web/. "$STAGE/"
node scripts/publication-build.mjs apps/web "$STAGE"
node scripts/build-seo.mjs apps/web "$STAGE"
python3 -m pip install 'Pillow>=11,<14'
python3 scripts/build-share.py --site "$STAGE"
python3 scripts/check-stage.py "$STAGE"
python3 -m http.server 8010 --bind 127.0.0.1 --directory "$STAGE"
```

The share build produces crawler-readable metadata and compact 1200×630 cards
for matched MP/year profiles and included ministerial disclosures; Parliament
portraits appear where an identity and credit are known. Cached cards are
keyed by preview content, renderer and photo. Individual IPSA claim citations
link to source-bound rows through the interactive profile, not a unique picture
for every claim line. External platforms control their own preview caches.
The site-size guard enforces 1 GB and a 25 MiB per-file limit on the staged site.
Public links omit version parameters; asset cache-busting remains separate.

#### v2.2.0 — final navigation and expense explanation polish (22 December 2026)

This is a presentation-only overlay for the v2.2.0 historical release, not a
replacement for the repository or its published snapshots. All eleven primary
pages use the same navigation and breadcrumbs. The home page exposes MP,
government and council searches together. Council searches accept the home
query, display reviewed net revenue outturn figures, and retain source links
when figures are unavailable. Existing council history remains unchanged.

Every individual IPSA claim now explains the payment, published purpose, date
interpretation and applicable rules, without treating a year-end aggregate or
supplier processing date as an incurred date. Where supported, standard
accommodation budgets are shown alongside annual rent, but a line amount is
not a compliance decision or the remaining annual budget. For 2025–26 the
official Scheme's Schedule 1 identifies London-area constituencies (including
some outside Greater London). Year-specific benchmark values are verified for
2024–25, 2025–26 and 2026–27; earlier periods use the applicable official scheme
and individual budget figures when present.

Ministerial records show actual entered dates and publication dates separately,
explain the cost scope and calculate the arithmetic on exact integer pence.
Unreconciled or malformed rows retain their original amounts and are excluded
from exact totals; nil/unknown components are not silently converted to zero.
A London departure is no longer displayed as an assumed actual itinerary.
Separate reporting on the Atlanta delegation is explicitly attributed and does
not enter official totals; the underlying FOI response has not been obtained.
Historical declarations distinguish travel, hospitality, gifts, meetings and
political funding. Council, department and procurement summary records explain
annual reporting periods and award-notice versus payment distinctions.

Use the final overlay on top of your installed v2.2.0 release. Unzip at the
repository root (preserving directories); do not remove the existing data,
archive, source history or generated data. Asset cache keys advance to UI 7;
the release version and data schema stay at 2.2.0. Run the usual publication
pipeline and tests before deploying.

```bash
node --test tests/web/*.test.mjs
python3 -m unittest discover -s tests/unit
python3 scripts/verify-expanded.py
python3 scripts/archive-public-records.py --verify-current
python3 scripts/check-public.py
```

The final overlay adds tests for common navigation, the real council lookup
fallback, IPSA date/funding/cap interpretation and ministerial arithmetic.
No archived official data values or source catalogue entries have been changed.

### Release 2.2.2: accessible spending review and release checklist

See [the release and publishing runbook](docs/RELEASE-2.2.2.md). Rebuild
source-linked review indexes using `node scripts/build-review-index.mjs` after
refreshing official data. The independently captured Commons roster allows
members with no selected-year expense record to remain searchable. Name matches
between official event and donor records are research leads, not findings of
misconduct; the sources and dates are preserved.
