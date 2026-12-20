"""IPSA 2025–27 observed structural contracts, not yet publication-ready semantics."""
from __future__ import annotations

import argparse
import csv
import json
import re
import sys
from collections import Counter
from dataclasses import dataclass
from datetime import datetime, timezone
from decimal import Decimal
from pathlib import Path

from poundlens.discovery.ipsa import SOURCES, file_sha256
from poundlens.money import pounds_to_pennies


@dataclass(frozen=True)
class Column:
    source: str
    name: str
    kind: str = "text"


def c(source: str, name: str, kind: str = "text") -> Column:
    return Column(source, name, kind)


# Position is part of the contract: repeated source names are intentionally
# mapped to different, unique canonical field names.
TOTAL_SPEND = (
    c("MP's name", "mp_name"),
    c("Constituency", "constituency"),
    c("Office budget", "office_budget", "amount"),
    c("Reason for budget set", "office_budget_reason"),
    c("Office spend", "office_spend", "amount"),
    c("Remaining office budget", "office_remaining", "amount"),
    c("Staffing budget", "staffing_budget", "amount"),
    c("Reason for budget set", "staffing_budget_reason"),
    c("Staffing spend", "staffing_spend", "amount"),
    c("Remaining staffing budget", "staffing_remaining", "amount"),
    c("Winding-up budget", "winding_up_budget", "amount"),
    c("Reason for budget set", "winding_up_budget_reason"),
    c("Winding-up spend", "winding_up_spend", "amount"),
    c("Remaining winding-up budget", "winding_up_remaining", "amount"),
    c("Accommodation budget", "accommodation_budget", "amount"),
    c("Reason for budget set", "accommodation_budget_reason"),
    c("Accommodation spend", "accommodation_spend", "amount"),
    c("Remaining accommodation budget", "accommodation_remaining", "amount"),
    c("Travel and subsistence (uncapped)", "travel_subsistence_uncapped", "amount"),
    c("Other costs (uncapped)", "other_costs_uncapped", "amount"),
    c("pID", "ipsa_p_id", "member_id"),
)

FINANCIAL_DATA = (
    c("MP's Name", "mp_name"),
    c("Constituency", "constituency"),
    c("Basic salary", "basic_salary", "amount"),
    c("Additional salary", "additional_salary", "amount"),
    c("Reason for additional salary", "additional_salary_reason"),
    c("Resettlement/Loss-of-office Payment", "resettlement_loss_of_office", "amount"),
    c("LALP amount", "lalp_amount", "amount"),
    c("LALP period", "lalp_period"),
    c("Connected party name", "connected_party_name"),
    c("Connected party job title", "connected_party_job_title"),
    c("Connected party full/part time", "connected_party_work_pattern"),
    c("Connected Party Employed for Whole Year", "connected_party_whole_year"),
    c("Connected party salary", "connected_party_salary_raw"),
    c("Other staff job title", "other_staff_job_title"),
    c("Other staff full/part time", "other_staff_work_pattern"),
    c("Other staff employed for the whole year", "other_staff_whole_year"),
    c("Advance loan outstanding", "advance_loan_outstanding", "amount"),
    c("Repayment of advance loan", "advance_loan_repayment", "amount"),
    c("Office deposit loan outstanding", "office_deposit_loan_outstanding", "amount"),
    c("Repayment of office deposit loan", "office_deposit_loan_repayment", "amount"),
    c("Accommodation loan outstanding", "accommodation_loan_outstanding", "amount"),
    c("Repayment of accommodation loan", "accommodation_loan_repayment", "amount"),
    c("Contingency amount applied for", "contingency_applied", "amount"),
    c("Type of request", "contingency_request_type"),
    c("Contingency amount granted", "contingency_granted", "amount"),
    c("Reward and recognition payments", "reward_recognition_payments", "amount"),
    c("Debts incurred by the MP which IPSA has written off", "debts_written_off", "amount"),
    c("pID", "ipsa_p_id", "member_id"),
)

