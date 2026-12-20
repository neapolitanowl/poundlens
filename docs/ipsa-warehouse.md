# PoundLens · Local IPSA database

The local build creates a DuckDB file for review. It needs no server, hosted database, or API key. Published annual figures, financial disclosures, and individual business costs stay separate.

## Build from audited files

From the repository root, provide the path printed at the end of a successful contract audit. Replace the example timestamp with the one from your run.

```bash
bash scripts/build-ipsa.sh data/manifests/ipsa/contract-audit-20261219T170856025520Z.json
```

The script creates or reuses the project's Python 3.12+ virtual environment in `.venv`. It installs the pinned DuckDB package if necessary, runs both test suites, and reads the four local CSV snapshots. Installation may need internet access. No IPSA files are downloaded during this step.

The importer finds the discovery manifest by checksum, checks every raw input, and verifies record counts and arithmetic. It reopens the database read-only and reproduces its checks before moving the result into `data/processed/ipsa/build-<UTC timestamp>/`. A failed import leaves previous builds in place.

## Inspect a build

The JSON report contains source URLs, hashes, row counts, and checks. To inspect the database using the project's virtual environment, replace the path below with the one that the script printed or the location of the extracted database.

```bash
.venv/bin/python -c 'import duckdb, sys; db=duckdb.connect(sys.argv[1], read_only=True); db.sql("SELECT * FROM repeated_numbers ORDER BY line_count DESC").show()' /path/to/poundlens.duckdb
```

Use the following queries in a DuckDB session to investigate unmatched IDs, payment checks, and disclosure types.

```sql
SELECT financial_year, coverage, member_id, line_count, paid_pence
FROM id_coverage
WHERE coverage IN ('annual_only', 'claims_only')
ORDER BY financial_year, coverage, member_id;

SELECT * FROM claim_amount_checks WHERE difference_pence <> 0;
SELECT * FROM budget_checks WHERE difference_pence <> 0;
SELECT * FROM claim_status_summary ORDER BY financial_year, status;

SELECT field_name, item_kind, is_list,
       count(DISTINCT (source_id, record_no)) AS source_cells,
       count(*) AS items
FROM financial_items
WHERE is_list OR item_kind NOT IN ('amount', 'blank')
GROUP BY ALL ORDER BY field_name, item_kind;
```

## What the figures mean

- Each build contains one snapshot per source. `sources` records its SHA-256 hash, retrieval time, and URL. `provenance` records both manifest hashes. Different runs may have different manifest hashes for identical source files.
- A line is identified within a build by `(source_id, record_no)`. Record numbers start at one and exclude the header and empty records. The hash of all 24 parsed claim fields flags exact repeats. No row is removed for sharing a claim number or a field hash.
- `annual_spend` and `annual_finance` each have at most one record per year and IPSA ID. Compare their identifiers in `annual_id_check`. `id_coverage` compares trimmed ID strings by year. Check `identity_differences` and service dates before treating a match as conclusive. A year without an annual file is labelled separately.
- Money is signed integer pence. The build checks that claimed equals paid plus unpaid and that available budgets less spend equal the published balances. Repayments remain separate. Missing budget components skip that balance check. `missing_spend` retains blank and marker values.
- `financial_items` preserves the original cell and each amount in source order. Lists, annual rates, cancellations, and unspecified amounts have separate indicators. Avoid summing repeated raw cells or treating a grant as a payment.
- `claim_lines` keeps the file's financial year and the supplied date. `outside_source_year` marks dates outside the April–March period. The database omits claim narratives, journey endpoints, and staff details. Use the local raw snapshots for source review.
- Annual figures and published itemised lines have different coverage. Never add the two together or repeat an annual figure for every joined line. The 2026–27 file covers part of the year. Recent claims files can change.

## Source and scope

Source data from the Independent Parliamentary Standards Authority (IPSA), [annual publications](https://www.theipsa.org.uk/mp-staffing-business-costs/annual-publications). See [IPSA's guide to MPs' business costs](https://www.theipsa.org.uk/a-guide-to-mps-business-costs) for coverage and publication timing.

Contains public sector information licensed under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/).

This is an independent QA build. Review identity matches, periods of service, and differences in coverage before producing public comparisons. Keep databases and raw files out of Git.

Next run the [Parliament member history enrichment](parliament-history.md) to add historical identities, constituency records and party affiliations.
