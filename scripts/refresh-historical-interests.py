#!/usr/bin/env python3
"""Capture all available Commons API v2 records, including expired interests.

Separate from current register; this API does not supply all pre-2024 editions.
Reject incomplete/changed pagination; project only the existing public fields.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path
import hashlib, json, time
from urllib.parse import urlencode, urlsplit
from urllib.request import Request,urlopen
from interest_details import project,validate_snapshot

HOST='interests-api.parliament.uk'
BASE='https://'+HOST+'/api/v2/Interests'
PARAMS={'Type':'Commons','ExcludeExpired':'False','Take':'250','ExpandChildInterests':'False','SortOrder':'PublishingDateDescending'}
def fetch(skip):
    url=BASE+'?'+urlencode({**PARAMS,'Skip':skip})
    for attempt in range(3):
        try:
            with urlopen(Request(url,headers={'User-Agent':'PoundLens public register archive'}),timeout=35) as r:
                if urlsplit(r.geturl()).hostname!=HOST:raise ValueError('Unexpected redirect')
                raw=r.read(32*1024*1024+1)
            if len(raw)>32*1024*1024:raise ValueError('Oversized response')
            d=json.loads(raw)
            if d['skip']!=skip or d['take']!=250:raise ValueError('Unexpected pagination')
            return d,hashlib.sha256(raw).hexdigest()
        except (OSError,TimeoutError):
            if attempt==2:raise
            time.sleep(2**attempt)
def capture():
    first,hash0=fetch(0);total=first['totalResults']
    if total<1 or total>100000:raise ValueError('Unexpected result count')
    offsets=list(range(250,total,250));pages=[(first,hash0)]
    with ThreadPoolExecutor(max_workers=4) as pool:
        for i,result in enumerate(pool.map(fetch,offsets),1):
            pages.append(result)
            if i%10==0:print('Captured pages',i+1,flush=True)
    items=[r for d,h in pages for r in d['items']]
    if any(d['totalResults']!=total for d,h in pages) or len(items)!=total or len({r['id'] for r in items})!=total:
        raise ValueError('Register changed during pagination; retry separately')
    # Recheck first page to guard against changes during collection.
    check,_=fetch(0)
    if check['totalResults']!=total or [r['id'] for r in check['items']]!=[r['id'] for r in first['items']]:raise ValueError('First page changed')
    members={}
    for r in items:
        m=r.get('registrant',{}).get('memberDetail')
        if m and r.get('versions'):members.setdefault(str(m['id']),[]).append(project(r))
    result={'schema':2,'date':datetime.now(timezone.utc).date().isoformat(),'source':BASE+'?Type=Commons&ExcludeExpired=False','count':total,'members':members,'scope':'API v2 including expired entries; older register editions remain officially archived and are not guaranteed in this API. Not a lifetime total.','pageHashes':[h for _,h in pages]}
    validate_snapshot(result, include_expired=True)
    return result
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--output',type=Path,required=True);a=p.parse_args()
    d=capture();a.output.parent.mkdir(parents=True,exist_ok=True);tmp=a.output.with_suffix('.tmp');tmp.write_text(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n');tmp.replace(a.output)
    print('Captured',d['count'],'register records for',len(d['members']),'member IDs.')
