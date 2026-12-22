#!/usr/bin/env python3
"""Fetch official sources, retain hashes, and publish source-linked, schema-checked historical slices.

No raw source files or personal addresses are published. Unsupported layouts are
catalogued with their original links, not interpreted. No source change => no
public file changes. Last successful check is in the run report, not Git.
"""
import argparse, csv, datetime as dt, hashlib, io, json, re, time
from decimal import Decimal, InvalidOperation
from pathlib import Path
from urllib.parse import urlencode, urlsplit, urljoin
from urllib.request import Request, urlopen
from urllib.error import HTTPError
from html.parser import HTMLParser
from concurrent.futures import ThreadPoolExecutor

UTC=dt.timezone.utc
HOSTS={"www.gov.uk","assets.publishing.service.gov.uk","search.electoralcommission.org.uk","www.electoralcommission.org.uk","www.theipsa.org.uk","www.gov.scot","stats.gov.wales","www.communities-ni.gov.uk","www.data.gov.uk","interests-api.parliament.uk","members.parliament.uk","www.parliament.uk","publications.parliament.uk","www.ons.gov.uk","www.find-tender.service.gov.uk","www.contractsfinder.service.gov.uk"}
COLLECTIONS={
 "ministerial":[
 "https://www.gov.uk/government/publications/ministers-overseas-travel",
 "https://www.gov.uk/government/collections/ministers-transparency-publications",
 "https://www.gov.uk/government/collections/ministers-hospitality-gifts-meetings-overseas-travel",
 "https://www.gov.uk/government/collections/hm-treasury-ministerial-overseas-travel-and-meetings",
 "https://www.gov.uk/government/collections/dfe-ministerial-overseas-travel-and-meetings",
 "https://www.gov.uk/government/collections/dclg-ministerial-data",
 "https://www.data.gov.uk/dataset/d6c3b56c-3cf7-47dd-8a49-dbc99e194404/cabinet-office-ministerial-overseas-travel-transparency-data",
 "https://www.gov.uk/government/publications/dcms-ministerial-gifts-hospitality-travel-and-meetings-1-october-to-31-december-2018",
 "https://www.gov.uk/government/publications/fco-ministerial-gifts-hospitality-travel-and-meetings-october-to-december-2018",
 "https://www.gov.uk/government/publications/hmt-ministers-meetings-hospitality-gifts-and-overseas-travel-1-january-to-31-march-2019",
 "https://www.gov.uk/government/collections/register-of-ministers-gifts-and-hospitality",
 "https://www.gov.uk/government/collections/dwp-ministers-hospitality-and-gifts",
 "https://www.gov.uk/government/collections/dbt-ministers-transparency-publications",
 "https://www.gov.uk/government/collections/home-office-ministers-hospitality-data",
 "https://www.gov.uk/government/collections/hmt-ministers-meetings-hospitality-gifts-and-overseas-travel",
 "https://www.gov.uk/government/publications/ministerial-transparency-data"],
 "government":["https://www.gov.uk/government/collections/public-expenditure-statistical-analyses-pesa","https://www.gov.uk/government/publications/public-expenditure-statistical-analyses-1998-to-1999"],
 "councils":["https://www.gov.uk/government/collections/local-authority-revenue-expenditure-and-financing","https://www.gov.scot/collections/local-government-finance-statistics/","https://stats.gov.wales/en-GB/213aeb99-18eb-42c9-b00e-e4b716e82cdf/start","https://www.communities-ni.gov.uk/articles/contact-your-council","https://www.data.gov.uk/dataset/31c14f68-550e-49c9-bbfe-c72e0c3d2b19/payments-to-councillors"],
 "interests":["https://www.parliament.uk/mps-lords-and-offices/standards-and-financial-interests/parliamentary-commissioner-for-standards/registers-of-interests/register-of-members-financial-interests/","https://publications.parliament.uk/pa/cm/cmregmem.htm"],
 "funding":["https://www.electoralcommission.org.uk/who-we-are-and-what-we-do/financial-reporting/donations-and-loans"],
 "inflation":["https://www.ons.gov.uk/economy/inflationandpriceindices"]
}
def digest(raw):return hashlib.sha256(raw).hexdigest()
def safe_url(url):
    u=urlsplit(url)
    return u.scheme=="https" and u.netloc in HOSTS and not u.username
