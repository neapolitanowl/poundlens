# Parliament member identities

The IPSA warehouse has annual spending, financial disclosures, and claim lines. This stage enriches a versioned copy with official UK Parliament histories. It does not change the original database or raw IPSA records.

## Run

From the repository root, use the database path printed by the previous IPSA build. For example:

```bash
bash scripts/enrich-parliament.sh data/processed/ipsa/build-20261219T172437989938Z/poundlens.duckdb
```

The free Members API accepts at most 20 IDs per history request. The script runs both test suites and downloads the necessary history batches. It may take a few minutes, depending on the API. It stores the responses and a manifest under `data/raw/parliament/history-<UTC timestamp>/`. A successful manifest includes every requested batch, the exact URL, response SHA-256, retrieval time, and returned IDs. If the download fails, run again later. Partial snapshots are retained for diagnosis.

To reuse a complete snapshot, including the optional PoundLens QA snapshot, pass its manifest as the second argument. This runs offline.

```bash
bash scripts/enrich-parliament.sh path/to/ipsa/poundlens.duckdb path/to/parliament/manifest.json
```

Outputs are written to a new `data/processed/ipsa/enriched-<UTC timestamp>/` directory. The database contains the original IPSA tables plus the Parliament tables. The `identity-checks.json` report summarises coverage and label comparisons. Both the original and enriched databases should remain outside Git.

## Evidence and methodology

- Every distinct IPSA parliamentary ID is requested, including IDs for former MPs.
- `parliament_members` records each requested ID and whether its history was returned. `parliament_names`, `parliament_memberships`, and `parliament_parties` retain the official historical date intervals. House 1 is the Commons and House 2 is the Lords.
- `parliament_label_checks` compares each distinct IPSA name and constituency combination to the returned history. A match requires the name and seat to both appear in that member's history, though they may belong to different dates. Comparison ignores case, punctuation, simple leading honorifics, and IPSA's BC/CC suffixes. Label differences remain visible. Two specific name differences (IDs 4124 and 4384) have been reviewed using the IPSA source ID and seat, the official Parliament career page and the Parliament identity index. The corresponding records can receive a separate reviewed_alias status if the ID, name and seat still corroborate the review. See `parliament_reviewed_aliases` for the evidence. The original strict name_matches value remains false. This check is evidence of identity and does not establish the correct seat or name on a particular transaction date.
- `parliament_member_years` keeps one row for each IPSA ID and financial year, including annual-only and claims-only IDs. Its Commons service count uses the union of recorded calendar days, assuming inclusive date endpoints. Open periods end at the earliest of the financial year end and the common API retrieval date. This is an approximate calendar-day count, not an IPSA entitlement or claim-publication denominator.
- All observed party affiliations are retained. A year can contain several parties or missing party information. Conflicting same-day affiliations are flagged. Do not assign all annual expenses to the latest party or divide a financial-year total between parties using assumed dates.
- Former members can have records after leaving office. No Commons service during the financial year does not imply improper expenses. Treat post-service entries and gaps in historical records as separate review categories.
- The original IPSA data remains intact. A member who receives no history is retained with missing identity and unknown service days. The report confirms that labels account for every source record. Neither source is used to infer wrongdoing.

## Inspect

```sql
SELECT * FROM parliament_label_checks WHERE match_status <> 'matched';
SELECT * FROM parliament_member_years WHERE commons_service_days = 0;
SELECT * FROM parliament_member_years WHERE party_status = 'multiple_parties';
SELECT * FROM parliament_memberships WHERE member_id = '4851' ORDER BY start_date;
```

Use the actual new database path when opening DuckDB. For example, use the project's `.venv/bin/python` and `duckdb.connect(path, read_only=True)`.

## Attribution

[UK Parliament Members API](https://members-api.parliament.uk/), endpoint [Members/History](https://members-api.parliament.uk/swagger/v1/swagger.json).

Contains Parliamentary information licensed under the [Open Parliament Licence v3.0](https://www.parliament.uk/site-information/copyright-parliament/open-parliament-licence/).

The licence has exemptions, including personal data and certain third-party rights. The database includes public professional member names, parliamentary roles, and party history. The pipeline does not retrieve private addresses, personal contact records, or portrait images. Review data protection and licence requirements before public release.

IPSA attribution is unchanged. Contains public sector information licensed under the Open Government Licence v3.0.

This is a local identity review dataset. The next stage will resolve any remaining label differences, document annual-versus-claim reconciliation, and define the public comparison measures.
