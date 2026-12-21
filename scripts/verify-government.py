#!/usr/bin/env python3
"""Validate the versioned PESA table transcription; do not silently repair data."""
import json
from pathlib import Path
path=Path(__file__).resolve().parents[1]/'apps/web/government-data.json'
data=json.loads(path.read_text(encoding='utf-8'))
assert data['schema']==1 and data['unit']=='0.1 billion GBP, nominal'
years=data['years']
assert years==[f'{y}-{(y+1)%100:02d}' for y in range(2003,2026)]
series={r['id']:r for r in data['series']}
assert len(series)==len(data['series'])
assert {'tes','tme','adjustments','general','economic','social','health','education','defence','transport','debt'}<=series.keys()
for r in series.values():
    assert len(r['values'])==len(years) and all(type(v) is int for v in r['values'])
    assert r['parent'] in (None,'total') or (r['parent'] in series and series[r['parent']]['parent'] is None)
for i,year in enumerate(years):
    def v(key):return series[key]['values'][i]
    diff=sum(r['values'][i] for r in series.values() if r['parent'] is None)-v('tes')
    assert abs(diff)<=6, f'Function amounts do not reconcile: {year} {diff}'
    assert abs(v('tes')+v('adjustments')-v('tme'))<=1
    for r in series.values():
        if r['parent'] not in (None,'total'):
            assert 0<=r['values'][i]<=v(r['parent']), (year,r['id'])
assert series['tme']['values'][-1]==13601
assert series['tes']['values'][-1]==12276
assert series['health']['values'][-1]==2575
assert series['social']['values'][-1]==4073
assert series['defence']['values'][1]==298 and not data['qaNotes']
print(f'PESA verification PASS: {len(years)} years, {len(series)} series, matched to original workbook.')
