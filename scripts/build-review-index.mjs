// Build source-linked activity and name-match indexes from all loaded official editions.
// Exact text matching is only a research lead, never proof of identity or influence.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {records,sources} from '../apps/web/ministerial-records.mjs';
import {spotlightCategory,spotlightTopics} from '../apps/web/public-cost-review.mjs';
import {donorSource} from '../apps/web/donor-model.mjs';
import {sourceKey,sourcePerson} from '../apps/web/historical-ministerial.mjs';
const root=path.resolve(process.argv[2]||'apps/web'),out=path.resolve(process.argv[3]||root);
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const has=p=>fs.existsSync(path.join(root,p));
const write=(p,value)=>{const file=path.join(out,p);fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,JSON.stringify(value)+'\n')};
const key=s=>String(s??'').normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ');
const validDate=s=>/^\d{4}-\d{2}-\d{2}$/.test(s??'')&&!Number.isNaN(Date.parse(s));
const validUrl=s=>{try{return new URL(s).protocol==='https:'}catch{return false}};
const catalogue=read('transparency/expanded/index.json');
const donorMap=new Map(),byName=new Map(),events=new Map(),spotlights=new Map(),social=new Map(),supplierEvents=new Map();
function donor(row){
 if(!donorSource(row.reference)||!row.donor||!row.party||!['Cash','Non Cash','Exempt Trust','Permissible Donor Exempt Trust','Visit'].includes(row.type)||!validDate(row.received)||!Number.isSafeInteger(row.amount)||row.amount<=0)return;
 donorMap.set(row.reference,{reference:row.reference,name:row.donor,donorStatus:row.donorStatus||"Not stated in source",party:row.party,unit:row.unit,type:row.type,received:row.received,accepted:row.accepted??null,amount:row.amount,source:donorSource(row.reference)});
}
for(const entry of catalogue.entries){
 if(entry.dataset==='funding'&&entry.status==='Parsed source rows'&&entry.file)for(const r of read('transparency/expanded/'+entry.file).rows)donor(r);
}
if(has('transparency/donors.json'))for(const r of read('transparency/donors.json').rows)donor(r);
for(const d of donorMap.values()){const k=key(d.name);if(k.length<5)continue;if(!byName.has(k))byName.set(k,[]);byName.get(k).push(d)}
for(const rows of byName.values())rows.sort((a,b)=>a.received.localeCompare(b.received)||a.reference.localeCompare(b.reference));
const reviewedKeys=new Set(Object.values(sources).map(s=>sourceKey(s.url)));
let archiveCount=0,mpCount=0;const years=new Set();
function event(r,s,link,reviewed=false){
 if(!validDate(r.date)||!validUrl(s.url))return;
 const person=r.name||sourcePerson(s,r),what=r.title||r.what||'Purpose not stated',provider=r.provider;
 if(!person)return;
 const identity=[person,r.date,what,provider,r.kind,r.destination,r.total??r.amount??r.reportedTotal].map(key).join('|');
 if(provider&&['meeting','hospitality','gift'].includes(r.kind)&&!supplierEvents.has(identity))supplierEvents.set(identity,{person,provider,what,date:r.date,kind:r.kind,source:s.url,sourceRow:r.row,link});
 const category=spotlightCategory(r);
 const state=r.state||r.status||'',value=r.total??r.amount??null;
 if(Number.isSafeInteger(value)&&value>0&&((r.kind==='travel'&&['published','Reported government cost'].includes(state))||(['gift','hospitality'].includes(r.kind)&&provider&&!/given|pending|reconcile|format/i.test(state)))){
  const id='disclosure|'+identity;
  if(!social.has(id))social.set(id,{id:r.id,kind:r.kind==='travel'?'ministerial':r.kind,person,what:what+(provider?' · Provider: '+provider:''),category:category|| (r.kind==='travel'?'Official travel':r.kind==='gift'?'Gift declaration':'Hospitality received'),date:r.date,amount:value,amountLabel:r.kind==='travel'?'Reported public cost':'Declared benefit value',status:r.kind==='travel'?state:'Declared benefit',source:s.url,sourceTitle:s.title,sourceRow:r.row,link,reviewed});
 }
 if(category&&!spotlights.has(identity)){
  const amount=r.total??r.amount??r.reportedTotal??Math.round(r.approxPounds*100);
  const state=r.state||r.status||'';
  spotlights.set(identity,{id:r.id,kind:'ministerial',person,what,category,date:r.date,amount,amountLabel:state==='format-review'?'Approximate amount':state==='arithmetic-review'||/reconcile/i.test(state)?'Published total does not reconcile':'Reported public cost',status:state,source:s.url,sourceTitle:s.title,sourceRow:r.row,link,reviewed});
 }
 // Only match names actually present in the provider/meeting-participant column.
 // Do not match a person mentioned only in the purpose text or assume they attended.
 if(!['meeting','hospitality','gift'].includes(r.kind)||!provider)return;
 const d=byName.get(key(provider));if(!d?.some(x=>x.received>r.date))return;
 if(events.has(identity))return;
 events.set(identity,{id:r.id,person,what,provider,date:r.date,kind:r.kind,amount:r.total??r.amount??null,amountMeaning:r.kind==='meeting'?'Meeting declaration; no payment established':'Declared value; funding not established',source:s.url,sourceTitle:s.title,sourceRow:r.row,link,donorKey:key(provider)});
}
for(const r of records){const s=sources[r.sourceId];if(!s)continue;event(r,s,'ministerial.html?'+new URLSearchParams({name:r.name})+'#'+r.id,true)}
for(const e of catalogue.entries){
 if(e.dataset!=='ministerial'||e.status!=='Parsed source rows'||!e.file)continue;
 for(const r of read('transparency/expanded/'+e.file).rows){
  archiveCount++;if(validDate(r.date))years.add(r.date.slice(0,4));
  if(reviewedKeys.has(sourceKey(e.url)))continue;
  event(r,e,'historical-data.html?'+new URLSearchParams({kind:'ministerial',year:r.date.slice(0,4),record:r.id}));
 }
}
// IPSA paid lines: the category alone does not establish private purpose.
// Include only explicit line descriptions, and retain the checksum for precise deep links.
function claims(year,index,rows){
 const people=new Map(index.members.filter(m=>m.year===year&&['matched','reviewed_alias'].includes(m.identity)).map(m=>[String(m.id),m]));
 const source=index.sources.find(s=>s.source_id==='business_costs_'+year);
 if(!source||!validUrl(source.source_url)||!source.sha256)return;
 for(const r of rows){
  const [id,row,,date,category,description,status,,paid,,repaid]=r;
  const person=people.get(String(id));
  if(!person||!validDate(date)||status!=='Paid'||!Number.isSafeInteger(paid)||paid<=0)continue;
  const topic=spotlightTopics(description)[0];if(!topic)continue;
  const k='ipsa-'+year+'-'+id+'-'+row;
  spotlights.set(k,{id:k,kind:'ipsa',person:person.name,what:category+' · '+description,category:topic,date,year,amount:paid,amountLabel:'IPSA published paid amount',status:'Paid',repaid:Number.isSafeInteger(repaid)?repaid:null,source:source.source_url,sourceTitle:'IPSA individual business costs '+year,sourceRow:row,link:'mps.html?'+new URLSearchParams({year,mp:id,claim:String(row),source:source.sha256}),reviewed:true});mpCount++;
  const sk='ipsa|'+year+'|'+id+'|'+topic;if(!social.has(sk)&&!repaid)social.set(sk,spotlights.get(k));
 }
}
if(has('data/index.json')){
 const index=read('data/index.json');
 for(const y of index.years)if(has('data/claims-'+y+'.json'))claims(y,index,read('data/claims-'+y+'.json'));
}
if(has('archive/catalog.json')){
 for(const y of read('archive/catalog.json').years){
  const dir='archive/'+y;
  if(!has(dir+'/index.json'))continue;
  const index=read(dir+'/index.json');
  // Older claims are partitioned; use the same original arrays as the profile.
  for(const sub of ['claims','mp','members'])if(has(dir+'/'+sub)&&fs.statSync(path.join(root,dir,sub)).isDirectory()){
   for(const file of fs.readdirSync(path.join(root,dir,sub)).filter(s=>s.endsWith('.json'))){
    const data=read(dir+'/'+sub+'/'+file);if(Array.isArray(data)&&Array.isArray(data[0]))claims(y,index,data);
   }
  }
  for(const file of fs.readdirSync(path.join(root,dir)).filter(f=>/^claims-\d{2}\.json$/.test(f)))claims(y,index,read(dir+'/'+file));
  if(has(dir+'/claims.json')){const data=read(dir+'/claims.json');if(Array.isArray(data))claims(y,index,data)}
 }
}
const ordered=[...events.values()].sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id));
const keys=new Set(ordered.map(e=>e.donorKey));
const donors=Object.fromEntries([...keys].sort().map(k=>[k,byName.get(k).filter(d=>ordered.some(e=>e.donorKey===k&&e.date<d.received))]));
const spotlight=[...spotlights.values()].sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id));
write('transparency/review-links.json',{schema:1,scope:{archiveRows:archiveCount,years:[...years].sort(),donations:donorMap.size,matchingEvents:ordered.length},events:ordered,donors});
// All ministerial matches are retained. Home only needs a compact, diverse IPSA sample.
const shown=[],seen=new Set(),buckets=new Map();
for(const r of spotlight.filter(r=>r.kind==='ipsa')){
 const k=r.category+'|'+r.year+'|'+r.what;
 const personKey=k+'|'+r.person;
 if(seen.has(personKey)||(buckets.get(k)||0)>=1)continue;
 seen.add(personKey);buckets.set(k,(buckets.get(k)||0)+1);shown.push(r);
}
write('transparency/spotlight.json',{schema:1,scope:{archiveRows:archiveCount,years:[...years].sort(),mpPaidRows:mpCount,mpSampleRows:shown.length},rows:[...spotlight.filter(r=>r.kind==='ministerial'),...shown]});
console.log('Review index:',ordered.length,'event/name matches;',donorMap.size,'donations searched;',spotlight.length,'spotlight rows including',mpCount,'IPSA paid lines.');

