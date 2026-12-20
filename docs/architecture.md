# Architecture

PoundLens v0.3 uses a static site and an offline, reproducible Python pipeline.

```text
Official IPSA CSVs -> discovery -> contract audit -> DuckDB
                                                       |
Parliament Members History API -> verified snapshots -> enriched DuckDB
                                                       |
                                      static JSON export and validation
                                                       |
                                        HTML, CSS and JavaScript site
```

The reviewed dataset ships with the website. Browser requests are for local JSON; the website does not make external API requests or require accounts. Member profile histories and annual claim lines are loaded on demand. The data pipeline stores money in signed integer pence and immutable raw snapshots. Raw CSVs and DuckDB remain local; derived claim reports are static JSON bound to source hashes. The site exposes source record positions and checksums.

GitHub Actions executes tests and validates the reviewed JSON on push or pull request. The scheduled recent-year refresh creates a verified candidate and optionally a pull request. A manual historical workflow rebuilds the archive. A reviewed merge on main can deploy to Pages when enabled.

The static site can run on a local Python HTTP server or an eligible static host. No production server, database hosting or paid service is required. For future public hosting, verify the chosen provider's terms, complete a release review, and deploy the static directory.
