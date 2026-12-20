"""Build a separate, versioned database with official Parliament histories."""
import argparse
import json
import re
import shutil
import sys
import tempfile
from datetime import datetime, timezone
from pathlib import Path

import duckdb

from poundlens.discovery.ipsa import file_sha256
from poundlens.warehouse.checks import report
from poundlens.warehouse.transform import insert_batch

from .history import API, LICENCE, capture, load, interval
from .identity import REVIEWED_ALIASES, classify, coverage

ATTRIBUTION = "Contains Parliamentary information licensed under the Open Parliament Licence v3.0."


def required_ids(db):
    values = db.execute("SELECT DISTINCT member_id FROM id_coverage").fetchall()
    result = set()
    for (value,) in values:
        if not re.fullmatch(r"[1-9][0-9]{0,9}", value) or int(value) > 2147483647:
            raise ValueError("IPSA identifier needs an explicit Parliament ID mapping")
        result.add(int(value))
    if not result:
        raise ValueError("The IPSA database has no IDs")
    return sorted(result)


def create_tables(db):
    db.execute("""
        CREATE TABLE parliament_provenance (
            ipsa_database_sha256 VARCHAR, history_manifest_sha256 VARCHAR,
            history_as_of DATE, source_url VARCHAR, licence_url VARCHAR,
            publication_approved BOOLEAN
        );
        CREATE TABLE parliament_members (
            member_id VARCHAR PRIMARY KEY, history_found BOOLEAN, career_url VARCHAR
        );
        CREATE TABLE parliament_names (
            member_id VARCHAR, ordinal INTEGER, start_date DATE, end_date DATE,
            display_name VARCHAR, list_name VARCHAR,
            PRIMARY KEY (member_id, ordinal)
        );
        CREATE TABLE parliament_memberships (
            member_id VARCHAR, ordinal INTEGER, house INTEGER, constituency_id INTEGER,
            constituency VARCHAR, start_date DATE, end_date DATE,
            PRIMARY KEY (member_id, ordinal)
        );
        CREATE TABLE parliament_parties (
            member_id VARCHAR, ordinal INTEGER, party_id INTEGER, party_name VARCHAR,
            party_abbreviation VARCHAR, start_date DATE, end_date DATE,
            PRIMARY KEY (member_id, ordinal)
        );
        CREATE TABLE parliament_reviewed_aliases (
            member_id VARCHAR, ipsa_name VARCHAR, parliament_name VARCHAR,
            constituency VARCHAR, career_url VARCHAR, reference_url VARCHAR,
            reviewed_on VARCHAR, PRIMARY KEY (member_id, ipsa_name)
        );
        CREATE TABLE parliament_label_checks (
            source_id VARCHAR, financial_year VARCHAR, member_id VARCHAR,
            ipsa_name VARCHAR, ipsa_constituency VARCHAR, source_lines BIGINT,
            match_status VARCHAR, name_matches BOOLEAN, seat_matches BOOLEAN,
            PRIMARY KEY (source_id, member_id, ipsa_name, ipsa_constituency)
        );
        CREATE TABLE parliament_member_years (
            financial_year VARCHAR, member_id VARCHAR, coverage VARCHAR,
            identity_status VARCHAR, elapsed_period_days INTEGER, commons_service_days INTEGER,
            party_status VARCHAR, unknown_party_days INTEGER, overlapping_party_days INTEGER,
            overlapping_constituency_days INTEGER,
            PRIMARY KEY (financial_year, member_id)
        );
    """)


