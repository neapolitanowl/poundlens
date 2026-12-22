import runpy
import unittest
from pathlib import Path

M = runpy.run_path(str(Path(__file__).resolve().parents[2] / 'scripts/daily-data.py'))
SOURCE = {'url':'https://www.gov.uk/government/publications/example','title':'Fixture'}

class DailyDataTests(unittest.TestCase):
    def test_amounts_do_not_guess(self):
        for raw in ('£9,919,24', 'nil return', '£100–£200', ''):
            self.assertIsNone(M['money'](raw))
        self.assertEqual(M['money']('£9,919.24'),991924)

    def test_gift_direction_and_declared_value(self):
        source = b'Minister,Date,Description of gift,Given or Received,Value,Donor\nExample Minister,15/07/2026,Ticket,Received,950,Example Organisation\nExample Minister,16/07/2026,Book,Given,20,Example Organisation\n'
        rows = M['ministerial'](source, SOURCE)
        self.assertEqual([r['status'] for r in rows],['Gift received \u00b7 declared value','Gift given \u00b7 declared value'])
        self.assertEqual(rows[0]['amount'],95000)
        self.assertEqual(rows[0]['provider'],'Example Organisation')

    def test_travel_sentinel_excluded_and_inexact_amount_retained(self):
        raw = b'Minister,Date,Destination,Purpose of trip,Total cost\nExample Minister,01/01/1900,None,None,0\nExample Minister,15/07/2026,Atlanta,Meeting,"9,919,24"\n'
        rows=M['ministerial'](raw,SOURCE)
        self.assertEqual(len(rows),1)
        self.assertEqual(rows[0]['status'],'Exact amount unavailable')
        self.assertIsNone(rows[0]['amount'])

    def test_hospitality_not_reimbursement(self):
        raw=b'Minister,Date,Individual or Organisation that offered hospitality,Type of Hospitality Received,Accompanied by guest,Value of hospitality\nExample Minister,15/07/2026,Example Organisation,Dinner,No,100\n'
        row=M['ministerial'](raw,SOURCE)[0]
        self.assertEqual(row['status'],'Benefit received \u00b7 declared value')
        self.assertEqual(row['amount'],10000)

    def test_donor_year_and_types_validated(self):
        raw=b'ECRef,RegulatedEntityName,DonorName,DonationType,Value,AcceptedDate\nC123456,Example Party,Example Donor,Non Cash,100,15/07/2026\n'
        row=M['donor_rows'](raw,2026)[0]
        self.assertEqual(row['type'],'Non Cash')
        self.assertEqual(row['amount'],10000)
        with self.assertRaises(ValueError):
            M['donor_rows'](raw,2025)

if __name__=='__main__':
    unittest.main()

class HistoricalTravelTests(unittest.TestCase):
    def test_legacy_date_range_and_amount(self):
        raw=b'Minister,Date of Trip,Destination,Purpose,Mode of Transport,Total Cost including travel and accommodation of Minister only\nExample Minister,11-13 April 2012,Washington,Meeting,Scheduled,"3,805"\nExample Minister,Apr 2012,Paris,Meeting,Eurostar,500\n'
        rows=M['ministerial'](raw, dict(SOURCE))
        self.assertEqual((rows[0]['date'],rows[0]['end'],rows[0]['amount']),('2012-04-11','2012-04-13',380500))
        self.assertEqual(rows[1]['date'],'2012-04')
        self.assertEqual(rows[1]['rawDate'],'Apr 2012')
    def test_modern_aliases_and_reconciliation(self):
        raw=b'Minister,Start Date of Trip,End Date of Trip,Destination,Purpose of Trip,Subtotal of all travel costs,Subtotal of associated costs,Total cost\nExample Minister,2019-01-23,2019-01-25,Davos,Meeting,704,562,1482\n'
        row=M['ministerial'](raw,dict(SOURCE))[0]
        self.assertEqual(row['status'],'Source total does not reconcile')
        self.assertEqual((row['travel'],row['associated'],row['amount']),(70400,56200,148200))
    def test_no_invented_dates(self):
        self.assertEqual(M['travel_date']('April',{'title':'Example travel 2013'})[0],'2013-04')
        self.assertEqual(M['travel_date']('April',{'title':'Example travel 2013 to 2014'}),(None,None))
    def test_xlsx_sheet_provenance(self):
        import importlib.util, io
        if not importlib.util.find_spec('openpyxl'):self.skipTest('optional workbook reader not installed')
        import openpyxl
        book=openpyxl.Workbook();sheet=book.active;sheet.title='March travel'
        sheet.append(['Minister','Start Date of Trip','Destination','Purpose of Trip','Total Cost'])
        sheet.append(['Example Minister','2019-03-10','Paris','Meeting',500])
        buf=io.BytesIO();book.save(buf)
        rows=M['workbook_rows'](buf.getvalue(),dict(SOURCE,url='https://assets.publishing.service.gov.uk/media/example.xlsx'))
        self.assertEqual((rows[0]['sheet'],rows[0]['row'],rows[0]['amount']),('March travel',2,50000))