write('transparency/social-records.json',{schema:1,rows:[...social.values()].sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id)),scope:'Published eligible monetary travel, gift and hospitality disclosures; one sampled paid IPSA line per person, year and topic. No inferred private expenditure.'});
console.log('Social draft candidates:',social.size);

// Procurement: include valid archived award windows, de-duplicated by authoritative award ID.
const {supplierLinks}=await import('./supplier-links-model.mjs');
const {createHash}=await import('node:crypto');
const awardRows=[];
if(has('transparency/history/index.json'))for(const e of read('transparency/history/index.json').entries){
 if(e.dataset!=='contracts'||!/^\w{64}$/.test(e.sha256))continue;
 const file=path.join(root,'transparency/history/contracts-'+e.sha256+'.json');
 const bytes=fs.readFileSync(file);if(createHash('sha256').update(bytes).digest('hex')!==e.sha256)throw Error('Contract archive checksum mismatch');
 awardRows.push(...JSON.parse(bytes).rows);
}
if(has('transparency/contracts.json'))awardRows.push(...read('transparency/contracts.json').rows);
const memberNames=Object.fromEntries(Object.entries(read('archive/profiles.json')).map(([id,p])=>[id,p.names?.at(-1)?.display_name]).filter(([,n])=>n));
for(const p of read('transparency/commons-directory.json').people)memberNames[p.id]=p.name;
const interestRows={};
for(const file of ['transparency/commons-interests-history.json','transparency/interests.json'])if(has(file))for(const [id,rows] of Object.entries(read(file).members)){
 const map=new Map((interestRows[id]||[]).map(r=>[r.id,r]));for(const r of rows)map.set(r.id,r);interestRows[id]=[...map.values()];
}
const affiliateFile=path.join(path.dirname(fileURLToPath(import.meta.url)),'supplier-affiliations.json');
const supplierIndex=supplierLinks({awards:awardRows,donations:[...donorMap.values()],interests:interestRows,people:memberNames,events:[...supplierEvents.values(),...Object.entries(read('transparency/role-records.json').roles).flatMap(([key,role])=>role.rows.filter(r=>!r.kind.startsWith('Approved')).map(r=>({person:role.name,provider:r.provider,what:r.item,date:r.date,kind:r.kind,source:r.source,link:'role-records.html?'+new URLSearchParams({role:key})})))],affiliations:JSON.parse(fs.readFileSync(affiliateFile,'utf8'))});
write('transparency/supplier-links.json',supplierIndex);
console.log('Supplier candidates:',supplierIndex.groups.length,'matched supplier names across',supplierIndex.scope.awardCount,'award notices.');