def atomic(path,obj):
    path.parent.mkdir(parents=True,exist_ok=True)
    raw=(json.dumps(obj,ensure_ascii=False,sort_keys=True,separators=(",",":"))+"\n").encode()
    if not path.exists() or path.read_bytes()!=raw:
        tmp=path.with_suffix(".tmp");tmp.write_bytes(raw);tmp.replace(path)
def norm(text):return re.sub(r"[^a-z0-9]+","",str(text).lower())
def money(v):
    # Do not interpret malformed thousands separators or currency-free ranges.
    v=str(v or "").strip().replace("£","").strip()
    if not re.fullmatch(r"-?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?",v):return None
    try:n=int(Decimal(v.replace(",",""))*100)
    except (ValueError,InvalidOperation,OverflowError):return None
    return n if abs(n)<2**53 else None
def date(v):
    v=str(v or "").strip()
    for pattern in ("%Y-%m-%d","%d/%m/%Y","%d-%m-%Y","%d %B %Y","%d %b %Y","%d/%m/%Y %H:%M:%S","%Y-%m-%dT%H:%M:%S"):
        try:return dt.datetime.strptime(v,pattern).date().isoformat()
        except ValueError:pass
    return None
def clean(s,maxlen=400):
    return " ".join(str(s or "").split())[:maxlen]
def parse_csv(raw):
    # Strict UTF-8 or legacy Windows encoding. Skip empty rows, retain physical row references.
    try:txt=raw.decode("utf-8-sig")
    except UnicodeDecodeError:txt=raw.decode("cp1252")
    reader=csv.reader(io.StringIO(txt,newline=""))
    lines=list(reader)
    if not lines:raise ValueError("Empty CSV")
    return lines
def travel_date(raw,source):
    """Parse exact dates and date ranges; preserve source precision (no invented days)."""
    text=clean(raw).replace("–","-").replace("—","-")
    if d:=date(text):return d,None
    text=re.sub(r"(?<=\d)(?:st|nd|rd|th)\b","",text,flags=re.I)
    title=source.get("title","")
    years=set(re.findall(r"\b(?:19\d{2}|20\d{2})\b",title))
    explicit=re.search(r"\b(?:19\d{2}|20\d{2})\b",text)
    y=explicit.group() if explicit else next(iter(years)) if len(years)==1 else None
    if not y:return None,None
    months="January February March April May June July August September October November December".split()
    month=lambda word:next((i+1 for i,m in enumerate(months) if word.lower()[:3]==m.lower()[:3]),None)
    def iso(day,mon):
        try:return dt.date(int(y),mon,int(day)).isoformat()
        except (ValueError,TypeError):return None
    match=re.fullmatch(r"(\d{1,2})\s*-\s*(\d{1,2})\s+([A-Za-z]+)(?:\s+\d{4})?",text)
    if match:
        a,b,m=match.groups();return iso(a,month(m)),iso(b,month(m))
    match=re.fullmatch(r"(\d{1,2})\s+([A-Za-z]+)(?:\s+\d{4})?",text)
    if match:
        a,m=match.groups();return iso(a,month(m)),None
    match=re.fullmatch(r"([A-Za-z]+)(?:\s+\d{4})?",text)
    if match and month(match[1]):return f"{y}-{month(match[1]):02d}",None
    # Month/year without day; never substitute the first day.
    match=re.fullmatch(r"(\d{1,2})[/ -](\d{4})",text)
    if match and 1<=int(match[1])<=12:return f"{match[2]}-{int(match[1]):02d}",None
    return None,None

