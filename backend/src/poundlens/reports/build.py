"""Build claim reports from the exact checksum-matched IPSA source CSVs."""
import argparse
import csv
import json
from collections import defaultdict
from datetime import datetime
from pathlib import Path
from poundlens.archive.build import CLAIM_HEADER, bucket, clean, dump
from poundlens.contracts.ipsa import parse_candidate_pennies, date_format
from poundlens.discovery.ipsa import file_sha256
from .classify import classify, PURPOSES, ITEMS, DECISIONS, CONTEXTS, item, decision, group

DIMENSIONS=('purpose','item','decision','context')
LABELS=dict(zip(DIMENSIONS,(PURPOSES,ITEMS,DECISIONS,CONTEXTS)))
def read(p):return json.loads(p.read_text(encoding='utf-8'))
def require(ok,msg):
    if not ok:raise ValueError(msg)
def snapshot_sources(data,archive,scope):
    data_sources=read(data/'index.json')['sources'] if scope!='history' else []
    historical_sources=read(archive/'catalog.json')['sources'] if scope!='modern' else []
    return [(s,s in historical_sources) for s in historical_sources+data_sources if s['source_id'].startswith('business_costs_')]
def claim_rows(year,data,archive,historical):
    if historical:
        lines=[r for p in sorted((archive/year).glob('claims-*.json')) for r in read(p)];lines.sort(key=lambda r:r[1]);return lines
    return read(data/f'claims-{year}.json')
def raw_file(src,roots):
    y=src['financial_year'];sha=src['sha256'];name=src['source_id']+'.csv'
    for root in roots:
        for p in (root/name,root/y/'business_costs'/f'{sha}.csv',root/'ipsa'/y/'business_costs'/f'{sha}.csv'):
            if p.is_file() and file_sha256(p)==sha:return p
    raise ValueError(f'Exact source CSV not found for {y}, SHA-256 {sha}. Use the original captured files; do not attach reports to a revised file.')
def expense_scope(purpose):
    if purpose in {'constituency_office','office'}:return 'office'
    if purpose in {'staff','staff_travel'}:return 'staff'
    if purpose in {'local_travel','mp_travel'}:return 'mp'
    if purpose in {'accommodation','family','private_explicit'}:return purpose
    return 'other'

def new_group():return {d:{} for d in (*DIMENSIONS,'scope')}
def add(target,key,values):
    g=target.setdefault(key,[0,0,0,0,0]);
    for i,v in enumerate(values):g[i]+=v

def aggregate(lines,codes,row_codes):
    members={};national=new_group()
    require(len(lines)==len(row_codes),'Missing report row codes')
    for r,code_no in zip(lines,row_codes,strict=True):
        require(type(code_no) is int and 0<=code_no<len(codes),'Unknown report code');code=codes[code_no];m=members.setdefault(r[0],new_group());v=[1,*r[7:11]]
        for dim,k in zip(DIMENSIONS,code[:4],strict=True):
            require(k in LABELS[dim],f'Unknown {dim} code');add(m[dim],k,v);add(national[dim],k,v)
        key=expense_scope(code[0])+'|'+code[1];add(m['scope'],key,v);add(national['scope'],key,v)
    return members,national

def build_one(src,old,data,archive,roots,output):
    year=src['financial_year'];lines=claim_rows(year,data,archive,old);p=raw_file(src,roots);codes=[];index={};row_codes=[]
    with p.open(encoding='utf-8-sig',newline='') as f:
        reader=csv.reader(f,strict=True);header=[clean(h) for h in next(reader)]
        require(header==[clean(h) for h in CLAIM_HEADER],f'{year}: claim schema changed')
        for n,raw in enumerate(reader,1):
            require(len(raw)==len(header) and n<=len(lines),f'{year} row {n}: unexpected source row')
            row=lines[n-1];values=[parse_candidate_pennies(raw[i]) for i in range(16,20)]
            fmt=date_format(raw[2]);day=datetime.strptime(raw[2],fmt).date().isoformat() if fmt else None
            # Source checksum and row-by-row alignment bind all classifications to the original claims.
            require(row[1]==n and row[0]==str(int(raw[0])) and row[2]==raw[3] and row[3]==day and row[4:7]==[raw[6],raw[7],raw[20]] and row[7:11]==values,f'{year} row {n}: snapshot differs from raw CSV')
            code=classify(raw[6],raw[7],raw[10],raw[21],raw[20],values,raw[8],raw[9]);
            if code not in index:index[code]=len(codes);codes.append(list(code))
            row_codes.append(index[code])
    require(len(row_codes)==len(lines)==src['source_records'],f'{year}: wrong row count')
    members,national=aggregate(lines,codes,row_codes)
    report=dict(schema=2,year=year,sourceSha=src['sha256'],sourceRows=len(lines),codes=codes,rowCodes=row_codes,members=members,national=national)
    dump(output/f'{year}.json',report)
    print(f'{year}: {len(lines):,} claims; {len(codes)} classification combinations; {len(members)} members',flush=True)

def verify(data,archive,reports,scope='all'):
    sources=snapshot_sources(data,archive,scope);total=0
    if scope=='all':require({p.name for p in reports.glob('*.json')}=={s['financial_year']+'.json' for s,_ in sources},'Report year set differs from snapshots')
    for src,old in sources:
        y=src['financial_year'];r=read(reports/f'{y}.json');lines=claim_rows(y,data,archive,old)
        require(r['schema']==2 and r['year']==y and r['sourceSha']==src['sha256'] and r['sourceRows']==src['source_records']==len(lines),f'{y}: report provenance mismatch')
        require(all(len(c)==6 for c in r['codes']),f'{y}: wrong code schema')
        members,national=aggregate(lines,r['codes'],r['rowCodes']);
        for row,code_no in zip(lines,r['rowCodes'],strict=True):
            code=r['codes'][code_no];require(code[1]==item(row[4],row[5]) and code[2]==decision(row[6],row[7:11]),f'{y} row {row[1]}: inconsistent expense type or payment decision')
            require(code[0]==group(row[4],row[5],code[5],code[4]),f'{y} row {row[1]}: inconsistent purpose')
        require(members==r['members'] and national==r['national'],f'{y}: report aggregates do not reconcile')
        expected=[len(lines),*(sum(c[j] for c in lines) for j in range(7,11))]
        for dim in (*DIMENSIONS,'scope'):require([sum(v[j] for v in national[dim].values()) for j in range(5)]==expected,f'{y}: {dim} total mismatch')
        total+=len(lines)
    print(f'Reports verified: {len(sources)} financial years, {total:,} published claim lines')

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('command',choices=['build','verify']);p.add_argument('--data',type=Path,default=Path('apps/web/data'));p.add_argument('--archive',type=Path,default=Path('apps/web/archive'));p.add_argument('--reports',type=Path,default=Path('apps/web/reports'));p.add_argument('--raw-root',type=Path,action='append',default=[]);p.add_argument('--scope',choices=['all','modern','history'],default='all');args=p.parse_args()
    if args.command=='build':
        args.reports.mkdir(parents=True,exist_ok=True)
        for src,old in snapshot_sources(args.data,args.archive,args.scope):build_one(src,old,args.data,args.archive,args.raw_root,args.reports)
    verify(args.data,args.archive,args.reports,args.scope)
if __name__=='__main__':main()
