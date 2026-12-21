"""Create review candidates from exact IPSA source snapshots, never copy arbitrary free text or addresses."""
import argparse
import csv
import hashlib
import json
import re
from pathlib import Path
from decimal import Decimal, InvalidOperation

PLACES = frozenset(('london','westminster','constituency','edinburgh','glasgow','cardiff','belfast','manchester','birmingham','leeds','liverpool','bristol','newcastle','aberdeen','dublin','paris','brussels','heathrow','gatwick'))
REDACTIONS = frozenset(('withheld','redacted','not published','not disclosed','withheld for security reasons'))
MODES = frozenset(('rail','train','taxi','car','own car','bus','air','flight','ferry','underground','tube','motorcycle','bicycle','standard class','first class','return','single','standard','economy'))
DESCRIPTIONS = frozenset(('rail ticket','train ticket','taxi fare','car mileage','mileage','hotel accommodation','overnight accommodation','flight','bus fare','parking','return journey','single journey','standard class','first class','travel','subsistence','constituency to london','london to constituency'))
FIELDS = ('short description','details','journey type','from','to','travel','nights','mileage')
def clean(value): return value.strip().removeprefix('\ufeff').strip().casefold()
def place(value):
    v=clean(value)
    if v in REDACTIONS: return 'Withheld by source'
    if v in PLACES: return v.title()
    return None

def limited(value, allowed):
    v=clean(value)
    return v if v in allowed else None
def numeric(value, maximum, whole=False):
    if not re.fullmatch(r'\d{1,6}(?:\.\d{1,2})?',value.strip()): return None
    v=Decimal(value.strip())
    if v<=0 or v>maximum or (whole and v!=v.to_integral_value()): return None
    return str(v.normalize()) if v<1 else format(v.normalize(),'f')

def extract(csv_path, source, year):
    raw=csv_path.read_bytes()
    if hashlib.sha256(raw).hexdigest()!=source['sha256']: raise ValueError('Source SHA-256 mismatch')
    output={}
    with csv_path.open(encoding='utf-8-sig', newline='') as f:
        reader=csv.reader(f,strict=True)
        header=[clean(x) for x in next(reader)]
        if len(set(header))!=len(header) or not set(('parliamentary id','cost type',*FIELDS)).issubset(header): raise ValueError('Unexpected IPSA header')
        count=0
        for count,row in enumerate(reader,1):
            if len(row)!=len(header): raise ValueError('Wrong source width')
            r=dict(zip(header,row))
            if not re.fullmatch(r'\d{1,7}',r['parliamentary id'].strip()): continue
            fields={'from':place(r['from']),'to':place(r['to']),'travel':limited(r['travel'],MODES),'description':limited(r['short description'],DESCRIPTIONS),'details':limited(r['details'],DESCRIPTIONS),'nights':numeric(r['nights'],365,True),'mileage':numeric(r['mileage'],10000)}
            fields={k:v for k,v in fields.items() if v is not None}
            # No free text, street addresses, specific hotel names or postcodes.
            if fields: output[str(count)]={'member':r['parliamentary id'].strip(),**fields}
    if 'source_records' in source and count!=source['source_records']: raise ValueError('Source row count mismatch')
    return {'schema':1,'year':year,'sourceSha256':source['sha256'],'stage':'review_candidate','rows':output}

def validate(d,source,year):
    if set(d)!=set(('schema','year','sourceSha256','stage','rows')) or d['schema']!=1 or d['year']!=year or d['sourceSha256']!=source['sha256'] or d['stage']!='reviewed': raise ValueError('Journey metadata or review state mismatch')
    for row,r in d['rows'].items():
        if not re.fullmatch(r'[1-9]\d*',row) or not re.fullmatch(r'\d{1,7}',r['member']): raise ValueError('Invalid row identifier')
        for k,v in r.items():
            if k=='member': continue
            if k in ('from','to'): ok=v=='Withheld by source' or v.casefold() in PLACES
            elif k=='travel': ok=v in MODES
            elif k in ('description','details'): ok=v in DESCRIPTIONS
            elif k=='nights': ok=numeric(v,365,True) is not None
            elif k=='mileage': ok=numeric(v,10000) is not None
            else: ok=False
            if not ok: raise ValueError('Non-allowlisted journey field: '+k)
def main():
    p=argparse.ArgumentParser()
    p.add_argument('--snapshot',required=True,type=Path)
    p.add_argument('--raw-root',required=True,type=Path)
    p.add_argument('--output',required=True,type=Path)
    a=p.parse_args(); idx=json.loads((a.snapshot/'index.json').read_text())
    for source in idx['sources']:
        if not source['source_id'].startswith('business_costs_'):continue
        year=source['financial_year']
        candidates=list(a.raw_root.rglob(source['sha256']+'.csv'))+list(a.raw_root.rglob(source['source_id']+'.csv'))
        matches=[f for f in candidates if hashlib.sha256(f.read_bytes()).hexdigest()==source['sha256']]
        if not matches:
            print('No exact source snapshot available:',year);continue
        result=extract(matches[0],source,year)
        a.output.mkdir(parents=True,exist_ok=True)
        (a.output/(year+'.json')).write_text(json.dumps(result,separators=(',',':'))+'\n')
        print(year,len(result['rows']),'allowlisted rows for review')
if __name__=='__main__':main()
