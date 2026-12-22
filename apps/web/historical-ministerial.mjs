import {humanDate,plainField} from './reading-format.mjs';
import {spotlightCategory,spotlightCaveat} from './public-cost-review.mjs?v=2.2.5&ui=11';
// Read source-linked annual disclosures without treating register values as payments.
import {shareMarkup} from './share.mjs?v=2.2.5&ui=11';
import {ministerExplanation,ministerContextMarkup,purposeBriefMarkup} from './spending-context.mjs?v=2.2.5&ui=11';
export const money=n=>Number.isSafeInteger(n)?new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'}).format(n/100):'Exact amount not published';
const clean=s=>String(s??'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
export const matches=(q,value)=>clean(q).split(/\s+/).filter(Boolean).every(t=>clean(value).includes(t));
export const sourceKey=url=>{try{const p=new URL(url).pathname,id=p.match(/\/(?:media|csv-preview)\/([a-f0-9]{24})\//i)?.[1];return id?id+':'+decodeURIComponent(p.split('/').at(-1)):p}catch{return url}};
export const financialYear=d=>{if(!/^\d{4}-\d{2}/.test(d||''))return '';const y=Number(d.slice(0,4))-(Number(d.slice(5,7))<4?1:0);return y+'-'+String(y+1).slice(-2)};
export const isPublicSpending=r=>r.kind==='travel'||r.funding==='public'&&r.kind!=='meeting';
// A role-only source row can be attributed when the official table itself
// names its holder. Never use a present-day holder for a historical row.
export function sourcePerson(e,r){
 if(/^prime minister$/i.test(r.person||'')&&/^(?:Rt Hon |The Rt Hon )?David Cameron MP\b/i.test(e.title||''))return 'David Cameron';
 return r.person;
}
export function archiveMatches({e,r},f={}){
 if(!r)return false;
 if(f.year&&financialYear(r.date)!==f.year)return false;
 if(f.name&&!(f.aliases||[f.name]).some(name=>matches(name,sourcePerson(e,r))))return false;
 if(f.query&&!matches(f.query,[sourcePerson(e,r),r.what,r.provider,r.destination,r.date,r.end,humanDate(r.date),e.title,e.publicationTitle].join(' ')))return false;
 if(f.kind&&(f.kind==='spotlight'?!spotlightCategory(r):f.kind==='travel'?!isPublicSpending(r):r.kind!==f.kind))return false;
 if(f.provider&&!matches(f.provider,r.provider))return false;
 if(f.department&&!matches(f.department,[e.department,e.title,e.publicationTitle].join(' ')))return false;
 // Name-only source rows do not establish a party affiliation or reviewed event linkage.
 if(f.party||f.event||f.linked||f.topic)return false;
 const review=!Number.isSafeInteger(r.amount)||r.status.includes('reconcile');
 if(f.status==='published'&&(review||r.kind==='meeting'))return false;
 if(f.status==='review'&&(!review||r.kind==='meeting'))return false;
 if(['nil','not-applicable'].includes(f.status))return false;
 return true;
}
const get=async p=>{const r=await fetch(p);if(!r.ok)throw Error('Source unavailable');return r.json()};
let cataloguePromise;
export const catalogue=()=>cataloguePromise??=get('transparency/expanded/index.json').catch(e=>{cataloguePromise=null;throw e});
const yearCache=new Map(),files=new Map();
const readFile=e=>{if(!files.has(e.file))files.set(e.file,get('transparency/expanded/'+e.file).catch(err=>{files.delete(e.file);throw err}));return files.get(e.file)};
export function parsedYears(index){return [...new Set(index.entries.filter(e=>e.dataset==='ministerial'&&e.status==='Parsed source rows'&&e.rows>0).flatMap(e=>e.years||[]))].sort().reverse()}
export async function yearRows(year,index){
 if(!yearCache.has(year))yearCache.set(year,(async()=>{
  try{return {rows:(await get('data/expanded/ministerial/'+year+'.json')).rows,failed:0}}catch{}
  const es=index.entries.filter(e=>e.dataset==='ministerial'&&e.status==='Parsed source rows'&&e.rows>0&&e.years?.includes(year)&&/^ministerial\/[a-f0-9-]+\.json$/.test(e.file||''));
  const rows=[];let failed=0;
  for(let i=0;i<es.length;i+=12){
   const results=await Promise.allSettled(es.slice(i,i+12).map(async e=>(await readFile(e)).rows.filter(r=>r.date.slice(0,4)===year).map(r=>({e,r}))));
   for(const res of results)if(res.status==='fulfilled')rows.push(...res.value);else failed++;
  }
  return {rows,failed};
 })().catch(e=>{yearCache.delete(year);throw e}));
 const result=await yearCache.get(year);if(result.failed)yearCache.delete(year);return result;
}
const node=(tag,text)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;return n};
const link=(url,label)=>{const a=node('a',label);a.href=url;return a};
// Show the publisher's short name only when the original source identifies it
// explicitly. The complete publication title is always preserved in Details.
export function archivePublisher(e){
 if(e.department)return e.department;
 const titles=[e.title,e.publicationTitle].filter(Boolean);
 const departments=/^(Cabinet Office|HM Treasury|Home Office|Ministry of Defence|Ministry of Justice|Ministry of Housing, Communities (?:and|&) Local Government|Department (?:for|of) [^:–]+?|Scotland Office|Wales Office|Northern Ireland Office|UK Export Finance|Attorney General's Office|Office of the Advocate General for Scotland|Leader of the House of (?:Commons|Lords)(?: (?:and|&) Whips)?|DfT|DfE|DWP|DCMS|DHSC|MHCLG|DLUHC|DCLG|DBT|BEIS|BIS|DESNZ|Defra|FCDO|FCO|DFID|NIO|UKEF|HMT)(?=\s*[:–]|\s+-\s|['’]?[sS]?\s+(?:minister|overseas|Secretary|quarterly|transparency)|$)/i;
 for(const title of titles){const match=title.match(departments);if(match&&match[1].length<=85)return match[1].trim();}
 return '';
}
export function archiveCard({e,r,editions=[]}){
 const box=node('article');box.className='pane minister-record compact-record';box.id=r.id;
 const heading=node('div');heading.className='minister-record-top';const left=node('div'),right=node('div');right.className='minister-amount';left.append(node('span',r.kind==='travel'?'Public spending · government travel':r.kind==='meeting'?'Meeting · not an expense':r.kind==='gift'?'Gift declaration':'Hospitality · benefit received'),node('h3',r.what||'Purpose not stated'),node('p',sourcePerson(e,r)+(sourcePerson(e,r)!==r.person?' (named in official table title)':'')+' · '+humanDate(r.date)+(r.end&&r.end!==r.date?' – '+humanDate(r.end):'')));right.append(node('strong',r.kind==='meeting'?'No expense reported':money(r.amount)),node('span',r.kind==='travel'?'Reported public travel cost':r.kind==='meeting'?'Meeting declaration':r.kind==='gift'?'Declared gift value':'Declared benefit value'),node('span',plainField(r.status)));if(r.kind==='travel'&&[r.amount,r.travel,r.associated].every(Number.isSafeInteger)&&r.amount!==r.travel+r.associated)right.append(node('span','Difference: '+money(Math.abs(r.amount-r.travel-r.associated))));heading.append(left,right);box.append(heading);const why=node('div');why.innerHTML=purposeBriefMarkup({...r,name:sourcePerson(e,r)});box.append(why.firstElementChild);
 const quick=node('div');quick.className='record-quick-facts';
 for(const [label,value] of [['Destination',r.destination],['Transport',r.mode],['Provider',r.provider],['Reported by',archivePublisher(e)]]){
  if(!value)continue;const fact=node('div');fact.append(node('span',label),node('strong',value));quick.append(fact)
 }
 if(quick.children.length)box.append(quick);
 const scope=node('p',r.kind==='travel'?(r.amountScope&&/minister only/i.test(r.amountScope)?'Published total covers the minister only; not the full delegation.':'Reported government cost; not necessarily the full delegation cost.'):r.kind==='meeting'?'Meeting recorded; no payment established.':'Declared value; no confirmed public payment.');scope.className='record-scope';box.append(scope);
 const src=node('p');src.className='record-source-brief';src.append(link(e.url,'Original government table · '+(r.sheet?'sheet '+r.sheet+' · ':'')+'source row '+r.row+' ↗'));if(e.published)src.append(' · Published '+humanDate(e.published));box.append(src);
 const extra=node('details'),body=node('div');extra.className='record-extra';body.className='record-extra-body';extra.append(node('summary','Details, original breakdown & evidence'),body);box.append(extra);
 const context=node('div');context.innerHTML=ministerContextMarkup(ministerExplanation(r,e),{guidance:r.kind==='travel'});body.append(context);
 const category=spotlightCategory(r);if(category){const note=node('p','Spending spotlight · '+category+'. '+spotlightCaveat);note.className='spotlight-note';body.append(note)}
 if(r.rawAmount&&!Number.isSafeInteger(r.amount))body.append(node('p','Original amount field: '+r.rawAmount));
 if(r.amountScope)body.append(node('p','Published amount covers: '+r.amountScope));
 if(r.destination)body.append(node('p','Destination: '+r.destination+(r.departure?' · Departure: '+r.departure:'')));
 if(r.mode)body.append(node('p','Transport: '+r.mode));
 if(r.travel!=null||r.associated!=null)body.append(node('p','Travel: '+money(r.travel)+' · associated costs: '+money(r.associated)));else if(r.kind==='travel'&&Number.isSafeInteger(r.amount))body.append(node('p','One total cost published; no separate travel or associated-cost breakdown.'));
 if(r.officials)body.append(node('p','Officials column: '+plainField(r.officials,{officials:true})));
 if(r.partner)body.append(node('p','Partner / family / friend at public expense: '+plainField(r.partner)));
 if(r.provider)body.append(node('p','Provider / organisation: '+r.provider));
 if(r.outcome)body.append(node('p','Recorded outcome: '+r.outcome));

 body.append(node('p',e.publicationTitle||e.title),link(e.url,'Original government table · '+(r.sheet?'sheet '+r.sheet+' · ':'')+'source line '+r.row+' ↗'));
 if(editions.length){const other=node('details');other.append(node('summary','Also published in '+editions.length+' identical source edition'+(editions.length===1?'':'s')));for(const edition of editions)other.append(link(edition.url,'Original duplicate publication · row '+edition.row+' ↗'),node('p',''));body.append(other)}
 if(e.publication)body.append(node('p',''),link(e.publication,'Publication and other documents ↗'));
 body.append(node('p',''),link('mps.html?'+new URLSearchParams({q:sourcePerson(e,r)}),'Find this name in MP expense records →'));
 if(r.date)body.append(node('p',''),link('ministerial.html?'+new URLSearchParams({name:sourcePerson(e,r),year:financialYear(r.date),q:r.date}),'Check other declarations with this name and date →'));
 body.append(node('p',''),link('connections.html?'+new URLSearchParams({q:r.person,record:r.id}),'Find related records and donation timelines →'));
 const share=node('div');share.className='minister-record-footer';share.innerHTML=shareMarkup('historical-data.html?'+new URLSearchParams({kind:'ministerial',year:r.date.slice(0,4),record:r.id}),r.person+' — '+money(r.amount)+' · '+r.what,{citation:r.person+' — '+money(r.amount)+' ('+r.status+': '+r.what+', '+r.date+'). Source: '+e.title+' '+e.url});box.append(share);

 return box;
}

// Republishing an identical numbered row under another GOV.UK attachment URL
// must not duplicate the visible cost. Preserve links to every edition.
// Keep different rows in the same table and changed amounts as separate records.
export function dedupeArchiveRows(rows){
 const seen=new Map(),out=[];
 for(const x of rows){
  const {e,r}=x;if(!r||e.dataset!=='ministerial'){out.push(x);continue}
  let filename;try{filename=decodeURIComponent(new URL(e.url).pathname.split('/').at(-1)).toLowerCase()}catch{filename=e.url}
  const k=JSON.stringify([filename,r.row,r.sheet||'',r.kind,clean(r.person),r.date,r.end||'',clean(r.what),clean(r.provider),clean(r.destination),clean(r.departure),clean(r.mode),r.amount??null,r.travel??null,r.associated??null,clean(r.officials),clean(r.partner),clean(r.outcome),clean(r.amountScope),r.status]);
  const prev=seen.get(k);
  if(prev&&prev.e.url!==e.url){prev.editions.push({url:e.url,id:r.id,row:r.row});continue}
  const copy={...x,editions:[]};seen.set(k,copy);out.push(copy);
 }
 return out;
}
