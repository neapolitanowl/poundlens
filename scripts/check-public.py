#!/usr/bin/env python3
"""Check the exact static-site file allowlist and published size before deployment."""
import json
from pathlib import Path
root=Path(__file__).resolve().parents[1]/'apps/web'
def read(name):
    return json.loads((root/name).read_text(encoding='utf-8'))
allowed={'.gitkeep','index.html','style.css','favicon.png','theme.js','app.mjs','model.mjs','report-model.mjs','expense-overview.mjs','expense-help.mjs','evidence.mjs','portrait-credits.mjs','release.json'}
for folder in ['data','archive']:
    allowed.add(folder+'/manifest.json')
    allowed.update(folder+'/'+f for f in read(folder+'/manifest.json')['files'])
sources=read('data/index.json')['years']+read('archive/catalog.json')['years']
allowed.update('reports/'+y+'.json' for y in sources)
assert read('release.json')['version']=='1.0.1'
actual=set()
size=0
for p in root.rglob('*'):
    if p.is_symlink():raise SystemExit('Symlink in public output: '+str(p))
    if p.is_file():
        actual.add(p.relative_to(root).as_posix());size+=p.stat().st_size
if actual!=allowed:
    raise SystemExit(f'Unexpected publication files: {actual-allowed}; missing: {allowed-actual}')
if size>=1_000_000_000:raise SystemExit('Pages 1 GB site size limit exceeded')
print(f'Public-site file allowlist PASS: {len(actual)} files, {size/1_000_000:.1f} MB')
