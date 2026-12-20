import unittest
from poundlens.reports.classify import classify, item, decision, group
from poundlens.reports.build import aggregate
class ReportsTests(unittest.TestCase):
    def test_tv_licences_and_property_rent(self):
        self.assertEqual(item('Office Costs','Television Licence Purchase'),'office_tv')
        self.assertEqual(item('Accommodation','Television Licence'),'residential_tv')
        self.assertEqual(item('Miscellaneous','TV licence'),'tv_other')
        self.assertEqual(item('Office Costs','Const Office Rent 2'),'office_rent')
        self.assertEqual(item('Accommodation','Rent'),'residential_rent')
        self.assertEqual(item('Office Costs','Const Office Rental Income'),'rent_income')
        self.assertEqual(item('Office Costs','Landline phone & internet - rental & usage'),'phone_internet')
        self.assertEqual(item('Accommodation','Ground Rent'),'property_charges')
    def test_transport(self):
        for label,expected in [('Railcard','rail'),('Mileage - car','car_mileage'),('Vehicle hire cost','car_hire'),('Taxi','taxi'),('Public Tr UND Volunteer','underground'),('Public Tr BUS Volunteer','bus'),('Aggregated Travel Costs','aggregate_travel')]:
            self.assertEqual(item('MP Travel',label),expected)
    def test_private_not_inferred(self):
        v=[100,100,0,0]
        self.assertEqual(classify('Accommodation','Rent','','','Paid',v)[3],'residential')
        self.assertEqual(classify('Office Costs','Newspapers/Journals','','','Paid',v,'Private Eye subscription')[3],'none')
        self.assertEqual(classify('Office Costs','Mobile Usage/Rental','','','Paid',v,details='phone bill minus 10% for possible personal use')[3],'deduction')
        self.assertEqual(classify('Office Costs','Mobile Usage/Rental','','','Paid',v,details='personal use mentioned')[3],'mention')
        self.assertEqual(classify('Office Costs','Other','','Not Under Scheme','Not Paid',[100,0,100,0])[0],'office')
        self.assertEqual(classify('Office Costs','Other','','Private expenditure','Not Paid',[100,0,100,0])[0],'private_explicit')
    def test_decisions_are_independent(self):
        self.assertEqual(decision('Paid',[100,70,30,0]),'partial')
        self.assertEqual(decision('Partpaid',[100,70,30,0]),'partial')
        self.assertEqual(decision('Repaid',[100,100,0,100]),'repaid')
        self.assertEqual(decision('Not Paid',[100,0,100,0]),'not_paid')
        self.assertEqual(group('MP Travel','Rail','Within constituency',''),'local_travel')
        self.assertEqual(group('Staff Travel','Rail','Within constituency',''),'staff_travel')
    def test_signed_reconciliation_and_no_double_count(self):
        rows=[['14',1,'x','2025-01-01','Office Costs','Rent','Paid',100,75,25,0,False],['14',2,'x','2025-01-01','Office Costs','Rent','Repaid',-5,-5,0,5,False]]
        codes=[['office','office_rent','partial','none','',''],['office','office_rent','repaid','none','','']]
        members,national=aggregate(rows,codes,[0,1]);self.assertEqual(national['item']['office_rent'],[2,95,70,25,5]);self.assertEqual(members['14'],national);self.assertEqual(national['scope']['office|office_rent'],[2,95,70,25,5])
        with self.assertRaises(ValueError):aggregate(rows,codes,[0])
