"""Acquire historical IPSA sources and export a locally reviewable archive.

Annual source records are retained separately. Claim rows are never deduplicated.
"""
import argparse
import csv
import hashlib
import json
import re
from collections import Counter, defaultdict
from datetime import date, datetime
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor

from poundlens.contracts.ipsa import parse_candidate_pennies, date_format, MONEY
from poundlens.discovery.ipsa import Source, acquire, file_sha256, utc_now
from poundlens.parliament.history import load, capture, interval
from poundlens.parliament.identity import classify, coverage, period

YEARS = [f'{y}-{(y+1)%100:02}' for y in range(2010, 2025)]
DATASETS = {'total_spend':'totalSpend', 'financial_data':'otherInfo', 'business_costs':'individualBusinessCosts'}
CLAIM_HEADER = 'Parliamentary ID|Year|Date|Claim Number|Name|Constituency|Category|Cost Type|Short Description|Details|Journey Type|From|To|Travel|Nights|Mileage|Amount Claimed|Amount Paid|Amount Not Paid|Amount Repaid|Status|Reason If Not Paid|Supply Month|Supply Period'.split('|')
CLAIM_FIELDS = ['member_id','record_no','claim_number','claim_date','category','cost_type','status','claimed','paid','not_paid','repaid','outside_year']
AMOUNTS = ['claimed','paid','not_paid','repaid']
SPEND_COMPONENTS = ['office_spend','staffing_spend','accommodation_spend','winding_up_spend','start_up_spend','travel_subsistence_uncapped','other_costs_uncapped']
SPEND = {}
for key, labels in [('office',['Office']),('staffing',['Staffing']),('accommodation',['Accommodation']),('winding_up',['Wind-up','Winding-up']),('start_up',['Start-up'])]:
    SPEND[key+'_budget'] = [x+s for x in labels for s in (' budget',' maximum budget available')]
    SPEND[key+'_spend'] = [x+' spend' for x in labels]
    SPEND[key+'_remaining'] = ['Remaining '+x.lower()+' budget' for x in labels]
SPEND.update(travel_subsistence_uncapped=['Travel and subsistence spend','Travel and subsistence (uncapped)'],other_costs_uncapped=['Other costs spend','Other costs (uncapped)'],travel_budget=['Travel and subsistence maximum budget available'],other_budget=['Other costs maximum budget available'])
FINANCE = {'basic_salary':['Basic salary','Basic salary received during 2018-19'], 'additional_salary':['Additional salary'], 'resettlement_loss_of_office':['Resettlement Payment Amount','Resettlement/Loss-of-office Payment','LOOP / Resettlement Payment Amount'], 'lalp_amount':['LALP amount'], 'advance_loan_outstanding':['Advance loan outstanding'], 'advance_loan_repayment':['Repayment of advance loan'], 'office_deposit_loan_outstanding':['Office deposit loan outstanding'], 'office_deposit_loan_repayment':['Repayment of office deposit loan'], 'accommodation_loan_outstanding':['Accommodation loan outstanding','Accomodation loan outstanding'], 'accommodation_loan_repayment':['Repayment of accommodation loan','Repayment of accomodation loan'], 'reward_recognition_payments':['Reward and recognition payments'], 'contingency_applied':['Contingency amount applied for'], 'contingency_granted':['Contingency amount granted'], 'debts_written_off':['Debts incurred by the MP which IPSA has written off']}

def clean(s): return s.strip().lstrip('\ufeff').strip().rstrip('.').lower()
def dump(path, obj):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(obj, ensure_ascii=False, separators=(',',':'), allow_nan=False)+'\n', encoding='utf-8')
def source(year,dataset): return Source(dataset,year,DATASETS[dataset],year[2:].replace('-','_'),'historic published')
def acquire_one(raw, s):
    p=raw/s.filename; meta=p.with_suffix('.json')
    if p.is_file() and meta.is_file():
        m=json.loads(meta.read_text());
        if m['sha256'] != file_sha256(p) or m['source_url'] != s.url: raise ValueError(f'Cached source mismatch: {p}')
        return
    temp=p.with_suffix('.part'); m=acquire(s,temp,None,250*1024*1024)
    m.update(source_id=s.id,financial_year=s.financial_year,dataset=s.dataset,source_url=s.url,retrieved_at_utc=utc_now(),size_bytes=temp.stat().st_size)
    temp.replace(p); dump(meta,m); print('Captured',s.id,flush=True)

