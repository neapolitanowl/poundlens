#!/usr/bin/env python3
"""Check the exact static-site file allowlist and published size before deployment."""
import json
from pathlib import Path
root=Path(__file__).resolve().parents[1]/'apps/web'
def read(name):
    return json.loads((root/name).read_text(encoding='utf-8'))
allowed={'.gitkeep','directory.mjs','ministerial.mjs','ministerial-records.mjs','ministerial-additions.mjs','statistics.html','statistics.mjs','ministerial-page.mjs','ministerial.html','profile-scroll.mjs','index.html','style.css','favicon.png','theme.js','app.mjs','model.mjs','report-model.mjs','expense-overview.mjs','expense-help.mjs','evidence.mjs','portrait-credits.mjs','release.json','mps.html','government.html','about.html','home.mjs','government.mjs','government-data.json','public-spending.mjs','site-config.mjs','support.mjs','editorial.mjs','_headers'}
allowed.update({'records.html','records.mjs','donor-model.mjs','transparency/donors.json','member-records.mjs','inflation.mjs','transparency/contracts.json','transparency/councils.json','transparency/departments.json','transparency/donations.json','transparency/interests.json','transparency/inflation.json','transparency/corrections.json'})
allowed.update({'analytics-consent.js','reader-model.mjs','postcode-search.mjs','share.mjs','site-stats.mjs','journey-model.mjs','household-costs.mjs','connections.html','connections.mjs','transparency/government-detail.json','transparency/cross_references.json','transparency/site-stats.json','transparency/site-traffic-history.json'})
# Reviewed optional journey details must be bound to exactly the published source hash.
import runpy
history_validator=runpy.run_path(str(root.parent.parent/'scripts/archive-public-records.py'))['verify_current']
_,history_files=history_validator(root)
allowed.update(history_files)
allowed.update({'public-history.mjs','history.html','history.mjs','councils.html','councils.mjs','historical-data.html','historical-data.mjs','historical-ministerial.mjs','freshness.mjs','spending-context.mjs'})
allowed.update({'public-cost-review.mjs','council-reader.mjs','review-links.mjs','transparency/review-links.json','transparency/spotlight.json','transparency/commons-directory.json','other-role-records.mjs','reading-format.mjs','event-context.mjs','transparency/prime-ministers.json','transparency/social-records.json','og/home.png'})
allowed.update({'public-office.mjs','transparency/council-representatives.json','transparency/council-officeholders.json','transparency/regional-mayors.json'})
allowed.update({'role-records.html','role-records.mjs','supplier-links.mjs','transparency/role-records.json','transparency/commons-interests-history.json','transparency/supplier-links.json'})
from interest_details import validate_snapshot
validate_snapshot(read('transparency/commons-interests-history.json'),include_expired=True)
allowed.update(runpy.run_path(str(root.parent.parent/'scripts/verify-expanded.py'))['verify'](root))
journey_validator=runpy.run_path(str(root.parent.parent/'scripts/build-journeys.py'))['validate']
for p in (root/'journeys').glob('*.json'):
    y=p.stem
    if y not in read('data/index.json')['years']+read('archive/catalog.json')['years']:raise SystemExit('Unknown journey year')
    index=read('archive/'+y+'/index.json') if y in read('archive/catalog.json')['years'] else read('data/index.json')
    source=next(s for s in index['sources'] if s['source_id']=='business_costs_'+y)
    journey_validator(json.loads(p.read_text()),source,y)
    allowed.add('journeys/'+p.name)
for folder in ['data','archive']:
    allowed.add(folder+'/manifest.json')
    allowed.update(folder+'/'+f for f in read(folder+'/manifest.json')['files'])
sources=read('data/index.json')['years']+read('archive/catalog.json')['years']
allowed.update('reports/'+y+'.json' for y in sources)
assert read('release.json')['version']=='2.2.5'
stats=read('transparency/site-stats.json')
assert stats['schema']==1 and stats['status'] in ('not_configured','available')
if stats['status']=='available':
    import datetime
    datetime.date.fromisoformat(stats['date'])
    assert all(type(stats[k]) is int and stats[k]>=0 for k in ('pageViews','activeUsers'))
    topic_codes={'mp-expenses','government','ministers','travel','hospitality','connected','tv-licences','rent','council-tax','donors','contracts','councils','statistics'}
    if 'lookups' in stats:
        import re
        assert len(stats['lookups'])<=5
        known={}
        for path in [root/'data/index.json',*sorted((root/'archive').glob('*/index.json'),reverse=True)]:
            for m in sorted(json.loads(path.read_text())['members'],key=lambda r:r['year'],reverse=True):
                if m.get('identity') in ('matched','reviewed_alias') and str(m['id']).isdigit(): known.setdefault(str(m['id']),(m['name'],m['year']))
        for x in stats['lookups']:
            assert type(x['count']) is int and x['count']>=10
            if x['kind']=='topic': assert x['key'] in topic_codes and set(x)=={'kind','key','count'}
            else: assert x['kind']=='mp' and set(x)=={'kind','key','count','year','name'} and known.get(x['key'])==(x['name'],x['year'])
    assert len(stats['topics'])<=5 and all(x['key'] in topic_codes and type(x['count']) is int and x['count']>=10 for x in stats['topics'])
traffic=read('transparency/site-traffic-history.json')
assert set(traffic)=={'schema','from','to','days'} and traffic['schema']==1 and isinstance(traffic['days'],list)
if traffic['from'] is None:
    assert traffic['to'] is None and not traffic['days']
else:
    from datetime import date
    start,end=date.fromisoformat(traffic['from']),date.fromisoformat(traffic['to'])
    assert start<=end
    seen=set()
    for d in traffic['days']:
        assert set(d)=={'date','pageViews','activeUsers'}
        day=date.fromisoformat(d['date'])
        assert start<=day<=end and day not in seen and type(d['pageViews']) is int and d['pageViews']>=0 and type(d['activeUsers']) is int and d['activeUsers']>=10
        seen.add(day)
actual=set()
size=0
for p in root.rglob('*'):
    if p.is_symlink():raise SystemExit('Symlink in public output: '+str(p))
    if p.is_file():
        actual.add(p.relative_to(root).as_posix());size+=p.stat().st_size
        if p.stat().st_size>25*1024*1024:raise SystemExit('Cloudflare Pages 25 MiB file limit exceeded: '+str(p))
if actual!=allowed:
    raise SystemExit(f'Unexpected publication files: {actual-allowed}; missing: {allowed-actual}')
if size>=1_000_000_000:raise SystemExit('Pages 1 GB site size limit exceeded')
print(f'Public-site file allowlist PASS: {len(actual)} files, {size/1_000_000:.1f} MB')

import subprocess,sys
subprocess.run([sys.executable,str(root.parent.parent/'scripts/verify-government.py')],check=True)

subprocess.run([sys.executable,str(root.parent.parent/'scripts/verify-transparency.py')],check=True)
