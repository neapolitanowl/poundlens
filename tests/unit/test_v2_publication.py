import datetime
import hashlib
import importlib.util
from pathlib import Path
import tempfile
import unittest

ROOT=Path(__file__).resolve().parents[2]
def load(name,path):
    spec=importlib.util.spec_from_file_location(name,ROOT/'scripts'/path)
    module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module);return module

journeys=load('journeys','build-journeys.py')
stats=load('analytics_snapshot','analytics-snapshot.py')
schedule=load('schedule_london','schedule-london.py')

class PublicationTests(unittest.TestCase):
    def test_dst(self):
        self.assertEqual(schedule.london_slot('30 8 * * *',datetime.date(2026,12,21)),'morning')
        self.assertEqual(schedule.london_slot('30 7 * * *',datetime.date(2026,12,21)),'skip')
        self.assertEqual(schedule.london_slot('30 7 * * *',datetime.date(2026,7,21)),'morning')
        self.assertEqual(schedule.london_slot('30 16 * * *',datetime.date(2026,7,21)),'evening')
    def test_popular_members_and_topics(self):
        members={'4082':{'name':'Example verified member','year':'2025-26'}}
        values=stats.public_lookups([('mp','4082',30,10),('topic','rent',21,11),('mp','999',90,90),('mp','4082',50,1),('topic','raw search',100,100)],members)
        self.assertEqual([v['key'] for v in values],['4082','rent'])
        self.assertEqual(values[0]['name'],'Example verified member')
    def test_stats(self):
        d=stats.public_snapshot(datetime.date(2026,12,20),100,45,[('rent',21),('donors',12),('secret postcode',1000),('travel',9)])
        self.assertEqual(d['topics'],[{'key':'rent','count':21},{'key':'donors','count':12}])
    def test_journey_allowlist(self):
        text='Parliamentary ID,Cost Type,Short Description,Details,Journey Type,From,To,Travel,Nights,Mileage\n123,Rail,train ticket,12 Private Road,Work,Withheld,London,rail,2,48.5\n'
        with tempfile.TemporaryDirectory() as tmp:
            p=Path(tmp)/'raw.csv';p.write_text(text)
            source={'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'source_records':1}
            result=journeys.extract(p,source,'2025-26')
            self.assertEqual(result['rows']['1'],{'member':'123','from':'Withheld by source','to':'London','travel':'rail','description':'train ticket','nights':'2','mileage':'48.5'})
            with self.assertRaises(ValueError):journeys.validate(result,source,'2025-26')
            result['stage']='reviewed';journeys.validate(result,source,'2025-26')
            result['rows']['1']['details']='12 Private Road'
            with self.assertRaises(ValueError):journeys.validate(result,source,'2025-26')