def rows(path):
    with path.open(encoding='utf-8-sig',newline='') as f:
        reader=csv.reader(f,strict=True); header=[clean(x) for x in next(reader)]
        for i,row in enumerate(reader,1):
            if len(row)!=len(header): raise ValueError(f'{path.name}: source row {i}: unexpected width')
            yield i,header,row

def pick(d, aliases):
    for k in aliases:
        if clean(k) in d: return d[clean(k)]
    return None

def amount(raw, key, notes):
    if raw is None:return None
    try:return parse_candidate_pennies(raw)
    except ValueError:
        s=raw.strip()
        if not s:return None
        # Round only recognised, finite sub-penny decimal amounts for display.
        s2=s.replace('£-','-£')
        if s2.startswith('(') and s2.endswith(')'):s2='-'+s2[1:-1]
        if MONEY.fullmatch(s2):
            p=int((Decimal(s2.replace('£','').replace(',',''))*100).quantize(Decimal('1'),rounding=ROUND_HALF_UP))
            notes.append({'field':key,'raw':raw,'state':'rounded_subpenny'});return p
        notes.append({'field':key,'raw':raw,'state':'unavailable_token'});return None

def member_id(raw, dataset, year, n):
    return str(int(raw)) if raw and raw.strip().isdigit() and int(raw)>0 else f'unresolved-{year}-{dataset}-{n}'

def get_ids(raw):
    ids=set()
    for p in raw.glob('*.csv'):
        is_claim=p.name.startswith('business_costs_')
        for n,h,r in rows(p):
            v=r[0] if is_claim else r[-1]
            if v.strip().isdigit() and int(v)>0:ids.add(int(v))
    return ids

def annual_rows(path,year,dataset):
    grouped=defaultdict(list)
    for n,h,r in rows(path):
        d=dict(zip(h,r));
        if 'pid' not in d or not any(k in d for k in ("mp's name",'mp name')):raise ValueError(f'Unrecognised header {path}')
        i=member_id(d['pid'],dataset,year,n); name=pick(d,["MP's name",'MP name']); old=d.get('previous constituency') or ''; current=d.get('constituency since 5 july 2024') or d.get('constituency') or ''; seats=list(dict.fromkeys(s for s in (current,old) if s.strip() and s.strip().lower() not in ('n/a','na','-')))
        notes=[]; fields=SPEND if dataset=='total_spend' else FINANCE
        data={k:amount(pick(d,a),k,notes) for k,a in fields.items() if pick(d,a) is not None}
        if dataset=='total_spend':
            total_raw=d.get('overall total spend for this financial year')
            vals=[data[k] for k in SPEND_COMPONENTS if data.get(k) is not None]
            total=amount(total_raw,'reported_total',notes) if total_raw is not None else sum(vals) if vals else None
            total_method='IPSA overall total' if total_raw is not None else 'Sum of available spending categories'
        else:total=None; total_method=None
        grouped[i].append(dict(record=n,sourceId=d['pid'],name=name,seat=' / '.join(seats) or 'Unspecified',seats=seats,data=data,total=total,totalMethod=total_method,annotations=notes))
    return grouped

def profile(h):
    def fmt(d,k):return d[k][:10] if d[k] else None
    return {'names':[dict(display_name=r['nameDisplayAs'] or r.get('nameListAs'),start_date=fmt(r,'startDate'),end_date=fmt(r,'endDate')) for r in h['nameHistory']], 'seats':[dict(constituency=r['membershipFrom'],constituency_id=r['membershipFromId'],start_date=fmt(r,'membershipStartDate'),end_date=fmt(r,'membershipEndDate')) for r in h['houseMembershipHistory'] if r['house']==1], 'parties':[dict(party_id=r['party']['id'] if r['party'] else None,party_name=r['party']['name'] if r['party'] else 'Unknown',start_date=fmt(r,'startDate'),end_date=fmt(r,'endDate')) for r in h['partyHistory']]}

