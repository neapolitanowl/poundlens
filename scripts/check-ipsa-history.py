#!/usr/bin/env python3
"""Compare official older IPSA releases with the reviewed archive source checksums."""
import hashlib,json,sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.request import Request,urlopen
from urllib.parse import urlsplit
sources=json.loads(Path('apps/web/archive/catalog.json').read_text())['sources']
def check(s):
    u=s['source_url']
    if urlsplit(u).scheme!='https' or urlsplit(u).hostname!='www.theipsa.org.uk':raise ValueError('Unexpected IPSA URL')
    h=hashlib.sha256()
    with urlopen(Request(u,headers={'User-Agent':'PoundLens official data verifier'}),timeout=90) as r:
        while True:
            b=r.read(1024*1024)
            if not b:break
            h.update(b)
    return s['source_id'],h.hexdigest()!=s['sha256']
with ThreadPoolExecutor(max_workers=4) as pool:results=list(pool.map(check,sources))
changed=[s for s,v in results if v]
print('Official historical source changes:',changed)
if len(sys.argv)>1:
    with open(sys.argv[1],'a') as f:f.write('changed='+str(bool(changed)).lower()+'\n')
