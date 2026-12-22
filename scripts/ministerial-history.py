#!/usr/bin/env python3
"""Backfill official ministerial disclosure tables, including former departments.

Discovers quarterly publication pages from official departmental collections and
year-bounded GOV.UK searches. Each successful table is checkpointed into the
existing catalogue; unknown layouts remain linked. No estimates or invented dates.
Run from the repository root; safe to resume.
"""
import argparse, concurrent.futures as cf, datetime as dt, json, re, runpy
from pathlib import Path
from urllib.parse import urlencode,urljoin,urlsplit
from html import unescape
m=runpy.run_path(str(Path(__file__).with_name('daily-data.py')))
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--web',type=Path,default=Path('apps/web'));p.add_argument('--from-year',type=int,default=2010);p.add_argument('--to-year',type=int,default=dt.date.today().year);p.add_argument('--workers',type=int,default=16);p.add_argument('--existing-only',action='store_true');p.add_argument('--workbooks-only',action='store_true');p.add_argument('--search-pages',type=int,default=10)
    a=p.parse_args();root=a.web/'transparency/expanded';idx=root/'index.json';mf=root/'manifest.json'
    index=json.loads(idx.read_text());manifest=json.loads(mf.read_text());entries={e.get('file') if e['dataset']=='funding' or e['status']=='Superseded edition' else e['url']:e for e in index['entries']}
    cap=m['Capture'](manifest['sources'],root)
    def save():
        index['entries']=sorted(entries.values(),key=lambda e:(e['dataset'],e.get('year',''),e['url'],e.get('file','')))
        m['atomic'](mf,manifest);m['atomic'](idx,index)
    def put(e):
        old=entries.get(e['url'])
        if old and old.get('file') and old['file']!=e.get('file'):
            if not e.get('file'):return # never remove a valid parsed file on parser failure
            entries[old['file']]={**old,'status':'Superseded edition'}
        if e.get('file'):entries.pop(e['file'],None)
        entries[e['url']]=e
    def parallel(tasks,fn):
        with cf.ThreadPoolExecutor(max_workers=a.workers) as pool:
            fs={pool.submit(fn,t):t for t in tasks}
            for f in cf.as_completed(fs):
                try:yield f.result()
                except Exception as exc:
                    print('Source unavailable:',str(fs[f])[:140],type(exc).__name__,flush=True)
    files={e['url']:e.copy() for e in index['entries'] if e['dataset']=='ministerial' and e['status']!='Superseded edition' and urlsplit(e['url']).path.lower().endswith('.csv') and (not e.get('file') or 'travel' in e['title'].lower())}
    def file(e):return cap.data_file(e)
    if a.workbooks_only:
        files={e['url']:e.copy() for e in index['entries'] if e['dataset']=='ministerial' and e['status']!='Superseded edition' and urlsplit(e['url']).path.lower().endswith(('.xls','.xlsx','.ods')) and not e.get('file')}
    count=0
    for e in parallel(files.values(),file):
        put(e);count+=1
        if count%30==0:save();print('Rechecked existing tables:',count,flush=True)
    save()
    if a.existing_only or a.workbooks_only:return
    collections={u:{'dataset':'ministerial','url':u,'title':'Ministerial official collection'} for u in m['COLLECTIONS']['ministerial']}
    pages={e['url']:e for e in entries.values() if e['dataset']=='ministerial' and '/government/publications/' in e['url'] and not e.get('file')}
    def search(task):
        y,phrase=task;found=[]
        for first in range(0,a.search_pages*100,100):
            url='https://www.gov.uk/api/search.json?'+urlencode({'q':phrase,'count':100,'start':first,'fields':'title,link,public_timestamp','filter_public_timestamp':f'from:{y}-01-01,to:{y}-12-31','order':'-public_timestamp'})
            raw,_=cap.fetch(url,False);d=json.loads(raw);items=d['results']
            for item in items:
                u=urljoin('https://www.gov.uk',item['link']);title=item['title']
                if m['safe_url'](u) and re.search(r'minister|hospitality',title,re.I) and '/government/publications/' in u:found.append({'dataset':'ministerial','url':u,'title':title,'published':str(item.get('public_timestamp',''))[:10]})
                if m['safe_url'](u) and '/government/collections/' in u and re.search(r'minister|hospitality',title,re.I):found.append({'dataset':'ministerial','url':u,'title':title})
            if len(items)<100:break
        return found
    for lst in parallel([(y,q) for y in range(a.from_year,a.to_year+1) for q in ('ministerial overseas travel','ministerial gifts hospitality meetings')],search):
        for e in lst:
            (collections if '/collections/' in e['url'] else pages)[e['url']]=e
    def discover(e):
        # On GOV.UK, use only publications and downloadable attachments; no recursive site crawl.
        raw,_=cap.fetch(e['url'],False)
        html=raw.decode('utf-8',errors='replace');parser=m['Links'](e['url']);parser.feed(html)
        published=re.search(r"""<meta[^>]+(?:name|property)=["'](?:govuk:first_published_at|article:published_time|govuk:public_updated_at)["'][^>]+content=["'](\d{4}-\d{2}-\d{2})""",html,re.I)
        if published and not e.get('published'):e={**e,'published':published[1]}
        out=[]
        for u,t in parser.links:
            pt=urlsplit(u).path.lower()
            if u==e['url'] or not t:continue
            if '/government/publications/' in pt and re.search(r'minister|hospitality|overseas.travel',t+' '+pt,re.I):out.append({'dataset':'ministerial','url':u,'title':t})
            elif pt.endswith(('.csv','.xlsx','.xls','.ods','.pdf')) and urlsplit(u).hostname=='assets.publishing.service.gov.uk':
                out.append({'dataset':'ministerial','url':u,'title':t,'published':e.get('published',''),'publication':e['url'],'publicationTitle':e['title']})
        return e,out
    for e,children in parallel(collections.values(),discover):
        entries.setdefault(e['url'],{**e,'status':'Official source linked','rows':0})
        for x in children:
            if '/government/publications/' in x['url']:pages.setdefault(x['url'],x)
            elif x['url'].endswith('.csv'):files.setdefault(x['url'],x)
    print('Quarterly publication pages found:',len(pages),flush=True);save()
    checked=0
    for e,children in parallel(pages.values(),discover):
        entries.setdefault(e['url'],{**e,'status':'Official source linked','rows':0})
        for x in children:
            if x['url'].endswith('.csv'):
                if x['url'] not in entries or not entries[x['url']].get('file'):files[x['url']]=x
            elif urlsplit(x['url']).path.lower().endswith(('.ods','.xls','.xlsx','.pdf')):
                entries.setdefault(x['url'],{**x,'status':'Original document linked · unparsed','rows':0})
        checked+=1
        if checked%100==0:save();print('Publication pages checked:',checked,flush=True)
    new=[e for e in files.values() if not entries.get(e['url'],{}).get('file')]
    for e in new:entries.setdefault(e['url'],{**e,'status':'Official CSV linked · pending ingest','rows':0})
    save()
    # Prioritise older travel returns; preserve pending links if run is interrupted.
    new.sort(key=lambda e:(not bool(re.search(r'travel|overseas',e['title']+' '+e['url'],re.I)),e.get('published',''),e['url']))
    print('New or unsupported CSV tables:',len(new),flush=True)
    for e in parallel(new,file):
        put(e);count+=1
        if count%30==0:save();print('CSV tables checked:',count,flush=True)
    save();print('Complete search run; source gaps and unparsed files remain explicitly labelled.',flush=True)
if __name__=='__main__':main()
