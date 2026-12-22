#!/usr/bin/env python3
"""Capture every current Commons member independent of any IPSA claim."""
import argparse, concurrent.futures, datetime, json, os, tempfile
from pathlib import Path
from urllib.request import urlopen, Request
URL='https://members-api.parliament.uk/api/Members/Search?House=1&IsCurrentMember=true&take=20&skip='
def page(skip):
    with urlopen(Request(URL+str(skip),headers={'User-Agent':'PoundLens/2.2.2'}),timeout=30) as r:
        return json.load(r)
def capture():
    first=page(0);total=first['totalResults']
    if not 600<=total<=650:raise ValueError(f'Unexpected Commons roster total: {total}')
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        pages=[first,*pool.map(page,range(20,total,20))]
    if any(p['totalResults']!=total for p in pages):raise ValueError('Commons roster changed during fetch; retry')
    result={}
    for p in pages:
        for item in p['items']:
            v=item['value'];m=v['latestHouseMembership'];i=str(v['id'])
            if m['house']!=1 or m['membershipEndDate'] is not None or i in result:raise ValueError('Unexpected or duplicate membership')
            result[i]={'id':i,'name':v['nameDisplayAs'],'seat':m['membershipFrom'],'party':(v.get('latestParty') or {}).get('name','Not recorded'),'start':m['membershipStartDate'],'source':'roster'}
    if len(result)!=total:raise ValueError('Incomplete Commons roster; previous snapshot retained')
    return {'schema':1,'asOf':datetime.date.today().isoformat(),'source':URL+'0','people':sorted(result.values(),key=lambda x:x['id'])}
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--output',type=Path,default=Path('apps/web/transparency/commons-directory.json'));p.add_argument('--as-of');a=p.parse_args()
    d=capture()
    if a.as_of:d['asOf']=datetime.date.fromisoformat(a.as_of).isoformat()
    # Do not rewrite unchanged rosters daily just for the date.
    if a.output.exists():
        previous=json.loads(a.output.read_text())
        if previous['people']==d['people']:print('Commons roster unchanged:',len(d['people']));return
    a.output.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.NamedTemporaryFile(mode='w',encoding='utf-8',dir=a.output.parent,delete=False) as f:
        json.dump(d,f,ensure_ascii=False,separators=(',',':'));f.write('\n')
    os.replace(f.name,a.output);print('Verified Commons members:',len(d['people']))
if __name__=='__main__':main()