def travel_table(lines,source):
    for i,line in enumerate(lines[:30]):
        h=[norm(x) for x in line]
        total=next((j for j,k in enumerate(h) if k.startswith("totalcost") or k in ("total","totalcostoftrip","totalcostgbp")),None)
        dest=next((j for j,k in enumerate(h) if k.startswith("destination")),None)
        purpose=next((j for j,k in enumerate(h) if k.startswith("purpose")),None)
        when=next((j for j,k in enumerate(h) if k in ("date","dates","dateoftrip","datesoftrip","startdate","startdateoftrip","dateoftravel","datesoftravel")),None)
        person=next((j for j,k in enumerate(h) if k in ("minister","name","ministername","nameofminister","ministerialname","ministerandtitle","ministerialposition","ministerialrole")),None)
        if person is not None and h[person]=="name" and not re.search(r"minister",source.get("title","")+" "+source.get("publicationTitle",""),re.I):person=None
        if person is None and h and not h[0] and "minister" in source.get("title","").lower():person=0
        if None not in (total,dest,purpose,when,person):break
    else:return None
    def find(*prefix):return next((j for j,k in enumerate(h) if any(k.startswith(p) for p in prefix)),None)
    def get(row,j):return clean(row[j]) if j is not None and j<len(row) else ""
    result=[];unparsed=0
    for offset,row in enumerate(lines[i+1:],i+2):
        who,rawdate=get(row,person),get(row,when)
        if not rawdate or norm(rawdate) in ("nilreturn","nil","notapplicable","na","none"):continue
        start,end=travel_date(rawdate,source)
        if start and (start<"1997-01-01" or int(start[:4])>dt.datetime.now(UTC).year):
            unparsed+=1;continue
        if not start or not who or not (get(row,dest) or get(row,purpose)):
            unparsed+=1;continue
        end=travel_date(get(row,find("enddate")),source)[0] or end
        value=get(row,total);amount=money(value)
        travel=money(get(row,find("subtotalofalltravelcosts","subtotaltravelcosts","travelcosts")))
        associated=money(get(row,find("subtotalofassociatedcosts","subtotalassociatedcosts","associatedcosts")))
        status="Reported government cost" if amount is not None else "Exact amount unavailable"
        if amount is not None and travel is not None and associated is not None and travel+associated!=amount:status="Source total does not reconcile"
        result.append(dict(id=digest((source["url"]+"#"+str(offset)).encode())[:24],row=offset,person=who,date=start,end=end,rawDate=rawdate,kind="travel",what=get(row,purpose),provider="",amount=amount,status=status,destination=get(row,dest),departure=get(row,find("departure","placeofdeparture")),mode=get(row,find("modeoftransport","modesoftransport","scheduled","transport","no32")),travel=travel,associated=associated,rawAmount=value,amountScope=clean(line[total]),officials=get(row,find("numberofofficials")),partner=get(row,find("accompaniedbyspouse")),))
    if unparsed and not result:raise ValueError("No reliably dated travel rows")
    # Retain the source even if some rows need manual review.
    source["unparsedRows"]=unparsed
    return result

def non_ministerial(title):
    text=str(title or '')
    return bool(re.search(r"senior[’' -]*(?:official|civil servant)|special[ -]*advis[eo]r|permanent secretary|departmental board member",text,re.I)) and not bool(re.search(r'\bminister(?:s|ial)?\b',text,re.I))

