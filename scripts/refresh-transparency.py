#!/usr/bin/env python3
"""Capture bounded public procurement awards and current Commons interests to a review candidate.
No credentials or publishing. Selected declared context only; no contact/address fields.
"""
import argparse
from datetime import datetime, timedelta, timezone
from decimal import Decimal, ROUND_HALF_UP
import hashlib
import json
from pathlib import Path
import re
import time
from urllib.parse import urlencode, urlsplit
from urllib.request import Request, urlopen
from interest_details import project, validate_snapshot

SOURCES={
    'Find a Tender': ('www.find-tender.service.gov.uk','/api/1.0/ocdsReleasePackages'),
    'Contracts Finder': ('www.contractsfinder.service.gov.uk','/Published/Notices/OCDS/Search'),
    'Commons interests': ('interests-api.parliament.uk','/api/v2/Interests'),
}
def pages(url,source,max_pages=100):
    host,path=SOURCES[source]; seen=set()
    for _ in range(max_pages):
        parts=urlsplit(url)
        if parts.scheme!='https' or parts.netloc!=host or parts.path!=path or url in seen:
            raise ValueError('Unexpected or repeated pagination link')
        seen.add(url)
        for attempt in range(3):
            try:
                with urlopen(Request(url,headers={'User-Agent':'PoundLens/1.2 public records'}),timeout=60) as r:
                    if urlsplit(r.geturl()).netloc!=host:raise ValueError('Unexpected redirect')
                    raw=r.read(32*1024*1024+1)
                if len(raw)>32*1024*1024:raise ValueError('Source page exceeds size bound')
                d=json.loads(raw)
                break
            except (OSError,TimeoutError):
                if attempt==2:raise
                time.sleep(2**attempt)
        yield d,hashlib.sha256(raw).hexdigest()
        links=d.get('links',{})
        url=links.get('next') if isinstance(links,dict) else next((l['href'] for l in links if l.get('rel')=='nextPage'),None)
        if not url:return
    raise ValueError('Pagination exceeded safety limit; candidate not complete')

def pence(v):
    if v is None:return None
    d=Decimal(str(v))
    if not d.is_finite():raise ValueError('Nonfinite monetary amount')
    n=int((d*100).quantize(Decimal('1'),rounding=ROUND_HALF_UP))
    if abs(n)>2**53-1:raise ValueError('Unsafe monetary amount')
    return n

def awards(packages,source):
    rows={}
    for package in packages:
        for r in package['releases']:
            if not set(r.get('tag',[]))&{'award','awardUpdate','contract','contractUpdate'}:continue
            notice=r['id']
            if source=='Find a Tender':
                if not re.fullmatch(r'\d{6}-\d{4}',notice):continue
                url='https://www.find-tender.service.gov.uk/Notice/'+notice
            else:
                docurls=[d.get('url','') for a in r.get('awards',[]) for d in a.get('documents',[]) if d.get('documentType')=='awardNotice']
                url=next((u for u in docurls if re.fullmatch(r'https://www\.contractsfinder\.service\.gov\.uk/Notice/[0-9a-fA-F-]{36}',u)),None)
                if not url:continue
            for a in r.get('awards',[]):
                suppliers=sorted({s['name'] for s in a.get('suppliers',[]) if s.get('name')})
                title=a.get('title') or r.get('tender',{}).get('title')
                if not title or not suppliers:continue
                value=a.get('value') or {}
                currency=value.get('currency')
                amount=pence(value.get('amount')) if currency and re.fullmatch('[A-Z]{3}',currency) else None
                row={'source':source,'ocid':r['ocid'],'awardId':a['id'],'noticeDate':r['date'][:10],
                     'awardDate':(a.get('date') or '')[:10],'status':a.get('status') or 'not stated',
                     'buyer':(r.get('buyer') or {}).get('name','Not stated'),'title':title,'suppliers':suppliers,
                     'amount':amount,'currency':currency if amount is not None else None,'url':url}
                key=(r['ocid'],a['id'])
                if key not in rows or r['date']>rows[key][0]:rows[key]=(r['date'],row)
    return [r for _,r in rows.values()]

def interests(packages,date):
    results=[d['totalResults'] for d in packages];items=[r for d in packages for r in d['items']]
    if len(set(results))!=1 or len(items)!=results[0] or len({r['id'] for r in items})!=len(items):raise ValueError('Register changed during pagination; retry')
    members={}
    for r in items:
        member=r.get('registrant',{}).get('memberDetail');versions=r.get('versions',[])
        if not member or not versions:continue
        members.setdefault(str(member['id']),[]).append(project(r))
    register={'schema':2,'date':date,'source':'https://interests-api.parliament.uk/api/v2/Interests?Type=Commons&ExcludeExpired=True','count':len(items),'members':members}
    validate_snapshot(register)
    return register

def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--output',required=True,type=Path);parser.add_argument('--days',default=7,type=int,choices=range(1,15));parser.add_argument('--interests-only',action='store_true',help='Refresh only the current register, leaving contract data untouched');args=parser.parse_args()
    if args.output.exists():raise SystemExit('Use a new candidate directory, never the public tree')
    end=datetime.now(timezone.utc).replace(hour=0,minute=0,second=0,microsecond=0);start=end-timedelta(days=args.days)
    periods={};records=[];hashes={}
    for source,prefix in ([] if args.interests_only else [('Find a Tender','updated'),('Contracts Finder','published')]):
        host,path=SOURCES[source];dates={prefix+'From':start.strftime('%Y-%m-%dT%H:%M:%SZ'),prefix+'To':end.strftime('%Y-%m-%dT%H:%M:%SZ'),'limit':100}
        if source=='Find a Tender':dates['stages']='award'
        url='https://'+host+path+'?'+urlencode(dates)
        captured=list(pages(url,source));hashes[source]=[h for _,h in captured]
        periods[source]={'from':dates[prefix+'From'],'to':dates[prefix+'To'],'pages':len(captured),'query':url}
        records+=awards([d for d,_ in captured],source)
    host,path=SOURCES['Commons interests'];url='https://'+host+path+'?Type=Commons&ExcludeExpired=True&Take=250&ExpandChildInterests=False&SortOrder=PublishingDateDescending&Skip=0'
    captured=list(pages(url,'Commons interests'));hashes['Commons interests']=[h for _,h in captured]
    register=interests([d for d,_ in captured],end.date().isoformat())
    contracts={'schema':1,'date':end.date().isoformat(),'periods':periods,'rows':sorted(records,key=lambda r:(r['noticeDate'],r['source'],r['awardId']),reverse=True)}
    args.output.mkdir(parents=True)
    for name,data in ([('contracts.json',contracts)] if not args.interests_only else [])+[('interests.json',register),('source-checksums.json',hashes)]:
        (args.output/name).write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8')
    print(f'Review candidate: {len(records)} awards, {register["count"]} current register entries. Not published. Review selected narrative fields and linked parent entries before copying.')
if __name__=='__main__':main()
