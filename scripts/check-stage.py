#!/usr/bin/env python3
import json,sys,re
from pathlib import Path
root=Path(sys.argv[1])
files=[p for p in root.rglob('*') if p.is_file()]
assert not any(p.is_symlink() for p in root.rglob('*')), 'Symlink in staged output'
assert all(p.stat().st_size<=25*1024*1024 for p in files),'A public file exceeds 25 MiB'
assert sum(p.stat().st_size for p in files)<1_000_000_000,'GitHub Pages 1 GB size limit'
index=json.loads((root/'data/share-index.json').read_text())
for k in index:
    assert re.fullmatch(r'(?:home|(?:mp|ministerial)/[A-Za-z0-9_-]+)',k)
    assert (root/'og'/ (k+'.png')).is_file() and (root/'share'/(k+'.html')).is_file()
    html=(root/'share'/(k+'.html')).read_text()
    assert 'property="og:image"' in html and 'name="twitter:card"' in html
print('Staged site PASS:',len(files),'files;',len(index),'share previews')