def affiliations(h,year,asof,status):
    if h is None:return 'Identity review',[]
    start,end=period(year,asof); parties=set()
    for p in h['partyHistory']:
        a,b=interval(p,'startDate','endDate')
        for s in h['houseMembershipHistory']:
            if s['house']!=1:continue
            c,d=interval(s,'membershipStartDate','membershipEndDate')
            if max(start,a,c)<=min(end,b or end,d or end) and p['party']:parties.add(p['party']['name'])
    label=next(iter(parties)) if len(parties)==1 and status=='single_party' else 'Multiple parties' if status=='multiple_parties' else 'No Commons service' if status=='no_commons_service' else 'History incomplete'
    return label,sorted(parties)

def bucket(i):return int(i)%32 if i.isdigit() else 0

def build_year(raw, out, year, histories, asof):
    sources=[]
    def checked(dataset):
        s=source(year,dataset);path=raw/s.filename;meta=json.loads(path.with_suffix('.json').read_text())
        if meta['sha256']!=file_sha256(path) or meta['source_url']!=s.url: raise ValueError(f'Mismatched source {s.id}')
        sources.append(dict(source_id=s.id,financial_year=year,sha256=meta['sha256'],source_url=s.url,retrieved_at_utc=meta['retrieved_at_utc'],publication_note='Historical published file'))
        return path
    annual=annual_rows(checked('total_spend'),year,'total_spend'); sources[-1]['source_records']=sum(map(len,annual.values()))
    finance=annual_rows(checked('financial_data'),year,'financial_data');sources[-1]['source_records']=sum(map(len,finance.values()))
    groups=defaultdict(dict); labels=defaultdict(Counter); shards=[[] for _ in range(32)]; count=0; outside_count=0
    for n,h,r in rows(checked('business_costs')):
        if h != [clean(x) for x in CLAIM_HEADER]:raise ValueError('Claim schema changed')
        i=member_id(r[0],'business_costs',year,n)
        if r[1]!=year[2:].replace('-','_'):raise ValueError(f'File year mismatch {year} row {n}')
        vals=[parse_candidate_pennies(v) for v in r[16:20]]
        if vals[0]!=vals[1]+vals[2]:raise ValueError(f'Claim arithmetic mismatch {year} row {n}')
        fmt=date_format(r[2]);
        if fmt is None:raise ValueError(f'Unexpected claim date {year} row {n}: {r[2]}')
        day=datetime.strptime(r[2],fmt).date(); out_year=not(date(int(year[:4]),4,1)<=day<=date(int(year[:4])+1,3,31));outside_count+=out_year
        shards[bucket(i)].append([i,n,r[3],day.isoformat(),r[6],r[7],r[20],*vals,out_year]);count+=1
        labels[i][(r[4],r[5])]+=1
        cat=groups[i].setdefault(r[6],dict(category=r[6],lines=0,**dict.fromkeys(AMOUNTS,0)));cat['lines']+=1
        for k,v in zip(AMOUNTS,vals):cat[k]+=v
    sources[-1]['source_records']=count
    members=[]; reviews=Counter(); rounded=0
    for i in sorted(set(annual)|set(finance)|set(groups)):
        a=annual.get(i,[]);f=finance.get(i,[]);g=groups.get(i,{});cats=list(g.values()); lab=(a or f or [{'name':labels[i].most_common(1)[0][0][0],'seat':labels[i].most_common(1)[0][0][1],'seats':[labels[i].most_common(1)[0][0][1]]}])[0]
        history=histories.get(int(i)) if i.isdigit() else None
        source_labels=[(r['name'],s) for r in a+f for s in r['seats']]+list(labels[i])
        # Require at least one exact name+seat corroboration and no completely inconsistent name.
        checks=[classify(history,n,s) for n,s in source_labels]
        confirmed=bool(checks) and all(x[0] in ('matched','reviewed_alias') for x in checks)
        identity='matched' if confirmed else 'review_labels' if history else 'missing_member';reviews[identity]+=1
        pd,sd,ps,*_=coverage(history if confirmed else None,year,asof);party,ph=affiliations(history if confirmed else None,year,asof,ps)
        av=a[0]['data'] if len(a)==1 else None;fv=f[0]['data'] if len(f)==1 else None
        rounded+=sum(n['state']=='rounded_subpenny' for rec in a+f for n in rec['annotations'])
        seat=' / '.join(dict.fromkeys(s for rec in a+f for s in rec['seats'])) or lab['seat']
        members.append(dict(id=i,year=year,name=lab['name'],seat=seat,party=party,partyHistory=ph,identity=identity,coverage='source_id',serviceDays=sd,periodDays=pd,annual=av,annualTotal=a[0]['total'] if len(a)==1 else None,annualMissing=[k for k in SPEND_COMPONENTS if k in (av or {}) and av[k] is None],annualRecord=a[0]['record'] if len(a)==1 else None,finance=fv,financeRecord=f[0]['record'] if len(f)==1 else None,annualRecords=a,financeRecords=f,disclosures=[],lines=sum(c['lines'] for c in cats),categories=sorted(cats,key=lambda c:c['category']),paid=sum(c['paid'] for c in cats) if cats else None,claimed=sum(c['claimed'] for c in cats) if cats else None,repaid=sum(c['repaid'] for c in cats) if cats else None,notPaid=sum(c['not_paid'] for c in cats) if cats else None))
    target=out/year
    dump(target/'index.json',dict(year=year,members=members,sources=sources,claimFields=CLAIM_FIELDS))
    for j,shard in enumerate(shards):dump(target/f'claims-{j:02}.json',shard)
    result=dict(year=year,members=len(members),annualRecords=sources[0]['source_records'],financeRecords=sources[1]['source_records'],claimLines=count,claimPaid=sum(m['paid'] or 0 for m in members),annualTotal=sum(m['annualTotal'] or 0 for m in members),annualWithTotal=sum(m['annualTotal'] is not None for m in members),multipleAnnual=sum(len(a)>1 for a in annual.values()),roundedCells=rounded,outsideDates=outside_count,identity=dict(reviews))
    print(year,result,flush=True)
    return result,sources,members

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--raw',type=Path,required=True);p.add_argument('--output',type=Path,required=True);p.add_argument('--history',type=Path,action='append',default=[]);p.add_argument('--fetch',action='store_true');args=p.parse_args()
    if args.output.exists():raise ValueError('Choose a fresh candidate output directory')
    args.raw.mkdir(parents=True,exist_ok=True)
    if args.fetch:
        with ThreadPoolExecutor(max_workers=3) as e:list(e.map(lambda s:acquire_one(args.raw,s),[source(y,d) for d in DATASETS for y in YEARS]))
    ids=get_ids(args.raw); histories={}; requested=set(); dates=[]
    for man in args.history:
        wanted=json.loads(man.read_text())['requested_ids'];_,h,asof=load(man,wanted);histories.update(h);requested.update(wanted);dates.append(asof)
    if args.fetch and ids-requested:
        folder=args.raw.parent/('parliament-'+datetime.now().strftime('%Y%m%dT%H%M%S'));man=capture(folder,sorted(ids-requested));_,h,asof=load(folder/'manifest.json',sorted(ids-requested));histories.update(h);dates.append(asof)
    if not dates:raise ValueError('Verified Parliament history manifests required; use --fetch or --history')
    asof=min(dates);args.output.mkdir(parents=True)
    results=[];sources=[];trends=defaultdict(list)
    for year in YEARS:
        r,s,members=build_year(args.raw,args.output,year,histories,asof);results.append(r);sources.extend(s)
        for m in members:trends[m['id']].append([year,m['annualTotal'],m['paid'],m['lines'],m['name'],m['seat']])
    dump(args.output/'profiles.json',{str(i):profile(h) for i,h in histories.items()});dump(args.output/'trends.json',trends)
    dump(args.output/'catalog.json',dict(schema=1,release='0.2.0',stage='review_preview',asOf=str(asof),years=YEARS,summary=results,sources=sources,sourceRows=sum(s['source_records'] for s in sources),identityHistories=len(histories),missingHistoryIds=sorted(ids-set(histories))))
    from .verify import verify
    dump(args.output/'manifest.json',dict(schema=1,files={str(f.relative_to(args.output)):file_sha256(f) for f in sorted(args.output.rglob('*.json'))}));verify(args.output)

if __name__=='__main__':main()
