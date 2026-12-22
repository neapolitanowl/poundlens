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