def ministerial(raw,source):
    if non_ministerial(source.get('title')) or non_ministerial(source.get('sheet')):raise ValueError('Separate non-ministerial disclosure')
    lines=parse_csv(raw);header=None
    travel=travel_table(lines,source)
    if travel is not None:return travel
    def col(row,*names):
        for n in names:
            key=norm(n)
            if key in row:return row[key]
        return ""
    for i,line in enumerate(lines[:15]):
        h=[norm(x) for x in line]
        if h==["minister","date","individualororganisationthatofferedhospitality","typeofhospitalityreceived","accompaniedbyguest","valueofhospitality",""]:
            h=["department"]+h[:-1]
        if "minister" in h or "ministername" in h or "nameofminister" in h:
            if len({x for x in h if x})!=len([x for x in h if x]):raise ValueError("Duplicate columns")
            header=(i,h);break
    if header is None:raise ValueError("Unknown minister header")
    i,h=header;rows=[]
    travel=any(x.startswith("totalcost") for x in h) and any(x in h for x in ("destination","purposeoftrip"))
    hosp=any("hospitality" in x and ("value" in x or "estimated" in x) for x in h) and "typeofhospitalityreceived" in h
    meeting="purposeofmeeting" in h and any("organisation" in x for x in h)
    # Gifts given and received must not be conflated; source link for unknown layouts.
    gift=any(x in h for x in ("descriptionofgift","giftdescription","gift")) and any(x in h for x in ("receivedorgiven","givenorreceived","giftgivenorreceived","giftreceivedorgiven"))
    if sum([travel,hosp,meeting,gift])!=1:raise ValueError("Unsupported or ambiguous disclosure columns")
    for offset,line in enumerate(lines[i+1:],i+2):
        if not any(x.strip() for x in line):continue
        if len(line)>len(h) and any(x.strip() for x in line[len(h):]):raise ValueError("Unexpected extra columns")
        r={k:v for k,v in zip(h,line) if k};person=clean(col(r,"Minister","Minister Name","Name of Minister"),160)
        if not person:raise ValueError("Missing minister")
        rawdate=col(r,"Start Date","Date","Date of Meeting","Date of Gift","Date of Hospitality")
        if norm(rawdate) in ("nilreturn","nil","notapplicable","na"):continue
        d=date(rawdate)
        if not d:raise ValueError("Unrecognised disclosure date")
        if d<"1997-01-01" or int(d[:4])>dt.datetime.now(UTC).year:continue
        if travel:
            value=next((v for k,v in r.items() if k.startswith("totalcost")),"")
            t=next((money(v) for k,v in r.items() if k.startswith("subtotalofalltravelcosts")),None)
            a=next((money(v) for k,v in r.items() if k.startswith("subtotalofassociatedcosts")),None)
            amount=money(value);status="Reported government cost"
            if amount is None:status="Exact amount unavailable"
            elif t is not None and a is not None and t+a!=amount:status="Source total does not reconcile"
            kind="travel";what=clean(col(r,"Purpose of Trip","Purpose"));provider=""
            extras={"destination":clean(col(r,"Destination"),160),"departure":clean(col(r,"Departure","Place of departure"),160),"end":date(col(r,"End Date")),"mode":clean(col(r,"Mode(s) of Transport","Mode of transport"),120),"travel":t,"associated":a}
        elif hosp:
            value=next((v for k,v in r.items() if "hospitality" in k and "value" in k),"")
            amount=money(value);kind="hospitality";status="Benefit received · declared value" if amount is not None else "Value unavailable"
            what=clean(col(r,"Type of Hospitality Received"));provider=clean(col(r,"Individual or Organisation that offered hospitality","Organisation that offered hospitality"))
            extras={}
        elif meeting:
            amount=None;kind="meeting";status="Meeting declaration · not an expense"
            what=clean(col(r,"Purpose of Meeting"));provider=clean(next((v for k,v in r.items() if "organisation" in k),""));extras={}
        else:
            direction=norm(col(r,"Received or given","Given or Received","Gift given or received","Gift received or given"))
            if direction not in ("received","given","giftreceived","giftgiven"):raise ValueError("Gift direction unclear")
            amount=money(col(r,"Value (£)","Value"));kind="gift";status="Gift "+("received" if "received" in direction else "given")+" · "+("declared value" if amount is not None else "exact value unavailable")
            what=clean(col(r,"Description of gift","Gift description","Gift"));provider=clean(col(r,"Who gift was given to or received from","Donor","Name of donor","Organisation"));extras={"outcome":clean(col(r,"Outcome (Received gifts only)","Outcome"))}
        rows.append(dict(id=digest((source["url"]+"#"+str(offset)).encode())[:24],row=offset,person=person,date=d,kind=kind,what=what,provider=provider,amount=amount,status=status,**extras))
    return rows

