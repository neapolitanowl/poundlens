#!/usr/bin/env python3
"""Prepare compact, validated static assets for an alternative public host.

Run check-public.py first with the full source tree. No deploy or DNS changes are made.
The compact host uses direct record URLs rather than generated per-record OG pages.
"""
import argparse, shutil
from pathlib import Path
from urllib.parse import urlparse
OLD='https://neapolitanowl.github.io/poundlens/'
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--site',type=Path,default=Path('apps/web'));p.add_argument('--output',type=Path,required=True);p.add_argument('--base',required=True);a=p.parse_args()
    base=a.base.rstrip('/')+'/';u=urlparse(base)
    if u.scheme!='https' or not u.hostname or u.username or u.password or u.query or u.fragment:raise SystemExit('Provide the intended public HTTPS base')
    root=a.site.resolve();out=a.output.resolve()
    if out.exists() or root in out.parents:raise SystemExit('Use a new output directory outside apps/web')
    if not (root/'data/index.json').is_file():raise SystemExit('Full verified data tree is required')
    if any(f.is_symlink() for f in root.rglob('*')):raise SystemExit('Symlinks are not allowed')
    shutil.copytree(root,out)
    for f in out.rglob('*'):
        if not f.is_file() or f.suffix not in {'.html','.mjs','.js','.xml','.txt'}:continue
        s=f.read_text(encoding='utf-8');new=s.replace(OLD,base)
        if f.name=='share.mjs':
            new=new.replace("u.pathname.startsWith('/poundlens/')","u.pathname.startsWith(new URL(base).pathname)")
            new=new.replace("const url=slug&&","const url=false&&") # direct links, no missing per-record preview path
        if new!=s:f.write_text(new,encoding='utf-8')
    files=[f for f in out.rglob('*') if f.is_file()]
    big=[str(f.relative_to(out)) for f in files if f.stat().st_size>25*1024**2]
    print(f'{len(files):,} static files, {sum(f.stat().st_size for f in files)/1024**2:,.1f} MiB.')
    if len(files)>20000 or big:raise SystemExit('Cloudflare Pages Free limit exceeded. Do not deploy until resolved. Oversized: '+', '.join(big))
    print('Passed free-plan file count and individual size checks. Test the destination before changing any DNS or repository visibility.')
if __name__=='__main__':main()
