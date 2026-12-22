#!/usr/bin/env python3
"""Verify the exact new public-file allowlist, source identity and row schemas."""
import hashlib,json,re,runpy,sys
from datetime import date
from pathlib import Path
m=runpy.run_path(str(Path(__file__).with_name('daily-data.py')))
def verify(web):
    base=web/'transparency/expanded'
    read=lambda p:json.loads(p.read_text())
    idx=read(base/'index.json');manifest=read(base/'manifest.json');assert idx['schema']==manifest['schema']==1
    allowed={'transparency/expanded/index.json','transparency/expanded/manifest.json'}
    for url,entry in manifest['sources'].items():
        assert m['safe_url'](url) and re.fullmatch('[a-f0-9]{64}',entry['sha256'])
    for e in idx['entries']:
        assert m['safe_url'](e['url'])
        if not e.get('file'):continue
        f=e['file'];assert re.fullmatch(r'(?:ministerial/[a-f0-9]{20}-[a-f0-9]{16}|funding/\d{4}-[a-f0-9]{16})\.json',f)
        path=base/f;assert path.is_file() and not path.is_symlink()
        d=read(path);rows=d['rows'];assert d['schema']==1 and len(rows)==e['rows']
        assert 'transparency/expanded/'+f not in allowed
        allowed.add('transparency/expanded/'+f)
        if e['dataset']=='funding':
            assert d['source']==e['url'] and m['safe_url'](d['export'])
            h=hashlib.sha256(json.dumps(rows,sort_keys=True).encode()).hexdigest()
            assert h==e['sha256'] and f.endswith(h[:16]+'.json')
            assert len({r['reference'] for r in rows})==len(rows)
            for r in rows:
                assert set(r)=={'reference','party','unit','donor','donorStatus','type','amount','accepted','received','decision'}
                assert date.fromisoformat(r['accepted']).year==d['year']
                assert type(r['amount']) is int and r['party']
        else:
            assert d['source']['url']==e['url'] and d['sha256']==e['sha256'] and f.endswith(d['sha256'][:16]+'.json')
            for r in rows:
                assert set(r)<= {'id','row','person','date','kind','what','provider','amount','status','destination','departure','end','mode','travel','associated','outcome','rawDate','rawAmount','amountScope','officials','partner','sheet'}
                assert r['id']==m['digest']((e['url']+'#'+(r['sheet']+'#' if r.get('sheet') else '')+str(r['row'])).encode())[:24]
                assert r['kind'] in ('travel','hospitality','meeting','gift') and (r['amount'] is None or type(r['amount']) is int)
                assert re.fullmatch(r'\d{4}(?:-\d{2}){1,2}',r['date']) and date(1997,1,1)<=date.fromisoformat(r['date']+('-01' if len(r['date'])==7 else ''))<=date(date.today().year,12,31)
    council=web/'transparency/council-sources'
    authorities=read(council/'authorities.json')['authorities']
    assert all(re.fullmatch('[EWSN]\\d{8}',k) and v for k,v in authorities.items())
    allowed.update({'transparency/council-sources/authorities.json','transparency/council-sources/index.json'})
    for year,e in read(council/'index.json')['years'].items():
        assert re.fullmatch(r'\d{4}-\d{2}',year) and m['safe_url'](e['page'])
        if not e.get('file'):continue
        assert e['file']=='years/'+year+'.json' and m['safe_url'](e['source'])
        data=read(council/e['file']);assert data['year']==year and data['source']==e['source'] and data['sha256']==e['http']['sha256']
        assert len(data['rows'])==e['rows'] and len({r['ons'] for r in data['rows']})==len(data['rows'])
        for r in data['rows']:
            assert re.fullmatch(r'E\d{8}',r['ons']) and len(r['values'])==len(data['labels']) and all(v is None or type(v)is int for v in r['values'])
        allowed.add('transparency/council-sources/'+e['file'])
    for path in (council/'finance').glob('*.json'):
        data=read(path);assert path.name==data['year']+'.json' and re.fullmatch(r'\d{4}-\d{2}',data['year'])
        assert data['schema']==1 and m['safe_url'](data['page'])
        for kind,table in data['tables'].items():
            assert kind in ('funding','services','parking','grants') and m['safe_url'](table['source']) and re.fullmatch('[a-f0-9]{64}',table['sha256'])
            assert all(isinstance(label,str) and label for label in table['labels'])
            for code,values in table['rows'].items():
                assert re.fullmatch(r'E\d{8}',code) and len(values)==len(table['labels']) and all(v is None or type(v) is int for v in values)
        allowed.add(str(path.relative_to(web)))
    actual={str(p.relative_to(web)) for folder in (base,council) for p in folder.rglob('*') if p.is_file() or p.is_symlink()}
    assert actual==allowed, ('Unexpected or missing expanded files',sorted(actual-allowed),sorted(allowed-actual))
    return allowed
if __name__=='__main__':
    print('Expanded source allowlist PASS:',len(verify(Path(sys.argv[1] if len(sys.argv)>1 else 'apps/web'))),'files')