def workbook_rows(raw,source):
    """Parse only recognised sheets; retain exact workbook/sheet/row provenance."""
    import zipfile
    from xml.etree import ElementTree as ET
    ext=urlsplit(source['url']).path.lower().rsplit('.',1)[-1]
    def cell(v):
        if isinstance(v,dt.datetime):return v.date().isoformat()
        if isinstance(v,dt.date):return v.isoformat()
        if isinstance(v,float) and v.is_integer():return str(int(v))
        return str(v) if v is not None else ''
    def sheets():
        if ext=='xlsx':
            import openpyxl
            book=openpyxl.load_workbook(io.BytesIO(raw),read_only=True,data_only=True)
            try:
                for sheet in book:
                    if sheet.max_row>20000 or sheet.max_column>200:continue
                    yield sheet.title,[[cell(v) for v in row] for row in sheet.iter_rows(values_only=True)]
            finally:book.close()
        elif ext=='xls':
            import xlrd
            book=xlrd.open_workbook(file_contents=raw,on_demand=True)
            for sheet in book.sheets():
                if sheet.nrows>20000 or sheet.ncols>200:continue
                lines=[]
                for row in sheet.get_rows():
                    lines.append([cell(xlrd.xldate_as_datetime(c.value,book.datemode) if c.ctype==xlrd.XL_CELL_DATE else c.value) for c in row])
                yield sheet.name,lines
        elif ext=='ods':
            T='{urn:oasis:names:tc:opendocument:xmlns:table:1.0}';O='{urn:oasis:names:tc:opendocument:xmlns:office:1.0}';P='{urn:oasis:names:tc:opendocument:xmlns:text:1.0}'
            with zipfile.ZipFile(io.BytesIO(raw)) as z:
                if z.getinfo('content.xml').file_size>80_000_000:raise ValueError('Workbook too large')
                root=ET.fromstring(z.read('content.xml'))
            for table in root.iter(T+'table'):
                rows=[]
                for row in table.iter(T+'table-row'):
                    cells=[]
                    for c in row:
                        if c.tag not in (T+'table-cell',T+'covered-table-cell'):continue
                        v=c.get(O+'date-value') or ' '.join(''.join(p.itertext()) for p in c.iter(P+'p')).strip() or c.get(O+'value','')
                        cells.extend([v]*min(int(c.get(T+'number-columns-repeated','1')),200-len(cells)))
                        if len(cells)>=200:break
                    repeat=min(int(row.get(T+'number-rows-repeated','1')),20000-len(rows))
                    rows.extend([cells]*repeat)
                    if len(rows)>=20000:break
                yield table.get(T+'name','Sheet'),rows
    result=[];unsupported=0;recognized=0
    for sheet,lines in sheets():
        if not lines:continue
        buf=io.StringIO(newline='');csv.writer(buf).writerows(lines);meta=dict(source,sheet=sheet)
        try:
            rows=ministerial(buf.getvalue().encode('utf-8'),meta);recognized+=1
            for r in rows:
                r['sheet']=sheet;r['id']=digest((source['url']+'#'+sheet+'#'+str(r['row'])).encode())[:24];result.append(r)
            unsupported+=meta.get('unparsedRows',0)
        except (ValueError,UnicodeError,csv.Error):unsupported+=1
    if not recognized:raise ValueError('No recognised workbook sheets')
    source['unparsedRows']=unsupported
    return result

def donor_rows(raw,year):
    lines=parse_csv(raw)
    h=[norm(x) for x in lines[0]]
    aliases={"reference":["ecref","ec reference","reference"],"party":["regulatedentityname","entityname"],"unit":["accountingunitname","rec'd by (au)","receivedby"],"donor":["donorname"],"donorStatus":["donorstatus"],"type":["donationtype"],"amount":["value"],"accepted":["accepteddate","accepted date"],"received":["receiveddate","received date"]}
    fields={}
    for k,names in aliases.items():
        fields[k]=next((h.index(norm(n)) for n in names if norm(n) in h),None)
    if any(fields[k] is None for k in ("reference","party","donor","type","amount","accepted")):raise ValueError("Unsupported Electoral Commission CSV columns")
    return_columns=[x for x in h if x in ("donationstatus","howdealtwith","donationaction")]
    result=[]
    for line in lines[1:]:
        if not any(x.strip() for x in line):continue
        if len(line)!=len(h):raise ValueError("Malformed donation CSV row")
        val={k:clean(line[i]) if i is not None else "" for k,i in fields.items()}
        val["amount"]=money(val["amount"]);val["accepted"]=date(val["accepted"]);val["received"]=date(val["received"])
        if not re.fullmatch(r"[A-Z]{1,3}\d{5,12}",val["reference"]) or val["amount"] is None or not val["accepted"] or not val["party"]:raise ValueError("Invalid donation record")
        if val["accepted"][:4]!=str(year):raise ValueError("Accepted date outside requested year; source requires review")
        val["type"]={"cash":"Cash","noncash":"Non Cash","publicfunds":"Public Funds","exempttrust":"Exempt Trust"}.get(norm(val["type"]),val["type"])
        val["decision"]=(clean(line[h.index(return_columns[0])]) if return_columns else "") or "Accepted-date search; check official record"
        result.append(val)
    return result

