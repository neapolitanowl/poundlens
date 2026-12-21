#!/usr/bin/env python3
"""Fail closed on malformed reviewed transparency snapshots."""
import json,re
from pathlib import Path
from urllib.parse import urlsplit
root=Path(__file__).resolve().parents[1]/'apps/web/transparency'
def load(n):
    d=json.loads((root/(n+'.json')).read_text(encoding='utf-8'));assert d['schema']==1;return d
def integer(v):return type(v) is int and abs(v)<=2**53-1
def url(v,hosts):
    u=urlsplit(v);assert u.scheme=='https' and u.netloc in hosts and not u.username
def keys(d,expected):assert set(d)==set(expected.split()),(set(d),expected)
d=load('departments');assert len(d['years'])==5 and len(d['rows'])==24
url(d['source'],{'assets.publishing.service.gov.uk'})
for i in range(5):
    for r in d['rows']+d['other']:assert len(r['values'])==5 and all(integer(v) for v in r['values'])
    assert abs(sum(r['values'][i] for r in d['rows'])-d['departmentTotal'][i])<=2
    assert abs(sum(r['values'][i] for r in d['other'])-d['otherTotal'][i])<=2
    assert abs(d['departmentTotal'][i]+d['otherTotal'][i]-d['total'][i])<=2
c=load('councils');assert c['scope']=='England only' and len(c['labels'])==15
for y,s in c['years'].items():
    url(s['source'],{'assets.publishing.service.gov.uk'});assert len({r['code'] for r in s['rows']})==len(s['rows']) and len(s['rows'])>=350
    for r in s['rows']:
        keys(r,'code ons name type certification values');assert len(r['values'])==15 and all(v is None or integer(v) for v in r['values'])
        assert r['certification'] in ('Y','N','')
a=load('contracts');assert set(a['periods'])=={'Contracts Finder','Find a Tender'}
ids=set()
for r in a['rows']:
    keys(r,'source ocid awardId noticeDate awardDate status buyer title suppliers amount currency url')
    k=(r['source'],r['ocid'],r['awardId']);assert k not in ids and r['source'] in a['periods'];ids.add(k)
    assert r['title'] and r['suppliers'] and all(isinstance(v,str) and v for v in r['suppliers'])
    assert (r['amount'] is None and r['currency'] is None) or (integer(r['amount']) and re.fullmatch('[A-Z]{3}',r['currency']))
    url(r['url'],{'www.find-tender.service.gov.uk','www.contractsfinder.service.gov.uk'})
    assert re.fullmatch(r'\d{4}-\d{2}-\d{2}',r['noticeDate'])
for p in a['periods'].values():url(p['query'],{'www.find-tender.service.gov.uk','www.contractsfinder.service.gov.uk'});assert p['pages']>0 and p['from']<p['to']
i=load('interests');ids=set();n=0
for m,rs in i['members'].items():
    assert m.isdigit()
    for r in rs:
        keys(r,'id category published registered rectified money');assert type(r['id']) is int and r['id'] not in ids;ids.add(r['id']);n+=1
        for v in r['money']:keys(v,'label pence');assert integer(v['pence'])
assert n<=i['count'] and n>0
p=load('donations');url(p['source'],{'www.electoralcommission.org.uk'})
for r in p['rows']:
    keys(r,'name reported donations publicFunds accepted');assert all(integer(r[k]) and r[k]>=0 for k in p['total'])
assert sum(r['donations'] for r in p['rows'])==p['total']['donations']
assert abs(sum(r['publicFunds'] for r in p['rows'])-p['total']['publicFunds'])<=1
assert sum(r['reported'] for r in p['rows'])==p['total']['reported']
# Source DUP inconsistency and rounded totals explicitly preserved, not repaired.
assert p['note'] and sum(r['accepted'] for r in p['rows'])!=p['total']['accepted']
f=load('inflation');assert set(f['sums'])=={f'{y}-{(y+1)%100:02}' for y in range(2003,2026)} and all(integer(v) and v>0 for v in f['sums'].values())
assert f['base']=='2025-26'
c=load('corrections');assert any(r['year']=='2004-05' and r['series']=='Defence' and r['before']==289 and r['after']==298 for r in c['changes'])
print(f'Transparency verification PASS: {len(a["rows"])} awards, {n} registered interests, 24 departments, two council years, {len(p["rows"])} political parties and CPI provenance.')
