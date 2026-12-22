// Build small derived payloads from the reviewed data; never edit the source snapshots.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {records,sources,people,fundingEvidence,travelDeparture} from '../apps/web/ministerial-records.mjs';
import {portraitCredits} from '../apps/web/portrait-credits.mjs';
const root=process.argv[2]||'apps/web', output=process.argv[3]||root;
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const digest=b=>createHash('sha256').update(b).digest('hex');
const write=(p,data)=>{const f=path.join(output,p),b=Buffer.from(JSON.stringify(data)+'\n');fs.mkdirSync(path.dirname(f),{recursive:true});if(!fs.existsSync(f)||!fs.readFileSync(f).equals(b))fs.writeFileSync(f,b);return digest(b)};
const gbp=n=>Number.isSafeInteger(n)?new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'}).format(n/100):'Not available';
const cards=[],mps=read('data/index.json'),catalog=read('archive/catalog.json'),shards={schema:1,years:{},councils:{},ministerial:{}};
const safeId=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(id);
for(const year of [...new Set([...catalog.years,...mps.years])]){
 if(!/^\d{4}-\d{2}$/.test(year))throw Error('Unexpected year');
 const old=catalog.years.includes(year),index=old?read('archive/'+year+'/index.json'):mps;
 const members=index.members.filter(m=>m.year===year);
 const file='data/mps/'+year+'.json';
 const sha=write(file,{schema:1,year,members});
 shards.years[year]={file,sha256:sha};
 // Current monolithic claim files are split by member. Old archive is already partitioned.
 const files=old?[]:['data/claims-'+year+'.json'];
 for(const file of files){
  const claims=read(file);
  // The release verifier protects the exact original arrays. Derive without editing rows.
  if(!Array.isArray(claims))throw Error('Unexpected claim array: '+file);
  const by=new Map();
  for(const row of claims){const id=String(row[0]);if(!safeId(id))continue;if(!by.has(id))by.set(id,[]);by.get(id).push(row)}
  for(const [id,rows] of by)write('data/mps/'+year+'/'+id+'.json',rows);
 }
 for(const m of members){
  const id=String(m.id);
  if(!/^\d{1,7}$/.test(id)||!['matched','reviewed_alias'].includes(m.identity))continue;
  const annual=Number.isSafeInteger(m.annualTotal);
  cards.push({slug:'mp/'+year+'-'+id,id,person:m.name,amount:gbp(annual?m.annualTotal:m.paid),funding:'PUBLIC MONEY · MP BUSINESS COSTS',what:annual?'Annual business costs (includes staff & offices)':'Published IPSA claim payments',period:year,source:'IPSA official expense records',sourceUrl:'https://www.theipsa.org.uk/mp-staffing-business-costs',credit:portraitCredits[id]?.credit||'',target:'mps.html?'+new URLSearchParams({mp:id,year}),note:'Not personal income. Published coverage may differ.'});
 }
}
for(const r of records){
 if(!safeId(r.id))throw Error('Invalid declaration id');
 const y=r.year.slice(0,4);
 if(!shards.ministerial[y])shards.ministerial[y]=[];
 shards.ministerial[y].push(r);
 const id=String(r.personId||''),s=sources[r.sourceId];
 const amount=r.state==='format-review'?'Approx. £'+r.approxPounds.toLocaleString('en-GB'):r.state==='arithmetic-review'?gbp(r.reportedTotal)+' (reported)':Number.isSafeInteger(r.total)?gbp(r.total):'Amount unavailable';
 const what=r.title+(r.kind==='travel'&&r.destination?' · '+r.destination:'');
 cards.push({slug:'ministerial/'+r.id,id,person:r.name,amount,funding:['nil','not-applicable'].includes(r.state)?'NO AMOUNT DECLARED':r.kind==='travel'?'PUBLIC TRAVEL COST':'HOSPITALITY RECEIVED · '+(r.provider||'Provider not stated'),what,period:r.date||s.period,source:s.department+' · '+s.title,sourceUrl:s.url,credit:portraitCredits[id]?.credit||'',target:'ministerial.html?'+new URLSearchParams({mp:id,year:r.year})+'#'+r.id,note:r.state==='format-review'||r.state==='arithmetic-review'?'Source needs clarification; excluded from exact totals.':r.kind==='hospitality'?'Declared value of a benefit, not evidence of reimbursement.':'Reported government cost; may include accompanying officials.'});
}
for(const [year,rows] of Object.entries(shards.ministerial)){
 const file='data/ministerial/'+year+'.json';shards.ministerial[year]={file,sha256:write(file,{schema:1,year,records:rows,sources:Object.fromEntries([...new Set(rows.map(r=>r.sourceId))].map(id=>[id,sources[id]]))})};
}
const council=read('transparency/councils.json');
const aliases=new Map();
for(const [id,p] of Object.entries(portraitCredits)){
 const key=p.name.toLowerCase().trim();if(aliases.has(key))aliases.set(key,'');else aliases.set(key,id);
}
const expanded=read('transparency/expanded/index.json'),yearRows={};
for(const e of expanded.entries){
 if(e.status!=='Parsed source rows'||e.dataset!=='ministerial')continue;
 const d=read('transparency/expanded/'+e.file);
 for(const r of d.rows){
  const year=r.date.slice(0,4),id=aliases.get(r.person.toLowerCase().trim())||'';
  (yearRows[year]??=[]).push({e:{dataset:e.dataset,title:e.title,url:e.url,published:e.published||null},r});
  cards.push({slug:'ministerial/'+r.id,id,person:r.person,amount:gbp(r.amount),funding:r.status+(r.provider?' · '+r.provider:''),what:r.what+(r.destination?' · '+(r.departure?r.departure+' → ':'')+r.destination:''),period:r.date,source:e.title,sourceUrl:e.url,credit:portraitCredits[id]?.credit||'',target:'historical-data.html?'+new URLSearchParams({kind:'ministerial',year,record:r.id}),note:r.kind==='hospitality'?'Value received; payment or reimbursement not established.':'Published source record; see original for coverage.'});
 }
}
for(const [year,rows] of Object.entries(yearRows))write('data/expanded/ministerial/'+year+'.json',{schema:1,rows});
const councilHistory=read('transparency/council-sources/index.json');
for(const [year,e] of Object.entries(councilHistory.years))if(e.file&&!council.years[year])council.years[year]=read('transparency/council-sources/'+e.file);

