import datetime as dt
import importlib.util
import json
from pathlib import Path
import sys
import tempfile
import unittest

SCRIPTS=Path(__file__).resolve().parents[2]/"scripts"
sys.path.insert(0,str(SCRIPTS))
def load(name):
    spec=importlib.util.spec_from_file_location(name,SCRIPTS/(name+".py"))
    m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
history=load("archive-public-records")
refresh=load("refresh-transparency")
analytics=load("analytics-snapshot")
class HistoryTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory()
        self.web=Path(self.temp.name)
        self.archive=self.web/"transparency/history";self.archive.mkdir(parents=True)
        (self.archive/"index.json").write_text('{"schema":1,"entries":[]}')
    def tearDown(self):
        self.temp.cleanup()
    def donor(self,quarter="2025 Q1"):
        return {"schema":1,"quarter":quarter,"captured":"2026-12-21","source":"https://search.electoralcommission.org.uk/Search","scope":"Fixture","rows":[{"reference":"C1234567","party":"Example","unit":"Central","donor":"Example","donorStatus":"Individual","type":"Cash","amount":12345,"accepted":"2025-01-02","received":"2025-01-02"}]}
    def raw(self,d):
        return json.dumps(d).encode()
    def test_retains_distinct_editions_and_deduplicates_identical_content(self):
        first=self.donor()
        self.assertEqual(history.add(self.web,[("donors",self.raw(first))]),1)
        self.assertEqual(history.add(self.web,[("donors",self.raw(first))]),0)
        second=self.donor("2025 Q2");second["rows"][0]["amount"]=54321
        self.assertEqual(history.add(self.web,[("donors",self.raw(second))]),1)
        index,paths=history.verify(self.web)
        self.assertEqual(len(index["entries"]),2)
        self.assertEqual(len(paths),3)
        published=[json.loads((self.web/p).read_text()) for p in paths if p.endswith(".json") and not p.endswith("index.json")]
        self.assertEqual({d["rows"][0]["amount"] for d in published},{12345,54321})
    def test_detects_tampered_archive_or_unexpected_file(self):
        history.add(self.web,[("donors",self.raw(self.donor()))])
        f=next(self.archive.glob("donors-*.json"))
        data=f.read_bytes();f.write_bytes(data+b" ")
        with self.assertRaises(ValueError):history.verify(self.web)
        f.write_bytes(data);(self.archive/"raw.json").write_text("{}")
        with self.assertRaises(ValueError):history.verify(self.web)
    def test_rejects_unreviewed_donor_fields_and_invalid_urls(self):
        d=self.donor();d["rows"][0]["address"]="private"
        with self.assertRaises(ValueError):history.add(self.web,[("donors",self.raw(d))])
        d=self.donor();d["source"]="javascript:alert(1)"
        with self.assertRaises(ValueError):history.add(self.web,[("donors",self.raw(d))])
        self.assertEqual(history.verify(self.web)[0]["entries"],[])
    def test_contract_historical_window_and_future_guard(self):
        start,end=refresh.capture_window(7,"2025-01-08")
        self.assertEqual(start.date(),dt.date(2025,1,1))
        self.assertEqual(end.date(),dt.date(2025,1,8))
        with self.assertRaises(ValueError):refresh.capture_window(7,"2099-01-01")
    def test_daily_aggregate_privacy_and_no_fabricated_days(self):
        d=analytics.history_snapshot(dt.date(2025,1,1),dt.date(2025,1,4),[("20250101",30,11),("20250103",20,9)])
        self.assertEqual(d["days"],[{"date":"2025-01-01","pageViews":30,"activeUsers":11}])
        with self.assertRaises(ValueError):
            analytics.history_snapshot(dt.date(2025,1,1),dt.date(2025,1,4),[("20250105",100,20)])
