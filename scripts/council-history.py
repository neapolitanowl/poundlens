#!/usr/bin/env python3
"""Collect official English revenue outturn tables, preserving unsupported years as links."""
import argparse, io, json, re, runpy, zipfile
from concurrent.futures import ThreadPoolExecutor
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path
from xml.etree import ElementTree as ET
from datetime import date
m=runpy.run_path(str(Path(__file__).with_name('daily-data.py')))
T='{urn:oasis:names:tc:opendocument:xmlns:table:1.0}'
O='{urn:oasis:names:tc:opendocument:xmlns:office:1.0}'
P='{urn:oasis:names:tc:opendocument:xmlns:text:1.0}'
def parse(raw):
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        if z.getinfo('content.xml').file_size>150_000_000:raise ValueError('Workbook exceeds size bound')
        root=ET.fromstring(z.read('content.xml'))
    def cells(row):
        out=[]
        for c in row:
            if c.tag not in (T+'table-cell',T+'covered-table-cell'):continue
            n=min(int(c.get(T+'number-columns-repeated','1')),220-len(out))
            out.extend([(' '.join(''.join(p.itertext()) for p in c.iter(P+'p')).strip(),c.get(O+'value'))]*n)
            if len(out)==220:break
        return out
    for table in root.iter(T+'table'):
        rows=[cells(r) for r in table.iter(T+'table-row')]
        idx=next((i for i,r in enumerate(rows[:30]) if len(r)>5 and m['norm'](r[0][0])=='ecode' and m['norm'](r[1][0])=='onscode' and m['norm'](r[2][0])=='localauthority'),None)
        if idx is None:continue
        if not any('£ thousand' in c[0] or '£ thousands' in c[0] for r in rows[:idx] for c in r):continue
        h=[v[0] for v in rows[idx]]
        cols=[i for i,x in enumerate(h) if i>=7 and x and ('netcurrentexpenditure' in m['norm'](x) or i<21)]
        if len(cols)<10 or not any('totalserviceexpenditure' in m['norm'](h[i]) for i in cols):continue
        labels=[h[i] for i in cols]; result=[]
        for r in rows[idx+1:]:
            if len(r)<=max(cols) or not re.fullmatch(r'E\d{4}',r[0][0]) or not re.fullmatch(r'E(?:06|07|08|09|10)\d{6}',r[1][0]) or not r[2][0]:continue
            values=[]
            for i in cols:
                v=r[i][1]
                if v is None:values.append(None)
                else:
                    p=Decimal(v)*1000
                    if not p.is_finite() or abs(p)>2**53-1:raise ValueError('Invalid monetary figure')
                    values.append(int(p.quantize(Decimal('1'),rounding=ROUND_HALF_UP)))
            result.append({'code':r[0][0],'ons':r[1][0],'name':r[2][0],'type':r[4][0],'certification':r[6][0],'values':values})
        if len(result)<100 or len({r['ons'] for r in result})!=len(result):continue
        return labels,result
    raise ValueError('No recognised individual-authority outturn table')
def main():
    p=argparse.ArgumentParser();p.add_argument('--web',type=Path,default=Path('apps/web'));p.add_argument('--from-year',type=int,default=2010);p.add_argument('--to-year',type=int,default=date.today().year-1);a=p.parse_args()
    root=a.web/'transparency/council-sources';index=root/'index.json'
    old=json.loads(index.read_text()) if index.exists() else {'schema':1,'years':{}}
    def capture(y):
        yr=f'{y}-{str(y+1)[-2:]}';page=f'https://www.gov.uk/government/statistics/local-authority-revenue-expenditure-and-financing-england-{y}-to-{y+1}-individual-local-authority-data-outturn'
        previous=old['years'].get(yr,{});cap=m['Capture']({},root)
        try:
            raw,_=cap.fetch(page,False);links=m['Links'](page);links.feed(raw.decode('utf-8',errors='replace'))
            options=[u for u,t in links.links if u.lower().endswith('.ods') and ('rs_' in u.lower() or 'rs ' in t.lower() or 'summary' in t.lower()) and ('la' in u.lower() or 'local authority' in t.lower())]
            if not options:raise ValueError('Original page has no recognised summary ODS')
            url=options[0];cap.state[url]=previous.get('http',{});raw,info=cap.fetch(url,bool(previous.get('file')) and previous.get('parserVersion')==2)
            if raw is None:return yr,previous
            labels,rows=parse(raw);file='years/'+yr+'.json'
            m['atomic'](root/file,{'schema':1,'year':yr,'labels':labels,'rows':rows,'source':url,'sha256':info['sha256']})
            return yr,{'status':'Parsed','file':file,'source':url,'page':page,'http':info,'rows':len(rows),'parserVersion':2}
        except Exception as e:
            print(yr,type(e).__name__,str(e)[:160],flush=True)
            if previous.get('file'):return yr,previous
            return yr,{'status':'Official source search · not ingested','page':page,'rows':0}
    with ThreadPoolExecutor(max_workers=4) as pool:
        for yr,entry in pool.map(capture,range(a.from_year,a.to_year+1)):
            old['years'][yr]=entry
            print(yr,entry['status'],entry['rows'],flush=True)
    m['atomic'](index,old)
if __name__=='__main__':main()
