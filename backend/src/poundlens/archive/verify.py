"""Validate archive integrity and reconcile individual lines to member and source totals."""
import argparse
import json
from collections import defaultdict
from pathlib import Path
from poundlens.discovery.ipsa import file_sha256
from .build import YEARS, AMOUNTS, bucket, CLAIM_FIELDS

def require(ok, msg):
    if not ok:raise ValueError(msg)
def read(path):return json.loads(path.read_text(encoding='utf-8'))
def verify(root):
    man=read(root/'manifest.json');cat=read(root/'catalog.json')
    require(man['schema']==cat['schema']==1 and cat['years']==YEARS,'Invalid archive schema or years')
    expected={'catalog.json','profiles.json','trends.json'}|{f'{y}/{p}' for y in YEARS for p in ['index.json',*(f'claims-{i:02}.json' for i in range(32))]}
    require(set(man['files'])==expected and {str(p.relative_to(root)) for p in root.rglob('*.json')}==expected|{'manifest.json'},'Unexpected or missing archive files')
    for filename,digest in man['files'].items():require(file_sha256(root/filename)==digest,f'Checksum mismatch: {filename}')
    count=0;source_rows=0;trends=read(root/'trends.json');expected_trends=defaultdict(list)
    for year,s in zip(YEARS,cat['summary'],strict=True):
        report=read(root/year/'index.json');members={m['id']:m for m in report['members']};require(len(members)==len(report['members'])==s['members'],f'{year} member count')
        expected_sources={r['source_id']:r['source_records'] for r in report['sources']};require(len(expected_sources)==3 and report['claimFields']==CLAIM_FIELDS,f'{year} source metadata')
        group=defaultdict(lambda: [0,0,0,0,0]);seen=set();outside=0
        for j in range(32):
            for row in read(root/year/f'claims-{j:02}.json'):
                i,n,*_=row;require(len(row)==12 and i in members and bucket(i)==j and n not in seen,f'{year}: bad or duplicated row {n}')
                seen.add(n); require(all(type(v) is int for v in row[7:11]) and row[7]==row[8]+row[9],f'{year}: claim money {n}')
                v=group[(i,row[4])];v[0]+=1
                for k,amt in enumerate(row[7:11],1):v[k]+=amt
                outside+=row[11]
        require(len(seen)==s['claimLines']==expected_sources[f'business_costs_{year}'] and seen==set(range(1,len(seen)+1)),f'{year}: source rows missing');require(outside==s['outsideDates'],f'{year}: date counts')
        for m in members.values():
            require(m['year']==year,f'{year}: wrong member year')
            for c in m['categories']:require(group.pop((m['id'],c['category']),None)==[c['lines'],*(c[k] for k in AMOUNTS)],f'{year}: category totals')
            require(m['lines']==sum(c['lines'] for c in m['categories']) and m['paid']==(sum(c['paid'] for c in m['categories']) if m['categories'] else None),f'{year}: member totals')
            require(m['annualTotal']==(m['annualRecords'][0]['total'] if len(m['annualRecords'])==1 else None),f'{year}: annual policy')
            expected_trends[m['id']].append([year,m['annualTotal'],m['paid'],m['lines'],m['name'],m['seat']])
        require(not group,f'{year}: unaccounted categories')
        for dataset,key in [('total_spend','annualRecords'),('financial_data','financeRecords')]:
            indices=[r['record'] for m in members.values() for r in m[key]];n=expected_sources[f'{dataset}_{year}'];require(len(indices)==n==s[key] and set(indices)==set(range(1,n+1)),f'{year}: annual source rows')
        require(sum(m['annualTotal'] or 0 for m in members.values())==s['annualTotal'] and sum(m['paid'] or 0 for m in members.values())==s['claimPaid'],f'{year}: summary totals')
        count+=len(seen);source_rows+=sum(expected_sources.values())
    require(dict(expected_trends)==trends and source_rows==cat['sourceRows'],'Archive totals/trends mismatch')
    print(f'Archive verified: {len(YEARS)} years, {count:,} individual claim lines, {source_rows:,} source rows')
    return cat
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('archive',type=Path);args=p.parse_args();verify(args.archive)
