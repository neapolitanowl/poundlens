import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from poundlens.archive.build import amount, annual_rows, bucket, source

class ArchiveTests(unittest.TestCase):
    def test_exact_claim_money_and_rounded_annual_values(self):
        notes=[]
        self.assertEqual(amount('-£1,234.56','paid',notes),-123456)
        self.assertEqual(notes,[])
        self.assertEqual(amount('£12.345','annual',notes),1235)
        self.assertEqual(notes[0]['raw'],'£12.345')
        self.assertEqual(notes[0]['state'],'rounded_subpenny')
        self.assertIsNone(amount('uncapped','budget',notes))
        self.assertIsNone(amount('','budget',notes))
    def test_old_total_and_multiple_records_preserved(self):
        with TemporaryDirectory() as tmp:
            p=Path(tmp)/'test.csv'
            p.write_text("\ufeffMP's name,Constituency,Office spend,Overall total spend for this financial year,pID\nA,Seat 1,1.00,5.00,41\nA,Seat 2,2.00,6.00,41\n",encoding='utf-8')
            result=annual_rows(p,'2019-20','total_spend')
            self.assertEqual([r['total'] for r in result['41']],[500,600])
            self.assertEqual([r['record'] for r in result['41']],[1,2])
    def test_historical_source_and_partition(self):
        self.assertIn('year=10_11',source('2010-11','business_costs').url)
        self.assertEqual(bucket('41'),9)
        self.assertEqual(bucket('unresolved-2010-11-financial_data-1'),0)
