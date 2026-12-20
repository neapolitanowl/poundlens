import hashlib
import json
import tempfile
from pathlib import Path
from unittest import TestCase

from poundlens.discovery.ipsa import SOURCES, profile_csv, run_discovery


class ProfileTests(TestCase):
    def test_utf8_bom_quoted_fields_and_width(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "source.csv"
            path.write_text(
                'MP,Amount,Description\nA,10.00,"a,b"\nB,,\n\nC,1\n',
                encoding="utf-8-sig",
            )
            report = profile_csv(path)
        self.assertEqual(report["columns"], ["MP", "Amount", "Description"])
        self.assertEqual(report["records"], 3)
        self.assertEqual(report["blank_rows"], 1)
        self.assertEqual(report["matching_header_width"], 2)
        self.assertEqual(report["nonmatching_width_records"], 1)
        self.assertEqual(report["column_statistics"][1]["blank_or_whitespace"], 1)

    def test_cp1252_fallback(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "source.csv"
            path.write_bytes("Header,Label\n1,£10\n".encode("cp1252"))
            report = profile_csv(path)
        self.assertEqual(report["encoding"], "cp1252")
        self.assertEqual(report["records"], 1)

    def test_html_is_rejected(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "source.csv"
            path.write_text("<!DOCTYPE html><html>Error</html>", encoding="utf-8")
            with self.assertRaises(ValueError):
                profile_csv(path)

    def test_empty_or_duplicate_headers_are_recorded(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "source.csv"
            path.write_text("ID,ID,\n1,2,3\n", encoding="utf-8")
            report = profile_csv(path)
        self.assertEqual(report["duplicate_headers"], ["ID"])
        self.assertEqual(report["blank_header_indices"], [2])

    def test_local_fixture_pipeline_preserves_raw_bytes(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            local = root / "fixtures"
            local.mkdir()
            payload = b"ID,Amount\nDO_NOT_EXPORT_ROW_VALUE,12.30\n"
            for source in SOURCES:
                (local / source.filename).write_bytes(payload)
            first = run_discovery(root, local)
            second = run_discovery(root, local)
            self.assertNotEqual(first, second)
            manifest = json.loads(first.read_text(encoding="utf-8"))
            self.assertEqual(len(manifest["sources"]), 4)
            for source in manifest["sources"]:
                self.assertEqual(source["sha256"], hashlib.sha256(payload).hexdigest())
                self.assertEqual((root / source["raw_path"]).read_bytes(), payload)
                self.assertEqual(source["acquisition"], "manual_file")
                self.assertEqual(source["profile"]["records"], 1)
            self.assertNotIn("DO_NOT_EXPORT_ROW_VALUE", first.read_text(encoding="utf-8"))

    def test_size_limit_produces_explicit_incomplete_manifest(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            local = root / "fixtures"
            local.mkdir()
            (local / SOURCES[0].filename).write_bytes(b"ID,Amount\nA,12\n")
            manifest_path = run_discovery(root, local, max_bytes=5)
            manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
            self.assertEqual(manifest["status"], "incomplete")
            self.assertEqual(manifest["summary"]["sources_profiled"], 0)
            self.assertEqual(manifest["summary"]["sources_failed"], 4)
            self.assertEqual(manifest["sources"][0]["failure_stage"], "acquisition")
            self.assertNotIn("raw_path", manifest["sources"][0])

    def test_malformed_source_preserved_and_other_sources_profiled(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            local = root / "fixtures"
            local.mkdir()
            for source in SOURCES:
                (local / source.filename).write_bytes(b"ID,Amount\nA,12\n")
            malformed = b'ID,Amount\nA,12\nB,"unterminated'
            (local / SOURCES[2].filename).write_bytes(malformed)
            manifest_path = run_discovery(root, local)
            manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
            self.assertEqual(manifest["status"], "incomplete")
            self.assertEqual(manifest["summary"]["sources_profiled"], 3)
            self.assertEqual(manifest["summary"]["sources_failed"], 1)
            failed = manifest["sources"][2]
            self.assertEqual(failed["status"], "failed")
            self.assertEqual(failed["failure_stage"], "structural_profile")
            self.assertEqual(failed["sha256"], hashlib.sha256(malformed).hexdigest())
            self.assertEqual((root / failed["raw_path"]).read_bytes(), malformed)
            self.assertNotIn("profile", failed)
            self.assertEqual(manifest["sources"][3]["status"], "profiled")
            self.assertNotIn("unterminated", manifest_path.read_text(encoding="utf-8"))
