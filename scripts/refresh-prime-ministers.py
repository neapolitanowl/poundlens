#!/usr/bin/env python3
"""Read GOV.UK office appointments independently of expense coverage; atomic on success."""
import argparse, datetime as dt, json, re, os, tempfile
from pathlib import Path
from urllib.request import urlopen, Request
URL='https://www.gov.uk/api/content/government/ministers/prime-minister'
def capture(doc):
    rows=[]
    for a in doc['links']['role_appointments']:
        d=a['details'];p=a['links']['person'][0]
        path=p['base_path'];start=d.get('started_on','')[:10];end=(d.get('ended_on') or '')[:10] or None
        if not re.fullmatch(r'/government/people/[a-z0-9-]+',path) or not re.fullmatch(r'\d{4}-\d{2}-\d{2}',start):raise ValueError('Unknown appointment shape')
        date=dt.date.fromisoformat(start)
        if end and dt.date.fromisoformat(end)<date:raise ValueError('Invalid end date')
        name=re.sub(r'^(?:The Rt Hon |Rt Hon |Sir )+', '',p['title'])
        name=re.sub(r'\s+(?:(?:KCB|KC|KCMG|MP|QC|CH|KG)\s*)+$','',name).strip()
        if path.endswith('/david-cameron'):name='David Cameron'
        if path.endswith('/elizabeth-truss'):name='Liz Truss'
        rows.append(dict(name=name,start=start,end=end,current=d.get('current') is True,source='https://www.gov.uk'+path))
    if sum(r['current'] for r in rows)!=1 or len(rows)<10:raise ValueError('Invalid appointment coverage')
    return {'schema':1,'source':'https://www.gov.uk/government/ministers/prime-minister','rows':sorted(rows,key=lambda r:r['start'],reverse=True)}
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--input',type=Path);p.add_argument('--output',type=Path,default=Path('apps/web/transparency/prime-ministers.json'));a=p.parse_args()
    if a.input:doc=json.loads(a.input.read_text())
    else:
        with urlopen(Request(URL,headers={'User-Agent':'PoundLens official role refresh'}),timeout=30) as r:doc=json.load(r)
    data=capture(doc)
    with tempfile.NamedTemporaryFile('w',dir=a.output.parent,delete=False) as f:json.dump(data,f,ensure_ascii=False,indent=2);f.write('\n')
    os.replace(f.name,a.output);print('Verified prime minister appointments:',len(data['rows']))
if __name__=='__main__':main()
