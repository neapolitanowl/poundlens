#!/usr/bin/env python3
"""Build council-to-constituency and regional-authority links from ONS tables."""
import argparse, concurrent.futures, datetime, json, os, re, tempfile
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen

WARD='https://services1.arcgis.com/ESMARspQHYMw9BZ9/arcgis/rest/services/WD26_PCON24_LAD26_CTYUA26_UK_LU/FeatureServer/0'
COMBINED='https://services1.arcgis.com/ESMARspQHYMw9BZ9/arcgis/rest/services/LAD26_CAUTH_EN_LU/FeatureServer/0'
WARD_ITEM='https://www.arcgis.com/home/item.html?id=e258739ea5734302905df7cfb1d6d668'
COMBINED_ITEM='https://www.arcgis.com/home/item.html?id=9afff02281254d118b6ef8c22499a526'
def request(url,params):
    with urlopen(Request(url+'?'+urlencode(params),headers={'User-Agent':'PoundLens ONS geography lookup'}),timeout=60) as r:
        data=json.load(r)
    if 'error' in data:raise ValueError(str(data['error']))
    return data
def table(url,fields,oid):
    query=url+'/query'
    total=request(query,{'where':'1=1','returnCountOnly':'true','f':'json'})['count']
    if not 100<=total<=100000:raise ValueError('Unexpected row count')
    def page(offset):
        result=request(query,{'where':'1=1','outFields':','.join([oid,*fields]),'returnGeometry':'false','orderByFields':oid+' ASC','resultOffset':offset,'resultRecordCount':1000,'f':'json'})
        return [f['attributes'] for f in result['features']]
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        rows=[r for batch in pool.map(page,range(0,total,1000)) for r in batch]
    if len(rows)!=total or len({r[oid] for r in rows})!=total:raise ValueError('Incomplete or duplicate ONS rows')
    return rows
def build(wards,combined):
    districts={};seats={};areas={}
    def code(v):return isinstance(v,str) and bool(re.fullmatch(r'[EWSN]\d{8}',v))
    for r in wards:
        seat=r['PCON24CD']
        if not code(seat):continue
        name=r['PCON24NM'];old=seats.setdefault(seat,name)
        if old!=name:raise ValueError('Conflicting constituency names')
        for k in ('LAD26CD','CTYUA26CD'):
            if code(r[k]):districts.setdefault(r[k],set()).add(seat)
    if len(seats)!=650 or len(districts)<350:raise ValueError('Unexpected lookup coverage')
    for r in combined:
        if code(r['LAD26CD']) and code(r['CAUTHCD']) and r['CAUTHNM'] and not r['CAUTHNM'].lower().startswith('unassigned'):
            areas[r['LAD26CD']]={'code':r['CAUTHCD'],'name':r['CAUTHNM']}
    return {'schema':1,'wardAsOf':'2026-05-07','regionalAsOf':'2026-12-07','wardSource':WARD_ITEM,'regionalSource':COMBINED_ITEM,'seats':dict(sorted(seats.items())),'councils':{k:sorted(v) for k,v in sorted(districts.items())},'regions':dict(sorted(areas.items()))}
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--output',type=Path,default=Path('apps/web/transparency/council-representatives.json'));a=p.parse_args()
    wards=table(WARD,['PCON24CD','PCON24NM','LAD26CD','CTYUA26CD'],'ObjectId')
    combined=table(COMBINED,['LAD26CD','CAUTHCD','CAUTHNM'],'FID')
    d=build(wards,combined)
    with tempfile.NamedTemporaryFile('w',encoding='utf-8',dir=a.output.parent,delete=False) as f:json.dump(d,f,ensure_ascii=False,separators=(',',':'));f.write('\n')
    os.replace(f.name,a.output);print('ONS council/MP geography:',len(d['councils']), 'councils;',len(d['seats']),'constituencies;',len(d['regions']),'regional authority mappings')
if __name__=='__main__':main()
