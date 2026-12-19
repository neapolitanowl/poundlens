# Architecture

## Initial approach

A static-first public website with a Python data-processing pipeline.

1. Ingest official source datasets without changing the raw records.
2. Validate, normalise, and reconcile them.
3. Produce versioned, partitioned public JSON and downloadable data.
4. Build the Astro/TypeScript frontend and publish via Cloudflare Pages.
5. Use a dynamic API or hosted database only when a demonstrated need justifies it.

```text
Official sources -> Python ingestion -> validated records -> static datasets
                                                          -> website build
                                                          -> Cloudflare Pages
```

## Repository layout

- `apps/web/`: frontend application.
- `backend/src/poundlens/`: Python package.
- `data/manifests/`: version and provenance metadata.
- `data/reference/`: reviewed reference mappings and schemas.
- `data/raw/`: local source files (not committed).
- `data/processed/`: generated data (not committed).
- `tests/`: automated tests.
- `docs/decisions/`: architecture decision records.
- `scripts/`: project utilities.
- `.github/workflows/`: CI/CD.

No live backend, domain purchase, paid API or deployment is configured yet.
