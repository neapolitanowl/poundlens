# IPSA discovery

Source: https://www.theipsa.org.uk/mp-staffing-business-costs/annual-publications

Run from the PoundLens repository root:

```bash
PYTHONPATH=backend/src python3 -m poundlens.discovery.ipsa
```

The program preserves exact bytes under `data/raw/ipsa/<year>/<dataset>/<sha256>.csv`
and writes a timestamped structure-only manifest under `data/manifests/ipsa/`.
Downloads are preserved before structural profiling, including malformed CSVs.
A failed source is recorded explicitly without blocking discovery of later sources;
any failed source makes the overall manifest incomplete and the CLI exit non-zero.
It never publishes or normalises records. Recent datasets may be incomplete or revised.

## Offline fallback

If an automated download fails, download the four CSVs from the official
annual publications page in your browser and save them in a single folder as:

- `total_spend_2025-26.csv`
- `financial_data_2025-26.csv`
- `business_costs_2025-26.csv`
- `business_costs_2026-27.csv`

Then run:

```bash
PYTHONPATH=backend/src python3 -m poundlens.discovery.ipsa --local-dir /path/to/folder
```

Manual acquisitions are labelled separately. Their origin must be confirmed
before public use. Review the manifest and verify expected column names,
types, missingness, record widths, identifiers, and source coverage before
defining data contracts. Structural profiling is not reconciliation or
publication approval.

## Test

```bash
make test
```
