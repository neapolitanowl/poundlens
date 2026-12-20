import csv
import hashlib
import json
import tempfile
from pathlib import Path
from unittest import TestCase

from poundlens.contracts.ipsa import (
    BUSINESS_COSTS, TOTAL_SPEND, CONTRACTS, ContractError, audit_manifest, audit_source,
    compare_ids, date_format, match_header, parse_candidate_pennies, verified_source_path,
)
from poundlens.discovery.ipsa import SOURCES, run_discovery


class ContractTests(TestCase):
    def test_duplicate_headers_map_to_unique_names_and_bom_is_removed(self):
        header = [field.source for field in TOTAL_SPEND]
        header[0] = "\ufeff\ufeff" + header[0]
        self.assertEqual(match_header(header, TOTAL_SPEND), 2)
        self.assertEqual(header.count("Reason for budget set"), 4)
        self.assertEqual(len({field.name for field in TOTAL_SPEND}), 21)

    def test_reordered_header_fails(self):
        header = [field.source for field in BUSINESS_COSTS]
        header[0], header[1] = header[1], header[0]
        with self.assertRaises(ContractError):
            match_header(header, BUSINESS_COSTS)

    def test_amount_candidate_exact_pennies(self):
        self.assertEqual(parse_candidate_pennies("£1,234.56"), 123456)
        self.assertEqual(parse_candidate_pennies("(£1.23)"), -123)
        self.assertEqual(parse_candidate_pennies("-0.01"), -1)
        for invalid in ("1,23", "1.001", "n/a", "unknown"):
            with self.subTest(value=invalid), self.assertRaises(ValueError):
                parse_candidate_pennies(invalid)

    def test_valid_dates_and_rejected_impossible_dates(self):
        self.assertEqual(date_format("19/12/2026"), "%d/%m/%Y")
        self.assertEqual(date_format("2026-12-19"), "%Y-%m-%d")
        self.assertIsNone(date_format("31/02/2026"))

    def test_duplicate_claim_ids_and_missing_amounts_are_reported(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "claims.csv"
            header = [field.source for field in BUSINESS_COSTS]
            with path.open("w", encoding="utf-8-sig", newline="") as stream:
                writer = csv.writer(stream)
                writer.writerow(header)
                for amount in ("12.00", "-"):
                    row = [""] * len(header)
                    row[0] = "123"
                    row[2] = "19/12/2026"
                    row[3] = "ABC-9"
                    row[16] = amount
                    row[20] = "Approved"
                    writer.writerow(row)
            report, identifiers = audit_source(path, "business_costs", 2, "utf-8-sig")
        fields = {field["canonical_name"]: field for field in report["columns"]}
        self.assertEqual(identifiers, {"123"})
        self.assertEqual(fields["claim_number"]["duplicate_occurrences"], 1)
        self.assertEqual(fields["amount_claimed"]["counts"]["candidate_missing_marker"], 1)
        self.assertEqual(fields["amount_claimed"]["counts"]["parsed"], 1)

    def test_checksum_mismatch_is_rejected(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            path = root / "data/raw/ipsa/example.csv"
            path.parent.mkdir(parents=True)
            path.write_bytes(b"header,data")
            entry = {"raw_path": str(path.relative_to(root)),
                     "sha256": hashlib.sha256(b"different").hexdigest(),
                     "size_bytes": path.stat().st_size}
            with self.assertRaises(ContractError):
                verified_source_path(root, entry)

    def test_id_comparison_reports_overlap_not_mappings(self):
        self.assertEqual(compare_ids({"1", "2"}, {"2", "3"})["intersection"], 1)

    def test_full_offline_discovery_to_contract_audit(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            local = root / "fixtures"
            local.mkdir()
            for source in SOURCES:
                contract = CONTRACTS[source.dataset]
                with (local / source.filename).open("w", encoding="utf-8-sig", newline="") as handle:
                    writer = csv.writer(handle)
                    writer.writerow([column.source for column in contract])
                    writer.writerow([
                        "123" if column.kind == "member_id" else "PRIVATE_ROW_FIXTURE"
                        if column.name == "mp_name" else "" for column in contract
                    ])
            discovery = run_discovery(root, local)
            output = audit_manifest(root, discovery)
            report = json.loads(output.read_text())
            self.assertEqual(report["summary"]["sources_structurally_passed"], 4)
            self.assertEqual(report["summary"]["sources_failed"], 0)
            self.assertEqual(len(report["identifier_comparisons"]), 3)
            self.assertTrue(all(item["intersection"] == 1 for item in report["identifier_comparisons"]))
            self.assertNotIn("PRIVATE_ROW_FIXTURE", output.read_text())