def stage(db, ids, histories, as_of):
    tables = {name: [] for name in (
        "parliament_members", "parliament_names", "parliament_memberships", "parliament_parties",
        "parliament_label_checks", "parliament_member_years",
    )}
    for i in ids:
        h = histories.get(i)
        key = str(i)
        tables["parliament_members"].append((key, h is not None, f"https://members.parliament.uk/member/{i}/career" if h else None))
        if h is None:
            continue
        for index, row in enumerate(h["nameHistory"], 1):
            tables["parliament_names"].append((
                key, index, *interval(row, "startDate", "endDate"),
                row.get("nameDisplayAs"), row.get("nameListAs"),
            ))
        for index, row in enumerate(h["houseMembershipHistory"], 1):
            tables["parliament_memberships"].append((
                key, index, row["house"], row.get("membershipFromId"), row.get("membershipFrom"),
                *interval(row, "membershipStartDate", "membershipEndDate"),
            ))
        for index, row in enumerate(h["partyHistory"], 1):
            p = row["party"] or {}
            tables["parliament_parties"].append((
                key, index, p.get("id"), p.get("name"), p.get("abbreviation"),
                *interval(row, "startDate", "endDate"),
            ))
    labels = db.execute("""
        WITH all_labels AS (
          SELECT source_id, financial_year, ipsa_p_id AS member_id, mp_name, constituency FROM annual_spend
          UNION ALL
          SELECT source_id, financial_year, ipsa_p_id, mp_name, constituency FROM annual_finance
          UNION ALL
          SELECT source_id, financial_year, parliamentary_id, mp_name, constituency FROM claim_lines
        )
        SELECT source_id, financial_year, member_id, mp_name, constituency, count(*)
        FROM all_labels GROUP BY ALL ORDER BY ALL
    """).fetchall()
    states = {}
    for source, year, key, name, seat, n in labels:
        result = classify(histories.get(int(key)), name, seat)
        tables["parliament_label_checks"].append((source, year, key, name, seat, n, *result))
        states.setdefault((year, key), set()).add(result[0])
    for year, key, ipsa_coverage in db.execute("""
        SELECT financial_year, member_id, coverage FROM id_coverage ORDER BY financial_year, member_id
    """).fetchall():
        matches = states[year, key]
        status = ("reviewed_alias" if matches <= {"matched", "reviewed_alias"} and "reviewed_alias" in matches
                  else next(iter(matches)) if len(matches) == 1 else "review_labels")
        tables["parliament_member_years"].append((
            year, key, ipsa_coverage, status, *coverage(histories.get(int(key)), year, as_of),
        ))
    applied = {row[2] for row in tables["parliament_label_checks"] if row[6]=="reviewed_alias"}
    tables["parliament_reviewed_aliases"] = [(str(a[0]),*a[1:]) for a in REVIEWED_ALIASES
                                             if str(a[0]) in applied]
    for table, rows in tables.items():
        for i in range(0, len(rows), 512):
            insert_batch(db, {table: rows[i:i+512]})


def rows(db, query):
    cursor = db.execute(query)
    cols = [c[0] for c in cursor.description]
    return [dict(zip(cols, row, strict=True)) for row in cursor.fetchall()]


def checks(db):
    year_count = db.execute("SELECT count(*) FROM id_coverage").fetchone()[0]
    if year_count != db.execute("SELECT count(*) FROM parliament_member_years").fetchone()[0]:
        raise ValueError("Parliament member-year coverage differs from IPSA")
    original = report(db)
    if db.execute("SELECT sum(source_lines) FROM parliament_label_checks").fetchone()[0] != original["total_loaded"]:
        raise ValueError("Identity observations do not account for every original row")
    return {
        "stage": "identity_review", "publication_approved": False,
        "attribution": ATTRIBUTION, "licence": LICENCE, "source": API,
        "history_as_of": str(db.execute("SELECT history_as_of FROM parliament_provenance").fetchone()[0]),
        "source_rows": original["total_loaded"],
        "distinct_ids": db.execute("SELECT count(*) FROM parliament_members").fetchone()[0],
        "histories_found": db.execute("SELECT count(*) FROM parliament_members WHERE history_found").fetchone()[0],
        "member_years": year_count,
        "label_checks": rows(db, """
            SELECT match_status, count(*) AS distinct_labels, sum(source_lines) AS source_lines,
                   count(DISTINCT member_id) AS ids
            FROM parliament_label_checks GROUP BY ALL ORDER BY match_status
        """),
        "identity_by_year": rows(db, """
            SELECT financial_year, identity_status, count(*) AS ids
            FROM parliament_member_years GROUP BY ALL ORDER BY ALL
        """),
        "service_by_year": rows(db, """
            SELECT financial_year, count(*) AS ids,
                   count(*) FILTER (WHERE commons_service_days=0) AS no_service,
                   count(*) FILTER (WHERE commons_service_days=elapsed_period_days AND elapsed_period_days>0) AS full_period,
                   count(*) FILTER (WHERE commons_service_days>0 AND commons_service_days<elapsed_period_days) AS part_period,
                   count(*) FILTER (WHERE commons_service_days IS NULL) AS missing_history
            FROM parliament_member_years GROUP BY ALL ORDER BY financial_year
        """),
        "party_history_by_year": rows(db, """
            SELECT financial_year, party_status, count(*) AS ids
            FROM parliament_member_years GROUP BY ALL ORDER BY ALL
        """),
        "unmatched_annual_claim_coverage": rows(db, """
            SELECT financial_year, coverage, identity_status, party_status,
                   count(*) AS ids,
                   count(*) FILTER (WHERE commons_service_days=0) AS no_service
            FROM parliament_member_years WHERE coverage IN ('annual_only','claims_only')
            GROUP BY ALL ORDER BY ALL
        """),
    }


