"""Register projection tests use synthetic records matching Parliament API v2."""
import importlib.util
from pathlib import Path
import sys
import unittest

SCRIPTS = Path(__file__).resolve().parents[2] / "scripts"
sys.path.insert(0, str(SCRIPTS))
from interest_details import project, validate_snapshot
spec = importlib.util.spec_from_file_location("refresh_transparency", SCRIPTS / "refresh-transparency.py")
refresh = importlib.util.module_from_spec(spec)
spec.loader.exec_module(refresh)

def f(name, value, kind="String", currency=None, **extra):
    return {"name": name, "value": value, "type": kind, "typeInfo": {"currencyCode": currency} if currency else None,
            "description": "Declared value" if name == "Value" else name, **extra}

def entry(id_, number, category, fields, *, parent=None, member=99, registered="2026-06-18"):
    return {"id": id_, "parentInterestId": parent, "category": {"number": number, "name": category},
            "registrant": {"memberDetail": {"id": member}},
            "versions": [{"publishedDate": "2026-06-18", "registrationDate": registered, "rectified": False, "fields": fields}]}

def snapshot(*items):
    return refresh.interests([{"totalResults": len(items), "items": list(items)}], "2026-12-21")

class InterestDetailTests(unittest.TestCase):
    def test_work_and_payments_keep_exact_parent_and_payment_status(self):
        parent = entry(1, "1", "Employment and earnings", [f("JobTitle", "Brand ambassador"), f("PayerName", "Example Bullion"), f("PayerPublicAddress", "10 Sample Road")])
        paid = entry(2, "1.1", "Employment and earnings - Ad hoc payments", [f("PaymentReceived", True, "Boolean"), f("PaymentType", "Monetary"), f("ReceivedDate", "2026-05-29", "DateOnly"), f("Value", "270000.00", "Decimal", "GBP"), f("HoursWorked", "4.00", "Decimal"), f("HoursDetails", "Estimated hours per month over three months")], parent=1)
        expected = entry(3, "1.1", "Employment and earnings - Ad hoc payments", [f("PaymentReceived", False, "Boolean"), f("Value", "27856.88", "Decimal", "GBP")], parent=1)
        older = dict(paid["versions"][0])
        older["fields"] = [f("Value", "1", "Decimal", "GBP")]
        paid["versions"].append(older)
        s = snapshot(paid, expected, parent)
        self.assertEqual(s["schema"], 2)
        rows = {r["id"]: r for r in s["members"]["99"]}
        self.assertEqual(rows[2]["money"][0]["pence"], 27000000)
        self.assertEqual(rows[2]["details"]["parentId"], 1)
        self.assertEqual(rows[1]["details"]["fields"], {"JobTitle": "Brand ambassador", "PayerName": "Example Bullion"})
        self.assertIs(rows[3]["details"]["fields"]["PaymentReceived"], False)
        self.assertEqual(validate_snapshot(s), 3)
        self.assertNotIn("10 Sample Road", str(s))

    def test_nested_visit_donors_and_destinations_remain_separate(self):
        visit = entry(4, "4", "Visits outside the UK", [
            f("Purpose", "Speaking engagement"), f("StartDate", "2026-03-06", "DateOnly"), f("EndDate", "2026-03-08", "DateOnly"),
            f("VisitLocations", None, "VisitLocation[]", values=[[f("Country", "United States"), f("Destination", "Palm Beach")]]),
            f("Donors", None, "Donor[]", values=[
                [f("Name", "Sponsor A"), f("PaymentType", "In kind"), f("PaymentDescription", "Flights and a room for two nights"), f("Value", "9466.46", "Decimal", "GBP"), f("PublicAddress", "Private address")],
                [f("Name", "Sponsor B"), f("PaymentType", "Monetary"), f("Value", "50.00", "Decimal", "USD")]])])
        r = snapshot(visit)["members"]["99"][0]
        self.assertEqual(r["money"], [])
        self.assertEqual(r["details"]["locations"], [{"Country": "United States", "Destination": "Palm Beach"}])
        donors = r["details"]["donors"]
        self.assertEqual([x["money"][0]["pence"] for x in donors], [946646, 5000])
        self.assertEqual(donors[1]["money"][0]["currency"], "USD")
        self.assertNotIn("Private address", str(r))

    def test_benefits_miscellaneous_privacy_missing_currency_and_date(self):
        gift = entry(5, "3", "Gifts, benefits and hospitality from UK sources", [
            f("DonorName", "Named sponsor"), f("PaymentType", "In kind"), f("PaymentDescription", "Three boxing tickets with food and drinks"),
            f("Value", "1749.00", "Decimal", "GBP"), f("IsSoleBeneficiary", False, "Boolean")], registered=None)
        misc = entry(6, "8", "Miscellaneous", [f("Description", "Shares in Example PLC held by Example Holdings"), f("Value", "15", "Decimal"), f("DonorPublicAddress", "Home address")])
        r, m = snapshot(gift, misc)["members"]["99"]
        self.assertIsNone(r["registered"])
        self.assertFalse(r["details"]["fields"]["IsSoleBeneficiary"])
        self.assertEqual(r["money"][0]["pence"], 174900)
        self.assertEqual(m["money"], [])
        self.assertIn("Shares in Example PLC", m["details"]["fields"]["Description"])
        confidential = entry(7, "1.1", "Employment and earnings - Ad hoc payments", [
            f("UltimatePayerProtectedByConfidentiality", True, "Boolean"), f("UltimatePayerName", "Confidential identity"),
            f("PaymentDescription", "contact personal@example.com")])
        self.assertNotIn("Confidential identity", str(project(confidential)))
        self.assertNotIn("personal@example.com", str(project(confidential)))

    def test_cross_member_parent_is_rejected_and_legacy_is_accepted(self):
        with self.assertRaises(AssertionError):
            snapshot(entry(11, "1.1", "Employment and earnings - Ad hoc payments", [], parent=12),
                     entry(12, "1", "Employment and earnings", [], member=100))
        legacy = {"schema": 1, "date": "2026-12-21", "source": "https://interests-api.parliament.uk/api/v2/Interests?Type=Commons&ExcludeExpired=True", "count": 1, "members": {"99": [{
            "id": 12, "category": "Miscellaneous", "published": "2026-01-01", "registered": None, "rectified": False, "money": []}]}}
        self.assertEqual(validate_snapshot(legacy), 1)
        with self.assertRaises(ValueError):
            refresh.interests([{"totalResults": 2, "items": [entry(1, "1", "Employment and earnings", [])]}], "2026-12-21")

if __name__ == "__main__":
    unittest.main()
