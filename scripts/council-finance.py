#!/usr/bin/env python3
"""Extract council funding, service income and parking accounts from official English RO workbooks."""
import argparse, concurrent.futures as cf, io, json, re, runpy, zipfile
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path
from xml.etree import ElementTree as ET
from datetime import date
m=runpy.run_path(str(Path(__file__).with_name('council-history.py')))
T,O,P=(m[k] for k in ('T','O','P'));d=m['m']
def parse(raw,kind):
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        if z.getinfo('content.xml').file_size>150_000_000:raise ValueError('Workbook too large')
        root=ET.fromstring(z.read('content.xml'))
    for table in root.iter(T+'table'):
        rows=[]
        for row in table.iter(T+'table-row'):
            vals=[]
            for c in row:
                if c.tag not in (T+'table-cell',T+'covered-table-cell'):continue
                vals.extend([(' '.join(''.join(p.itertext()) for p in c.iter(P+'p')).strip(),c.get(O+'value'))]*min(int(c.get(T+'number-columns-repeated','1')),600-len(vals)))
                if len(vals)>=600:break
            rows.append(vals)
        header=next((i for i,r in enumerate(rows[:30]) if len(r)>7 and [d['norm'](x[0]) for x in r[:3]]==['ecode','onscode','localauthority']),None)
        if header is None or not any('£ thousand' in c[0] for r in rows[:header] for c in r):continue
        labels=[v[0] for v in rows[header]]
        if kind=='funding':
            prefixes=('counciltaxrequirement','revenuesupportgrant','policegrant','retainedincomefromrateretentionscheme','specificandspecialgrantsinside','specificandspecialgrantsoutside','localservicessupportgrant','collectionfundsurplusdeficitsforcounciltax','appropriationstofromunallocatedfinancialreserves','appropriationstofromotherearmarkedfinancialreserves','interestandinvestmentincome')
            cols=[(i,label) for i,label in enumerate(labels) if d['norm'](label.rsplit(' - ',1)[-1]).startswith(prefixes)]
        elif kind=='grants':
            cols=[(i,label) for i,label in enumerate(labels) if i>=7 and label and (re.search(r'grant|subsidy|funding|rent allowance|rent rebate',label,re.I))]
        else:
            cols=[]
            for i,label in enumerate(labels):
                match=re.match(r'^(.*?) - (Total Expenditure|Sales, Fees and Charges|Other Income|Total Income|Net Current Expenditure|Total Employee Expenditure|Employee Expenditure|Employees|Total Running Expenses|Running Expenses)\b',label,re.I)
                if not match:continue
                group,field=match.groups()
                if kind=='parking' and not re.search(r'parking|bus lane enforcement|congestion charging',group,re.I):continue
                if re.match(r'(Total Expenditure|Sales, Fees and Charges|Other Income|Total Income|Net Current Expenditure|Total Employee Expenditure|Employee Expenditure|Employees|Total Running Expenses|Running Expenses)\b',field,re.I):cols.append((i,label))
        if len(cols)<3:continue
        out={}
        for r in rows[header+1:]:
            if len(r)<=max(i for i,_ in cols) or not re.fullmatch(r'E\d{4}',r[0][0]) or not re.fullmatch(r'E\d{8}',r[1][0]):continue
            values=[]
            for i,label in cols:
                value=r[i][1];n=Decimal(value)*1000 if value is not None else None
                values.append(int(n.quantize(Decimal('1'),rounding=ROUND_HALF_UP)) if n is not None and n.is_finite() and abs(n)<2**53 else None)
            out[r[1][0]]=values
        if len(out)>=100:return {'labels':[label for _,label in cols],'rows':out}
    raise ValueError('No recognised authority table with £ thousand units')
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--web',type=Path,default=Path('apps/web'));p.add_argument('--from-year',type=int,default=2010);p.add_argument('--to-year',type=int,default=date.today().year-1);p.add_argument('--only',choices=('funding','services','parking','grants'));a=p.parse_args()
    target=a.web/'transparency/council-sources/finance';cap=d['Capture']({},target)
    def year(y):
        fy=f'{y}-{(y+1)%100:02d}';page=f'https://www.gov.uk/government/statistics/local-authority-revenue-expenditure-and-financing-england-{y}-to-{y+1}-individual-local-authority-data-outturn'
        try:
            raw,_=cap.fetch(page,False);links=d['Links'](page);links.feed(raw.decode('utf-8',errors='replace'))
        except Exception as e:print(fy,'source unavailable',str(e)[:90],flush=True);return
        dest=target/(fy+'.json');data=json.loads(dest.read_text()) if dest.exists() else {'schema':1,'year':fy,'page':page,'tables':{}}
        for kind,code in [('funding','RS'),('services','RSX'),('parking','RO2'),('grants','RG')]:
            if a.only and a.only!=kind:continue
            url=next((u for u,t in links.links if u.lower().endswith('.ods') and (re.search(r'\('+code+r'\)',t,re.I) or re.search(r'/'+code+r'[_ -]',u,re.I))),None)
            if not url:continue
            try:
                raw,info=cap.fetch(url,False);table=parse(raw,kind);data['tables'][kind]={**table,'source':url,'sha256':info['sha256']}
                print(fy,kind,len(table['rows']),flush=True)
            except Exception as e:print(fy,kind,'not parsed',str(e)[:100],flush=True)
        if data['tables']:d['atomic'](dest,data)
    with cf.ThreadPoolExecutor(max_workers=8) as pool:list(pool.map(year,range(a.from_year,a.to_year+1)))
if __name__=='__main__':main()
