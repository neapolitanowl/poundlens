import csv
import json
import tempfile
from pathlib import Path
from unittest import TestCase

import duckdb

from poundlens.contracts.ipsa import CONTRACTS, ContractError, audit_manifest
from poundlens.discovery.ipsa import SOURCES, run_discovery
from poundlens.warehouse.ipsa import build
from poundlens.warehouse.transform import item_values


def sample(source, **changes):
    fields = CONTRACTS[source.dataset]
    row = {field.name: ("0" if field.kind == "amount" else "") for field in fields}
    row.update({
        "ipsa_p_id": "007", "parliamentary_id": "007", "source_year": source.download_year,
        "mp_name": "Example MP", "constituency": "Example seat", "claim_number": "1",
        "category": "Office Costs", "claim_date_raw": "17/05/2025", "status": "Paid",
        "amount_claimed": "-£1.02", "amount_paid": "-£1.02", "details": "PRIVATE FIXTURE",
        "winding_up_budget": "N/A", "winding_up_spend": "N/A", "winding_up_remaining": "N/A",
        "other_costs_uncapped": "", "contingency_applied": "£1,000.00; £2.50",
        "contingency_granted": "£1,000.00; 0.00", "debts_written_off": "£2; £1.00",
    })
    row.update(changes)
    return [row[field.name] for field in fields]


class WarehouseTests(TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        self.fixture = self.root / "fixtures"
        self.fixture.mkdir()

    def manifests(self, adjustments=None):
        adjustments = adjustments or {}
        for source in SOURCES:
            defaults = [{}]
            if source.id == "business_costs_2025-26":
                defaults.extend([
                    {"amount_claimed": "4.00", "amount_paid": "4.00",
                     "constituency": "Old seat"},
                    {"parliamentary_id": "9", "claim_number": "A5", "status": "Repaid",
                     "amount_claimed": "0", "amount_paid": "0", "amount_repaid": "1.01"},
                ])
            elif source.dataset != "business_costs":
                defaults.append({"ipsa_p_id": "8", "mp_name": "Another MP"})
            with (self.fixture / source.filename).open("w", encoding="utf-8-sig", newline="") as f:
                writer = csv.writer(f)
                writer.writerow([col.source for col in CONTRACTS[source.dataset]])
                for changes in adjustments.get(source.id, defaults):
                    writer.writerow(sample(source, **changes))
        discovery = run_discovery(self.root, self.fixture)
        audit = audit_manifest(self.root, discovery)
        return discovery, audit

    def test_qualified_values_and_unknown_values(self):
        self.assertEqual(item_values("£5,760.00 (per financial year)"), [("annual_rate", 576000)])
        self.assertEqual(item_values("£4,096.82; 6,000.00"), [("amount", 409682), ("amount", 600000)])
        for value, state in [
            ("", "blank"), ("N/A", "marker"), ("Cancelled (not required)", "cancelled"),
            ("Amount not specified", "unspecified"), ("£0.00", "amount"),
        ]:
            self.assertEqual(item_values(value), [(state, 0 if state == "amount" else None)])
        for raw in ("£25; ", "£3.208", "TBC", "£1,2"):
            with self.assertRaises(ValueError):
                item_values(raw)

    def test_preserves_grain_signed_money_and_distinct_states(self):
        _, audit = self.manifests()
        result = build(self.root, audit)
        checks = json.loads((result / "checks.json").read_text())
        self.assertEqual(checks["total_loaded"], 8)
        self.assertFalse(checks["publication_approved"])
        self.assertNotIn("Example MP", json.dumps(checks))
        self.assertNotIn("PRIVATE FIXTURE", json.dumps(checks))
        with duckdb.connect(str(result / "poundlens.duckdb"), read_only=True) as db:
            self.assertEqual(db.execute("""
                SELECT line_count, member_ids, distinct_rows FROM repeated_numbers
            """).fetchall(), [(2, 1, 2)])
            self.assertEqual(db.execute("""
                SELECT coverage, member_id FROM id_coverage ORDER BY financial_year, member_id
            """).fetchall(), [
                ("shared_id", "007"), ("annual_only", "8"), ("claims_only", "9"),
                ("no_annual_source", "007"),
            ])
            self.assertEqual(db.execute("""
                SELECT amount_paid_pence, amount_repaid_pence FROM claim_lines
                WHERE financial_year='2025-26' ORDER BY record_no
            """).fetchall(), [(-102, 0), (400, 0), (0, 101)])
            self.assertEqual(db.execute("SELECT count(*) FROM identity_differences").fetchone(), (1,))
            self.assertEqual(db.execute("""
                SELECT count(*) FROM claim_lines WHERE outside_source_year
            """).fetchone(), (1,))
            self.assertEqual(db.execute("""
                SELECT other_costs_uncapped_pence, office_spend_pence, winding_up_budget_pence
                FROM annual_spend WHERE ipsa_p_id='007'
            """).fetchone(), (None, 0, None))
            self.assertEqual(db.execute("""
                SELECT amount_pence FROM financial_items WHERE ipsa_p_id='007'
                AND field_name='contingency_granted' ORDER BY item_no
            """).fetchall(), [(100000,), (0,)])

    def test_exact_repeats_are_counted_and_kept(self):
        _, audit = self.manifests({"business_costs_2025-26": [{}, {}]})
        checks = json.loads((build(self.root, audit) / "checks.json").read_text())
        self.assertEqual(checks["claims"][0]["lines"], 2)
        self.assertEqual(checks["claims"][0]["repeated_full_rows"], 1)

    def test_mismatched_manifest_is_rejected(self):
        discovery, audit = self.manifests()
        discovery.write_text(discovery.read_text() + " ")
        with self.assertRaisesRegex(ContractError, "No matching discovery"):
            build(self.root, audit)

    def test_tampered_data_is_rejected(self):
        discovery, audit = self.manifests()
        path = self.root / json.loads(discovery.read_text())["sources"][2]["raw_path"]
        path.write_bytes(b"tampered")
        with self.assertRaisesRegex(ContractError, "checksum"):
            build(self.root, audit)

    def test_incomplete_audit_is_rejected(self):
        _, audit = self.manifests()
        data = json.loads(audit.read_text())
        data["sources"][1]["structural_status"] = "failed"
        audit.write_text(json.dumps(data))
        with self.assertRaises(ContractError):
            build(self.root, audit)

    def test_invalid_amount_or_year_aborts_and_leaves_old_build(self):
        _, original = self.manifests()
        saved = build(self.root, original)
        saved_bytes = (saved / "checks.json").read_bytes()
        for key, values in [
            ("business_costs_2025-26", {"amount_paid": ""}),
            ("business_costs_2025-26", {"source_year": "26_27"}),
            ("business_costs_2025-26", {"amount_paid": "£3.00"}),
            ("financial_data_2025-26", {"contingency_granted": "UK pounds"}),
            ("total_spend_2025-26", {"office_budget": "25.00"}),
        ]:
            with self.subTest(key=key, values=values):
                _, audit = self.manifests({key: [values]})
                with self.assertRaises(ContractError):
                    build(self.root, audit)
        self.assertEqual(list(saved.parent.iterdir()), [saved])
        self.assertEqual((saved / "checks.json").read_bytes(), saved_bytes)