BUSINESS_COSTS = (
    c("Parliamentary ID", "parliamentary_id", "member_id"),
    c("Year", "source_year", "enum"),
    c("Date", "claim_date_raw", "date"),
    c("Claim Number", "claim_number", "claim_id"),
    c("Name", "mp_name"),
    c("Constituency", "constituency"),
    c("Category", "category", "enum"),
    c("Cost Type", "cost_type", "enum"),
    c("Short Description", "short_description"),
    c("Details", "details"),
    c("Journey Type", "journey_type", "enum"),
    c("From", "journey_from"),
    c("To", "journey_to"),
    c("Travel", "travel_raw"),
    c("Nights", "nights_raw"),
    c("Mileage", "mileage_raw"),
    c("Amount Claimed", "amount_claimed", "amount"),
    c("Amount Paid", "amount_paid", "amount"),
    c("Amount Not Paid", "amount_not_paid", "amount"),
    c("Amount Repaid", "amount_repaid", "amount"),
    c("Status", "status", "enum"),
    c("Reason If Not Paid", "reason_not_paid"),
    c("Supply Month", "supply_month_raw"),
    c("Supply Period", "supply_period_raw"),
)

CONTRACTS = {
    "total_spend": TOTAL_SPEND,
    "financial_data": FINANCIAL_DATA,
    "business_costs": BUSINESS_COSTS,
}
CONTRACT_VERSION = "1.0.0-observed"
# These are detected, not silently converted into null or zero.
MISSING_MARKERS = {"-", "–", "—", "n/a", "na", "not applicable", "null"}
MONEY = re.compile(r"^[+-]?£?(?:[0-9]+|[0-9]{1,3}(?:,[0-9]{3})+)(?:\.[0-9]+)?$")
DATE_FORMATS = (
    (r"[0-9]{2}/[0-9]{2}/[0-9]{4}", "%d/%m/%Y"),
    (r"[0-9]{4}-[0-9]{2}-[0-9]{2}", "%Y-%m-%d"),
    (r"[0-9]{2}-[0-9]{2}-[0-9]{4}", "%d-%m-%Y"),
    (r"[0-9]{1,2}/[0-9]{1,2}/[0-9]{4}", "%d/%m/%Y"),
)


class ContractError(ValueError):
    """Raw source no longer matches the observed structural contract."""


def match_header(header: list[str], contract: tuple[Column, ...]) -> int:
    """Remove only the initial field's BOM markers before exact positional matching."""
    actual = header.copy()
    removed = 0
    if actual:
        cleaned = actual[0].lstrip("\ufeff")
        removed = len(actual[0]) - len(cleaned)
        actual[0] = cleaned
    expected = [column.source for column in contract]
    if actual != expected:
        differing = [
            index for index, (left, right) in enumerate(zip(actual, expected))
            if left != right
        ]
        raise ContractError(
            f"Header mismatch: expected {len(expected)} fields, found {len(actual)}; "
            f"differing zero-based positions: {differing}. Review the changed source schema."
        )
    return removed


def parse_candidate_pennies(value: str) -> int:
    """Audit a candidate display amount; classification is not a normalisation policy."""
    text = value.strip()
    if text.startswith("(") and text.endswith(")"):
        text = "-" + text[1:-1]
    if text.startswith("£-"):
        text = "-£" + text[2:]
    if not MONEY.fullmatch(text):
        raise ValueError("Unrecognised decimal amount format")
    return pounds_to_pennies(Decimal(text.replace("£", "").replace(",", "")))


def date_format(value: str) -> str | None:
    for pattern, fmt in DATE_FORMATS:
        if re.fullmatch(pattern, value):
            try:
                datetime.strptime(value, fmt)
                return fmt
            except ValueError:
                return None
    return None


