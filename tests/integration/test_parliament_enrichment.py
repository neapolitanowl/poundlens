import csv
import json
import tempfile
from datetime import date
from pathlib import Path
from unittest import TestCase

import duckdb

from poundlens.contracts.ipsa import CONTRACTS, audit_manifest
from poundlens.discovery.ipsa import SOURCES, file_sha256, run_discovery
from poundlens.parliament.enrich import build
from poundlens.parliament.history import batches, capture, load, validate
from poundlens.parliament.identity import classify, coverage
from poundlens.warehouse.ipsa import build as build_ipsa

from test_ipsa_warehouse import sample


def membership(start, end, house=1, seat="Seat", seat_id=12):
    return dict(house=house, membershipFrom=seat, membershipFromId=seat_id,
                membershipStartDate=start, membershipEndDate=end)


def party(start, end, pid=1):
    return dict(startDate=start, endDate=end, party=dict(id=pid, name=f"Party {pid}", abbreviation=str(pid)))


def history(i=7, *, memberships=None, parties=None, name="Dr Jane Sample"):
    return {
        "id": i, "nameHistory": [dict(startDate="2020-01-01", endDate=None,
                                     nameDisplayAs=name, nameListAs="Sample, Jane")],
        "houseMembershipHistory": memberships if memberships is not None else [
            membership("2024-07-04", None)],
        "partyHistory": parties if parties is not None else [party("2024-07-04", None)],
    }


class HistoryTests(TestCase):
    def test_batch_limit_and_exact_ids(self):
        self.assertEqual([len(g) for g in batches(list(range(1, 688)))], [20]*34+[7])
        for value in [[{"value": history(8)}], [{"value": history()}, {"value": history()}]]:
            with self.assertRaises(ValueError):
                validate(value, [7])
        self.assertEqual(validate([], [7]), {})

    def test_match_historical_and_normalised_seat_without_fuzzy_match(self):
        h = history(memberships=[membership("2020-01-01", "2024-05-30", seat="Old, Seat"),
                                 membership("2024-07-04", None)])
        self.assertEqual(classify(h, "Jane Sample", "Old Seat BC"), ("matched", True, True))
        self.assertEqual(classify(h, "Janet Sample", "Seat CC"), ("review_labels", False, True))
        self.assertEqual(classify(None, "Jane Sample", "Seat CC"), ("missing_member", False, False))

    def test_reviewed_alias_is_limited_to_corroborating_member_and_seat(self):
        h = history(4384, memberships=[membership("2024-07-04", None,
            seat="Kingswinford and South Staffordshire")], name="Mike Wood")
        self.assertEqual(classify(h, "Mike J Wood", "Kingswinford and South Staffordshire CC"),
                         ("reviewed_alias", False, True))
        self.assertEqual(classify(h, "Mike P Wood", "Kingswinford and South Staffordshire CC")[0],
                         "review_labels")
        h["id"] = 9
        self.assertEqual(classify(h, "Mike J Wood", "Kingswinford and South Staffordshire CC")[0],
                         "review_labels")

    def test_party_switch_same_day_and_overlapping_commons_period(self):
        h = history(memberships=[membership("2025-04-01","2025-04-10"),
                                 membership("2025-04-10","2025-04-15", seat_id=13)],
                    parties=[party("2025-04-01","2025-04-10"),
                             party("2025-04-10", None, 2)])
        self.assertEqual(coverage(h, "2025-26", date(2025, 5, 1)),
                         (31, 15, "multiple_parties", 0, 1, 1))

    def test_lords_only_and_missing_history_are_distinct(self):
        self.assertEqual(coverage(history(memberships=[membership("2025-04-01",None,2)]),
                                  "2025-26", date(2026, 12, 19))[1:3], (0, "no_commons_service"))
        self.assertEqual(coverage(None, "2025-26", date(2026, 12, 19))[1:3], (None, "missing_history"))

    def test_current_year_caps_service_and_pre_service_party_is_excluded(self):
        h = history(memberships=[membership("2026-04-03",None)],
                    parties=[party("2025-04-01","2026-04-02",2),
                             party("2026-04-03",None)])
        self.assertEqual(coverage(h, "2026-27", date(2026, 4, 5)),
                         (5, 3, "single_party", 0, 0, 0))

    def test_snapshot_tampering_and_different_ids(self):
        with tempfile.TemporaryDirectory() as temp:
            path = capture(Path(temp)/"snapshot", [7],
                           fetch_batch=lambda ids: json.dumps([{"value":history()}]).encode(),
                           progress=lambda _: None)
            self.assertEqual(list(load(path, [7])[1]), [7])
            with self.assertRaises(ValueError):
                load(path, [8])
            (path.parent/"batch-001.json").write_text("[]")
            with self.assertRaisesRegex(ValueError, "checksum"):
                load(path, [7])

    def test_full_enrichment_preserves_input_and_missing_ids(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            fixture = root/"fixtures"
            fixture.mkdir()
            for source in SOURCES:
                with (fixture/source.filename).open("w",newline="",encoding="utf-8") as f:
                    writer = csv.writer(f)
                    writer.writerow([field.source for field in CONTRACTS[source.dataset]])
                    writer.writerow(sample(source, ipsa_p_id="7", parliamentary_id="7",
                                           mp_name="Jane Sample", constituency="Seat CC"))
                    if source.dataset=="business_costs":
                        writer.writerow(sample(source, parliamentary_id="8", mp_name="Another MP"))
            discovery = run_discovery(root, fixture)
            audit = audit_manifest(root, discovery)
            input_db = build_ipsa(root, audit)/"poundlens.duckdb"
            digest = file_sha256(input_db)
            snapshot = capture(root/"histories", [7,8],
                               fetch_batch=lambda ids: json.dumps([{"value":history()}]).encode(),
                               progress=lambda _: None)
            output = build(root, input_db, snapshot)
            summary = json.loads((output/"identity-checks.json").read_text())
            self.assertEqual(summary["source_rows"], 6)
            self.assertEqual(summary["histories_found"], 1)
            self.assertEqual(file_sha256(input_db), digest)
            self.assertFalse(summary["publication_approved"])
            with duckdb.connect(str(output/"poundlens.duckdb"), read_only=True) as db:
                self.assertEqual(db.execute("SELECT count(*) FROM claim_lines").fetchone(), (4,))
                self.assertEqual(db.execute("""
                    SELECT DISTINCT identity_status,commons_service_days FROM parliament_member_years
                    WHERE member_id='8'
                """).fetchall(), [("missing_member",None)])
                self.assertEqual(db.execute("""
                    SELECT DISTINCT identity_status FROM parliament_member_years WHERE member_id='7'
                """).fetchall(), [("matched",)])