class Links(HTMLParser):
    def __init__(self,base):super().__init__();self.base=base;self.links=[];self.current=None
    def handle_starttag(self,tag,attrs):
        if tag=="a":
            href=dict(attrs).get("href","")
            self.current=[urljoin(self.base,href),""]
    def handle_data(self,data):
        if self.current:self.current[1]+=data
    def handle_endtag(self,tag):
        if tag=="a" and self.current:
            url,title=self.current;self.current=None
            if safe_url(url):self.links.append((url.split("#")[0],clean(title,250)))

class Capture:
    def __init__(self,state,root):
        self.state=state;self.root=root;self.cache={};self.errors=[]
    def fetch(self,url,conditional=True):
        if not safe_url(url):raise ValueError("Unapproved source URL")
        prior=self.state.get(url,{})
        headers={"User-Agent":"PoundLens/2.1 independent public records"}
        if conditional:
            if prior.get("etag"):headers["If-None-Match"]=prior["etag"]
            if prior.get("modified"):headers["If-Modified-Since"]=prior["modified"]
        try:
            with urlopen(Request(url,headers=headers),timeout=45) as r:
                if not safe_url(r.geturl()):raise ValueError("Unexpected source redirect")
                raw=r.read(40*1024*1024+1)
                if len(raw)>40*1024*1024:raise ValueError("Source exceeds safety limit")
                if not raw:raise ValueError("Empty response")
                info={"sha256":digest(raw),"etag":r.headers.get("ETag"),"modified":r.headers.get("Last-Modified")}
                return raw,info
        except HTTPError as e:
            if e.code==304 and prior.get("sha256"):return None,prior
            raise
    def discover(self,url,kind):
        old=self.state.get(url,{})
        raw,info=self.fetch(url,conditional=bool(old.get("links")))
        if raw is None:return old.get("links",[])
        parser=Links(url);parser.feed(raw.decode("utf-8",errors="replace"))
        links=[]
        for link,title in parser.links:
            path=urlsplit(link).path.lower()
            if kind=="ministerial":
                relevant=bool(re.search(r"minister|hospitality|overseas.travel",title+" "+path,re.I))
                allowed=path.startswith(("/government/publications/","/government/collections/","/media/","/government/uploads/"))
                if not relevant or not allowed:continue
            elif kind in ("government","councils"):
                if not (re.search(r"expenditure|outturn|finance|allowance|payment|pesa|accounts",title+" "+path,re.I) and ("publications" in path or "statistics" in path or path.endswith((".csv",".xlsx",".xls",".ods",".pdf")))):continue
            else:continue
            if link!=url and title:links.append({"url":link,"title":title,"dataset":kind})
        info["links"]=sorted({x["url"]:x for x in links}.values(),key=lambda x:x["url"])
        # HTML navigation changes are not a change to structured source data.
        self.state[url]=info
        return info["links"]
    def gov_search(self):
        # Search discovery supplements departmental collections. New publication pages
        # are harvested independently; no claim of exhaustive indexing.
        for phrase in ("ministerial overseas travel","ministerial gifts hospitality","ministers meetings","ministerial transparency"):
            for start in range(0,1000,100):
                url="https://www.gov.uk/api/search.json?"+urlencode({"q":phrase,"count":100,"start":start,"fields":"title,link,public_timestamp","order":"-public_timestamp"})
                raw,info=self.fetch(url,conditional=False)
                d=json.loads(raw);items=d["results"]
                for row in items:
                    link=urljoin("https://www.gov.uk",row["link"])
                    if safe_url(link) and re.search(r"minister|hospitality",row["title"],re.I) and urlsplit(link).path.startswith(("/government/publications/","/government/collections/")):
                        yield {"url":link,"title":clean(row["title"],250),"dataset":"ministerial","published":str(row.get("public_timestamp",""))[:10]}
                if len(items)<100:break
    def data_file(self,entry):
        url=entry["url"]; old=self.state.get(url,{})
        raw,info=self.fetch(url,conditional=bool(old.get("result")) and old.get("parserVersion")==3)
        if raw is None:return old["result"]
        result={**entry,"sha256":info["sha256"],"status":"Source linked · unsupported format","rows":0}
        if entry["dataset"]=="ministerial" and urlsplit(url).path.lower().endswith((".csv",".xlsx",".xls",".ods")):
            try:
                rows=ministerial(raw,entry) if urlsplit(url).path.lower().endswith(".csv") else workbook_rows(raw,entry)
                # Per source file, preserve immutable editions. A corrected release is a
                # new payload, while current index points at the latest source.
                path="ministerial/"+digest(url.encode())[:20]+"-"+info["sha256"][:16]+".json"
                atomic(self.root/path,{"schema":1,"source":entry,"sha256":info["sha256"],"rows":rows})
                result.update(unparsedRows=entry.get("unparsedRows",0),status="Parsed source rows",rows=len(rows),file=path,years=sorted({r["date"][:4] for r in rows}))
            except (ValueError,UnicodeError,csv.Error,ImportError,KeyError,TypeError) as e:result["status"]="Original document linked · schema or row requires review"
        self.state[url]={**info,"result":result,"parserVersion":3}
        return result
    def donations(self,year):
        # Verified CSV export: it returns the full filtered file, not the
        # HTML search's 100-row page (start/rows do not paginate CSV).
        url="https://search.electoralcommission.org.uk/api/csv/Donations?"+urlencode({"query":"","sort":"AcceptedDate","order":"desc","et":"pp","date":"Accepted","from":f"{year}-01-01","to":f"{year}-12-31","prePoll":"true","postPoll":"true","register":["ni","gb"],"isIrishSourceYes":"true","isIrishSourceNo":"true","includeOutsideSection75":"true"},doseq=True)
        old=self.state.get(url,{})
        raw,info=self.fetch(url,conditional=bool(old.get("result")))
        if raw is None:return old["result"]
        rows=donor_rows(raw,year)
        if len({r["reference"] for r in rows})!=len(rows):raise ValueError("Repeated source reference")
        rows.sort(key=lambda r:(r["accepted"],r["reference"]))
        source="https://search.electoralcommission.org.uk/Search/Donations"
        file=f"funding/{year}-{digest(json.dumps(rows,sort_keys=True).encode())[:16]}.json"
        atomic(self.root/file,{"schema":1,"year":year,"source":source,"export":url,"rows":rows})
        item={"dataset":"funding","title":f"{year} accepted-date party funding records","year":str(year),"url":source,"file":file,"rows":len(rows),"status":"Parsed source rows","sha256":digest(json.dumps(rows,sort_keys=True).encode()),"export":url}
        self.state[url]={**info,"result":item}
        return item