class ColumnAudit:
    def __init__(self, column: Column):
        self.column = column
        self.counts: Counter[str] = Counter()
        self.markers: Counter[str] = Counter()
        self.values: Counter[str] = Counter()
        self.distinct: set[str] = set()
        self.date_formats: Counter[str] = Counter()

    def observe(self, raw: str) -> None:
        value = raw.strip()
        if not value:
            self.counts["blank"] += 1
            return
        if value.casefold() in MISSING_MARKERS:
            self.counts["candidate_missing_marker"] += 1
            self.markers[value.casefold()] += 1
            return
        self.counts["nonblank_nonmarker"] += 1

        if self.column.kind == "amount":
            try:
                pennies = parse_candidate_pennies(value)
            except (ValueError, ArithmeticError):
                self.counts["unparsed"] += 1
            else:
                self.counts["parsed"] += 1
                self.counts["negative" if pennies < 0 else "zero" if pennies == 0 else "positive"] += 1
        elif self.column.kind == "date":
            fmt = date_format(value)
            if fmt:
                self.date_formats[fmt] += 1
                self.counts["parsed"] += 1
            else:
                self.counts["unparsed"] += 1
        elif self.column.kind in {"member_id", "claim_id"}:
            self.distinct.add(value)
            if re.fullmatch(r"[0-9]+", value):
                self.counts["digits_only"] += 1
            else:
                self.counts["other_format"] += 1
        elif self.column.kind == "enum":
            self.values[value] += 1

    def report(self) -> dict:
        result = {
            "source": self.column.source,
            "canonical_name": self.column.name,
            "candidate_kind": self.column.kind,
            "counts": dict(self.counts),
            "candidate_missing_markers": dict(self.markers),
        }
        if self.column.kind in {"member_id", "claim_id"}:
            result.update(
                distinct_nonblank_ids=len(self.distinct),
                duplicate_occurrences=self.counts["nonblank_nonmarker"] - len(self.distinct),
            )
        elif self.column.kind == "date":
            result["recognised_date_formats"] = dict(self.date_formats)
        elif self.column.kind == "enum":
            # Never output arbitrary claim descriptions, people, or address values.
            # Restrict this view to public categorical fields with bounded cardinality.
            result["distinct_values"] = len(self.values)
            if len(self.values) <= 30 and all(len(value) <= 120 for value in self.values):
                result["value_counts"] = dict(self.values.most_common())
        return result


def audit_source(path: Path, dataset: str, expected_records: int,
                 encoding: str) -> tuple[dict, set[str]]:
    if dataset not in CONTRACTS:
        raise ContractError(f"No contract for dataset {dataset}")
    contract = CONTRACTS[dataset]
    audits = [ColumnAudit(column) for column in contract]
    records = 0
    with path.open("r", encoding=encoding, newline="") as stream:
        reader = csv.reader(stream, strict=True)
        try:
            removed = match_header(next(reader), contract)
        except StopIteration as exc:
            raise ContractError("Missing header") from exc
        for row in reader:
            if not row or not any(cell.strip() for cell in row):
                continue
            records += 1
            if len(row) != len(contract):
                raise ContractError(f"Incorrect record width at data record {records}")
            for audit, value in zip(audits, row):
                audit.observe(value)
    if records != expected_records:
        raise ContractError(f"Record count changed: expected {expected_records}, found {records}")
    ids = next(audit.distinct for audit in audits if audit.column.kind == "member_id")
    return ({
        "structural_status": "passed",
        "contract_version": CONTRACT_VERSION,
        "records": records,
        "initial_header_bom_markers_removed": removed,
        "columns": [audit.report() for audit in audits],
    }, ids)


def verified_source_path(root: Path, entry: dict) -> Path:
    candidate = (root / entry["raw_path"]).resolve()
    allowed = (root / "data/raw/ipsa").resolve()
    if not candidate.is_relative_to(allowed):
        raise ContractError("Raw source path is outside the IPSA raw data directory")
    if not candidate.is_file():
        raise ContractError(f"Raw file missing: {candidate}")
    if file_sha256(candidate) != entry["sha256"]:
        raise ContractError(f"Raw source checksum mismatch: {candidate.name}")
    if candidate.stat().st_size != entry["size_bytes"]:
        raise ContractError(f"Raw source size mismatch: {candidate.name}")
    return candidate


def compare_ids(left: set[str], right: set[str]) -> dict:
    """Compare exact trimmed tokens only; this is evidence, not identity resolution."""
    return {"left_distinct": len(left), "right_distinct": len(right),
            "intersection": len(left & right), "left_only": len(left - right),
            "right_only": len(right - left)}


