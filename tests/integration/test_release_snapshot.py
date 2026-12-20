from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
import json
import shutil

from poundlens.release.verify import verify_snapshot
from poundlens.release.export import annual_total, SPEND_FIELDS

ROOT=Path(__file__).resolve().parents[2]


class ReleaseSnapshotTests(TestCase):
    def test_release_totals(self):
        self.assertTrue(verify_snapshot(ROOT/"apps/web/data"))

    def test_tampered_snapshot_fails_checksum(self):
        with TemporaryDirectory() as tmp:
            path=Path(tmp)/"data"
            shutil.copytree(ROOT/"apps/web/data",path)
            p=path/"profiles.json"
            p.write_bytes(p.read_bytes()+b" ")
            with self.assertRaisesRegex(ValueError,"Checksum mismatch"):
                verify_snapshot(path)

    def test_annual_missing_distinct_from_zero(self):
        row=dict.fromkeys(SPEND_FIELDS)
        self.assertIsNone(annual_total(row))
        row["office_spend"]=0
        self.assertEqual(annual_total(row),0)
        row["staffing_spend"]=200
        row["accommodation_spend"]=-6
        self.assertEqual(annual_total(row),194)