def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument("--web",type=Path,default=Path("apps/web"));ap.add_argument("--report",type=Path,default=Path("data/processed/daily-check.json"));ap.add_argument("--from-year",type=int,default=2001);ap.add_argument("--skip-online",action="store_true",help="Build metadata only; no network");ap.add_argument("--only",choices=("ministerial","funding","catalogue"));ap.add_argument("--discovery-limit",type=int,default=4500);ap.add_argument("--seeds-only",action="store_true");ap.add_argument("--historical-seeds",action="store_true");ap.add_argument("--recheck-files",action="store_true");args=ap.parse_args()
    root=args.web/"transparency/expanded";root.mkdir(parents=True,exist_ok=True)
    mf=root/"manifest.json";idx=root/"index.json"
    manifest=json.loads(mf.read_text()) if mf.exists() else {"schema":1,"sources":{}}
    index=json.loads(idx.read_text()) if idx.exists() else {"schema":1,"entries":[]}
    entries={e.get("file") if e["dataset"]=="funding" or e.get("status")=="Superseded edition" else e["url"]:e for e in index["entries"]}
    cap=Capture(manifest["sources"],root);errors=[]
    if not args.skip_online:
        seeds=[{"dataset":kind,"url":u,"title":kind.title()+" official collection"} for kind,urls in COLLECTIONS.items() if not args.only or args.only in ("catalogue",kind) for u in urls]
        if args.only in (None,"ministerial") and not args.seeds_only:
            try:seeds.extend(cap.gov_search())
            except Exception as e:errors.append("GOV.UK discovery: "+type(e).__name__)
        if args.historical_seeds:
            seeds=[e for e in seeds if e["dataset"]=="ministerial" and "/government/publications/" in e["url"] and "ministerial-transparency-data" not in e["url"]]
        if args.recheck_files:
            seeds=[e for e in index["entries"] if e["dataset"]=="ministerial" and e["status"]!="Superseded edition" and e["url"].lower().endswith(".csv")]
        elif not args.historical_seeds and args.only in (None,"ministerial"):
            # Previously discovered source URLs remain checked even if removed from a collection.
            seeds.extend(e for e in index["entries"] if e["dataset"]=="ministerial" and e["status"]!="Superseded edition" and e["url"].lower().endswith(".csv"))
        queue=list(seeds);seen=set()
        def process(e):
            u=e["url"];kind=e["dataset"]
            if urlsplit(u).path.lower().endswith((".csv",".xlsx",".xls",".ods",".pdf")) and urlsplit(u).hostname in ("assets.publishing.service.gov.uk","www.gov.uk"):
                # PDFs and workbooks are indexed without downloading large files.
                if not u.lower().endswith(".csv"):
                    return {**e,"status":"Original document linked · unparsed","rows":0},[]
                return cap.data_file(e),[]
            record={**e,"status":"Official source linked","rows":0}
            found=[]
            if urlsplit(u).hostname=="www.gov.uk" and "/csv-preview/" not in u:
                found=cap.discover(u,kind)
            return record,[{**x,"published":e.get("published","")} for x in found]
        with ThreadPoolExecutor(max_workers=8) as pool:
            while queue and len(seen)<args.discovery_limit:
                batch=[]
                # Prioritise actual tables over recursive collection pages.
                queue.sort(key=lambda e:(e["url"] in cap.state, not e["url"].lower().endswith(".csv"), e.get("published","")))
                while queue and len(batch)<24 and len(seen)<args.discovery_limit:
                    e=queue.pop(0);u=e["url"]
                    if u in seen:continue
                    seen.add(u);batch.append(e)
                jobs=[pool.submit(process,e) for e in batch]
                for e,job in zip(batch,jobs):
                    u=e["url"]
                    try:
                        record,found=job.result();previous=entries.get(u);
                        if previous and previous.get("file") and record.get("file")!=previous["file"]:
                            entries[previous["file"]]={**previous,"status":"Superseded edition"}
                        if record.get("file"):entries.pop(record["file"],None)
                        entries[u]=record;queue.extend(found)
                    except Exception as err:
                        entries.setdefault(u,{**e,"status":"Official link · fetch failed","rows":0})
                        errors.append(u+" · "+type(err).__name__)
        if queue:errors.append("Discovery safety bound reached; further source links not checked")
        if args.only in (None,"funding"):
            years=range(max(2001,args.from_year),dt.datetime.now(UTC).year+1)
            with ThreadPoolExecutor(max_workers=4) as pool:
                jobs={y:pool.submit(cap.donations,y) for y in years}
                for y,job in jobs.items():
                    try:
                        item=job.result()
                        for k,v in list(entries.items()):
                            if v["dataset"]=="funding" and v.get("year")==str(y) and v.get("file")!=item["file"]:v["status"]="Superseded edition"
                        entries[item["file"]]=item
                    except Exception as err:errors.append(f"Electoral Commission {y}: {type(err).__name__}: {err}")
        # Include the IPSA source checksums, but never reinterpret the original releases here.
        for p in (args.web/"archive/catalog.json",args.web/"data/index.json"):
            if p.exists():
                for item in json.loads(p.read_text()).get("sources",[]):
                    if item.get("source_url") and item.get("sha256"):
                        manifest.setdefault("ipsa",{})[item["source_url"]]=item["sha256"]
    # Manifest is deterministic: timestamp-only changes are never committed.
    for e in entries.values():
        if e["dataset"]=="ministerial" and e.get("file"):
            rows=json.loads((root/e["file"]).read_text())["rows"]
            e["years"]=sorted({r["date"][:4] for r in rows})
    index["entries"]=sorted(entries.values(),key=lambda e:(e["dataset"],e.get("year",""),e["url"],e.get("file","")))
    atomic(mf,manifest);atomic(idx,index)
    report={"last_checked_utc":dt.datetime.now(UTC).isoformat(),"errors":errors,"sources":len(index["entries"]),"parsed_rows":sum(e["rows"] for e in index["entries"] if e["status"]=="Parsed source rows")}
    atomic(args.report,report);print(json.dumps(report,indent=2))
    # Earlier successful slices stay valid if a source is down. The run is
    # explicitly marked incomplete so a failure cannot be mistaken for no changes.
    if errors:raise SystemExit(2)

if __name__=="__main__":main()
