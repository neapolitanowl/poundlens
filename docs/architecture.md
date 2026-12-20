# Architecture

PoundLens v0.1 uses a static site and an offline, reproducible Python pipeline.

```text
Official IPSA CSVs -> discovery -> contract audit -> DuckDB
                                                       |
Parliament Members History API -> verified snapshots -> enriched DuckDB
                                                       |
                                      static JSON export and validation
                                                       |
                                        HTML, CSS and JavaScript site
```

The reviewed dataset ships with the website. Browser requests are for local JSON; the website does not make external API requests or require accounts. Member profile histories and annual claim lines are loaded on demand. The data pipeline stores money in signed integer pence and immutable raw snapshots. Database and report files remain local. The site exposes source record positions and checksums.

GitHub Actions executes tests and validates the reviewed JSON on push or pull request. A manually triggered refresh creates a downloadable candidate, which needs review before it replaces the checked-in snapshot.

The static site can run on a local Python HTTP server or an eligible static host. No production server, database hosting, or paid service is provisioned in v0.1. For future public hosting, verify the chosen provider's terms, complete a release review, and deploy the static directory.