def build(root, original, snapshot=None):
    original = original.resolve()
    digest = file_sha256(original)
    with duckdb.connect(str(original), read_only=True) as db:
        if db.execute("SELECT model_version, publication_approved FROM provenance").fetchall() != [("1", False)]:
            raise ValueError("Expected the original PoundLens IPSA warehouse")
        if db.execute("SELECT count(*) FROM information_schema.tables WHERE table_name='parliament_provenance'").fetchone()[0]:
            raise ValueError("Select the original IPSA warehouse, without Parliament enrichment")
        ids = required_ids(db)
        original_checks = report(db)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%fZ")
    if snapshot is None:
        print(f"Retrieving histories for {len(ids)} distinct member IDs", flush=True)
        snapshot = capture(root / "data/raw/parliament" / f"history-{stamp}", ids,
                           progress=lambda text: print(text, flush=True))
    snapshot = snapshot.resolve()
    _, histories, as_of = load(snapshot, ids)
    dest = root / "data/processed/ipsa"
    dest.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=dest, prefix=".enriching-") as work:
        output = Path(work) / "result"
        output.mkdir()
        copy = output / "poundlens.duckdb"
        shutil.copy2(original, copy)
        if file_sha256(copy) != digest or file_sha256(original) != digest:
            raise ValueError("Original IPSA database changed during copying")
        with duckdb.connect(str(copy), config={"threads": 2}) as db:
            db.execute("BEGIN TRANSACTION")
            create_tables(db)
            db.execute("INSERT INTO parliament_provenance VALUES (?,?,?,?,?,false)",
                       [digest, file_sha256(snapshot), as_of, API, LICENCE])
            stage(db, ids, histories, as_of)
            results = checks(db)
            if report(db) != original_checks:
                raise ValueError("IPSA checks changed after enrichment")
            db.execute("COMMIT")
        with duckdb.connect(str(copy), read_only=True) as db:
            if checks(db) != results:
                raise ValueError("Enriched database failed the readback check")
        (output / "identity-checks.json").write_text(json.dumps(results, indent=2) + "\n", encoding="utf-8")
        target = dest / f"enriched-{stamp}"
        output.rename(target)
    return target


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--database", required=True, type=Path)
    parser.add_argument("--snapshot", type=Path, help="Reuse a verified Parliament manifest instead of fetching")
    options = parser.parse_args()
    try:
        result = build(Path.cwd(), options.database, options.snapshot)
        summary = json.loads((result / "identity-checks.json").read_text())
    except (ValueError, OSError, KeyError, TypeError, duckdb.Error) as exc:
        print(f"Parliament enrichment failed: {exc}", file=sys.stderr)
        return 1
    print(f"Histories found: {summary['histories_found']}/{summary['distinct_ids']}")
    print(f"Member-year records: {summary['member_years']:,}")
    for row in summary["identity_by_year"]:
        print(f"{row['financial_year']} | {row['identity_status']} | {row['ids']} IDs")
    for row in summary["service_by_year"]:
        print(f"{row['financial_year']} | {row['no_service']} with no Commons service | "
              f"{row['part_period']} with partial-period service")
    print(f"IPSA rows preserved: {summary['source_rows']:,}")
    print(f"Database: {result / 'poundlens.duckdb'}")
    print(f"Identity review report: {result / 'identity-checks.json'}")
    print("Local QA only. Review remaining labels and period/party coverage before public comparisons.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
