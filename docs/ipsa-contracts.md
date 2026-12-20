# Observed IPSA source contracts (v1)

These structural contracts were transcribed from the four successfully profiled
IPSA source files. They match column order and exact source spelling, removing
only initial U+FEFF header markers. Repeated budget-reason columns are mapped
by explicit position to unique canonical names.

Run, passing the path to a successful discovery manifest:

```bash
PYTHONPATH=backend/src python3 -m poundlens.contracts.ipsa --manifest data/manifests/ipsa/discovery-<timestamp>.json
```

The offline audit verifies the raw file hash, size, field order and record count.
It reports candidate monetary and date parsing, blank and candidate missing
markers, identifier uniqueness and overlap, and selected categorical counts.

The report is deliberately not a publication gate. Candidate missing markers
are not silently translated to zero; salary ranges and other ambiguous
financial fields are left in raw text until their semantics are understood.
Repeated claim numbers may represent multiple lines and are not removed.
Identifier overlap is measured but not assumed to prove identity equivalence.
Only selected administrative categories, not names or claim descriptions, can
appear as value counts.

Continue with the [local DuckDB build](ipsa-warehouse.md) to check balances,
preserve qualified amounts, and review possible ID matches.