def audit_manifest(repo_root: Path, manifest_path: Path) -> Path:
    root = repo_root.resolve()
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    if manifest.get("stage") != "discovery_only_not_validated_for_publication":
        raise ContractError("Expected a PoundLens discovery manifest")
    results = []
    ids_by_source: dict[str, set[str]] = {}
    entries = {entry["source_id"]: entry for entry in manifest["sources"]}
    expected_ids = {source.id for source in SOURCES}
    if len(entries) != len(manifest["sources"]) or set(entries) != expected_ids:
        raise ContractError("Discovery manifest has missing, duplicate or unexpected sources")

    for source in SOURCES:
        source_id = source.id
        entry = entries[source_id]
        result = {"source_id": source_id, "dataset": source.dataset,
                  "financial_year": source.financial_year,
                  "structural_status": "not_audited"}
        print(f"Auditing {source_id} ...", flush=True)
        try:
            if entry.get("status") != "profiled":
                raise ContractError("Discovery source did not pass profiling")
            if entry["dataset"] != source.dataset or entry["financial_year"] != source.financial_year:
                raise ContractError("Source metadata does not match expected dataset")
            path = verified_source_path(root, entry)
            audited, ids = audit_source(
                path, source.dataset, entry["profile"]["records"], entry["profile"]["encoding"]
            )
            result.update(audited)
            result["sha256"] = entry["sha256"]
            ids_by_source[source_id] = ids
            print(f"  Structural contract: PASS ({audited['records']:,} records)")
            for field in audited["columns"]:
                counts = field["counts"]
                if field["candidate_kind"] in {"amount", "date"}:
                    print(f"  {field['canonical_name']}: parsed={counts.get('parsed', 0):,}; "
                          f"blank={counts.get('blank', 0):,}; "
                          f"candidate markers={counts.get('candidate_missing_marker', 0):,}; "
                          f"unparsed={counts.get('unparsed', 0):,}")
                elif field["candidate_kind"] in {"claim_id", "member_id"}:
                    print(f"  {field['canonical_name']}: distinct={field['distinct_nonblank_ids']:,}; "
                          f"duplicate occurrences={field['duplicate_occurrences']:,}")
                elif "value_counts" in field:
                    print(f"  {field['canonical_name']}: {json.dumps(field['value_counts'], ensure_ascii=False)}")
        except (OSError, ValueError, csv.Error, KeyError) as exc:
            result["structural_status"] = "failed"
            result["error"] = str(exc)
            print(f"  Structural contract: FAIL ({exc})", file=sys.stderr)
        results.append(result)

    pairs = (("total_spend_2025-26", "financial_data_2025-26"),
             ("total_spend_2025-26", "business_costs_2025-26"),
             ("financial_data_2025-26", "business_costs_2025-26"))
    comparisons = []
    for left, right in pairs:
        if left in ids_by_source and right in ids_by_source:
            values = compare_ids(ids_by_source[left], ids_by_source[right])
            comparisons.append({"left": left, "right": right, **values})
            print(f"ID comparison {left} / {right}: {values}")

    summary = {
        "sources_structurally_passed": sum(result["structural_status"] == "passed" for result in results),
        "sources_failed": sum(result["structural_status"] != "passed" for result in results),
    }
    timestamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%fZ")
    output = root / "data/manifests/ipsa" / f"contract-audit-{timestamp}.json"
    output.parent.mkdir(parents=True, exist_ok=True)
    report = {
        "stage": "contract_and_value_audit_not_publication_approval",
        "contract_version": CONTRACT_VERSION,
        "discovery_manifest_sha256": file_sha256(manifest_path),
        "summary": summary,
        "sources": results,
        "identifier_comparisons": comparisons,
        "notes": [
            "Candidate type parsing and missing markers are observations, not transformation rules.",
            "Identifier overlap does not establish equivalence without further checks.",
            "No financial totals or claims of misconduct are calculated.",
        ],
    }
    with output.open("x", encoding="utf-8") as stream:
        json.dump(report, stream, ensure_ascii=False, indent=2)
        stream.write("\n")
    return output


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--repo-root", type=Path, default=Path.cwd())
    parser.add_argument("--manifest", type=Path, required=True)
    args = parser.parse_args()
    try:
        output = audit_manifest(args.repo_root, args.manifest)
        report = json.loads(output.read_text(encoding="utf-8"))
    except (OSError, ValueError, KeyError, csv.Error) as exc:
        print(f"Contract audit failed: {exc}", file=sys.stderr)
        return 1
    print(f"Contract audit: {output}")
    print(f"Summary: {report['summary']}")
    print("Structural contract and value observations only. No publication approval.")
    return int(report["summary"]["sources_failed"] != 0)


if __name__ == "__main__":
    raise SystemExit(main())
