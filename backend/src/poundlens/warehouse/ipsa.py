"""Build a local, review-only DuckDB from one paired IPSA audit and discovery run."""

import argparse
import csv
import json
import sys
import tempfile
from datetime import datetime, timezone
from pathlib import Path

import duckdb

from poundlens.contracts.ipsa import CONTRACT_VERSION, ContractError, verified_source_path
from poundlens.discovery.ipsa import SOURCES, file_sha256

from .checks import report
from .schema import create_tables, create_views
from .transform import stage_source

MODEL_VERSION = "1"


def entries_by_id(manifest):
    items = manifest["sources"]
    index = {item["source_id"]: item for item in items}
    if len(index) != len(items) or set(index) != {source.id for source in SOURCES}:
        raise ContractError("Missing, duplicate or unexpected sources")
    return index


def inputs(root, audit_path):
    audit_digest = file_sha256(audit_path)
    audit = json.loads(audit_path.read_text(encoding="utf-8"))
    if (audit["stage"] != "contract_and_value_audit_not_publication_approval"
            or audit["contract_version"] != CONTRACT_VERSION
            or audit["summary"] != {"sources_structurally_passed": len(SOURCES), "sources_failed": 0}):
        raise ContractError("Expected a successful, compatible contract audit")
    digest = audit["discovery_manifest_sha256"]
    folder = root / "data/manifests/ipsa"
    discovery = next((p for p in folder.glob("discovery-*.json") if file_sha256(p) == digest), None)
    if discovery is None:
        raise ContractError("No matching discovery manifest. Check the original discovery JSON.")
    manifest = json.loads(discovery.read_text(encoding="utf-8"))
    if (manifest["stage"] != "discovery_only_not_validated_for_publication"
            or manifest["status"] != "all_profiled" or manifest["schema_version"] != 1):
        raise ContractError("Expected a complete discovery manifest")
    snapshots = entries_by_id(manifest)
    audits = entries_by_id(audit)
    verified = []
    for source in SOURCES:
        entry, check = snapshots[source.id], audits[source.id]
        if (entry["status"] != "profiled" or check["structural_status"] != "passed"
                or check["contract_version"] != CONTRACT_VERSION
                or check["sha256"] != entry["sha256"]
                or check["records"] != entry["profile"]["records"]
                or check["dataset"] != entry["dataset"] or entry["dataset"] != source.dataset
                or check["financial_year"] != entry["financial_year"]
                or entry["financial_year"] != source.financial_year
                or entry["source_url"] != source.url
                or entry["acquisition"] not in {"official_http", "manual_file"}):
            raise ContractError(f"Audit metadata disagrees with discovery for {source.id}")
        path = verified_source_path(root, entry)
        verified.append((source, entry, path))
    if file_sha256(audit_path) != audit_digest or file_sha256(discovery) != digest:
        raise ContractError("Input manifests changed during verification")
    return digest, audit_digest, verified


def build(root: Path, audit_path: Path, *, progress=None) -> Path:
    root = root.resolve()
    discovery_digest, audit_digest, snapshots = inputs(root, audit_path)
    destination = root / "data/processed/ipsa"
    destination.mkdir(parents=True, exist_ok=True)
    # Write into a private working directory. A failure leaves all earlier builds intact.
    with tempfile.TemporaryDirectory(dir=destination, prefix=".building-") as temporary:
        staging = Path(temporary) / "result"
        staging.mkdir()
        database = staging / "poundlens.duckdb"
        with duckdb.connect(str(database), config={"threads": 2}) as db:
            db.execute("BEGIN TRANSACTION")
            create_tables(db)
            db.execute("INSERT INTO provenance VALUES (?, ?, ?, ?, false)", [
                discovery_digest, audit_digest, CONTRACT_VERSION, MODEL_VERSION,
            ])
            for source, entry, path in snapshots:
                if progress is not None:
                    progress(f"Loading {source.id} ({entry['profile']['records']:,} rows)")
                stage_source(db, source, entry, path)
            create_views(db)
            checks = report(db)
            db.execute("COMMIT")
        with duckdb.connect(str(database), read_only=True) as db:
            if report(db) != checks:
                raise ContractError("The saved database does not reproduce the checks")
        (staging / "checks.json").write_text(
            json.dumps(checks, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )
        stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%fZ")
        output = destination / f"build-{stamp}"
        staging.rename(output)
    return output


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--audit", required=True, type=Path)
    args = parser.parse_args()
    try:
        output = build(Path.cwd(), args.audit, progress=lambda msg: print(msg, flush=True))
        results = json.loads((output / "checks.json").read_text(encoding="utf-8"))
    except (OSError, csv.Error, ValueError, KeyError, TypeError, duckdb.Error) as exc:
        print(f"IPSA staging failed. {exc}", file=sys.stderr)
        return 1
    print(f"Loaded {results['total_loaded']:,} source rows from {len(results['sources'])} files")
    for row in results["claims"]:
        print(f"{row['financial_year']} | {row['lines']:,} lines | "
              f"{row['distinct_numbers']:,} distinct claim numbers | "
              f"{row['outside_year_dates']:,} dates outside the file year")
    count = sum(budget["checked"] for budget in results["annual_budget_checks"])
    print(f"Arithmetic checks passed for {count:,} budget balances and all claim lines.")
    for row in results["id_coverage"]:
        if row["coverage"] in {"annual_only", "claims_only"}:
            print(f"{row['financial_year']} | {row['ids']:,} {row['coverage']} IDs to review")
    print("Local QA build only. Review the identifiers and missing values before publication.")
    print(f"Database  {output / 'poundlens.duckdb'}")
    print(f"QA report {output / 'checks.json'}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