const directory={};
for(const [year,snapshot] of Object.entries(council.years)){
 for(const row of snapshot.rows){
  const id=row.ons;if(!/^E\d{8}$/.test(id||''))continue;
  const file='data/councils/'+id+'/'+year+'.json';
  write(file,{schema:1,year,name:row.name,code:id,type:row.type,certification:row.certification,source:snapshot.source,labels:snapshot.labels||council.labels,values:row.values});
  const item=directory[id]??={name:row.name,years:[],earliest:null};item.years.push(year);
 }
}
for(const v of Object.values(directory)){v.years.sort().reverse();v.earliest=v.years.at(-1)}
write('data/councils/index.json',{schema:1,scope:'English local government revenue outturn',councils:directory});
const authority=read('transparency/council-sources/authorities.json').authorities;
const registry={};
const councilCollections={E:'https://www.gov.uk/government/collections/local-authority-revenue-expenditure-and-financing',W:'https://stats.gov.wales/',S:'https://www.gov.scot/collections/local-government-finance-statistics/',N:'https://www.communities-ni.gov.uk/articles/contact-your-council'};
for(const [code,name] of Object.entries({...authority,...Object.fromEntries(Object.entries(directory).map(([k,v])=>[k,v.name]))})){
 const found=directory[code];registry[code]={name,earliest:found?.earliest||null,years:found?.years||[],status:found?'Parsed':'Pending ingest',sources:[...(found?.years||[]).map(y=>({year:y,url:council.years[y].source,adapter:'reviewed-json'})),{url:councilCollections[code[0]],adapter:'official-directory'},{url:'https://www.data.gov.uk/search?q='+encodeURIComponent(name+' councillor allowances'),adapter:'discovery-link'}]};
}
write('data/councils/sources.json',{schema:1,authorities:registry});
const dates=[mps.asOf,catalog.asOf,...Object.values(sources).map(s=>s.published),...expanded.entries.filter(e=>e.status==='Parsed source rows').map(e=>e.published),...Object.values(yearRows).flatMap(rows=>rows.map(x=>x.r.date))].filter(x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)).sort();
const latest=dates.at(-1)||null;
write('data/meta.json',{schema:1,latest_source_date:latest,last_checked_utc:/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(process.env.POUNDLENS_LAST_CHECKED||'')?process.env.POUNDLENS_LAST_CHECKED:null,note:'Latest dated source or published snapshot; not a completeness guarantee.'});

shards.councils={file:'data/councils/index.json'};
write('data/shards.json',shards);
write('data/share-build.json',cards);
console.log('Derived records: '+cards.length+' share cards and '+Object.keys(directory).length+' council codes');
