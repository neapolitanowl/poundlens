import {spotlightCategory,spotlightCaveat} from './public-cost-review.mjs?v=2.2.2&ui=9';
// Read source-linked annual disclosures without treating register values as payments.
import {shareMarkup} from './share.mjs?v=2.2.2&ui=9';
import {ministerExplanation,ministerContextMarkup} from './spending-context.mjs?v=2.2.2&ui=9';
export const money=n=>Number.isSafeInteger(n)?new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'}).format(n/100):'Exact amount not published';
const clean=s=>String(s??'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
export const matches=(q,value)=>clean(q).split(/\s+/).filter(Boolean).every(t=>clean(value).includes(t));
export const sourceKey=url=>{try{const p=new URL(url).pathname,id=p.match(/\/(?:media|csv-preview)\/([a-f0-9]{24})\//i)?.[1];return id?id+':'+decodeURIComponent(p.split('/').at(-1)):p}catch{return url}};
export const financialYear=d=>{if(!/^\d{4}-\d{2}/.test(d||''))return '';const y=Number(d.slice(0,4))-(Number(d.slice(5,7))<4?1:0);return y+'-'+String(y+1).slice(-2)};
export const isPublicSpending=r=>r.kind==='travel'||r.funding==='public'&&r.kind!=='meeting';
export function archiveMatches({e,r},f={}){
 if(!r)return false;
 if(f.year&&financialYear(r.date)!==f.year)return false;
 if(f.name&&!(f.aliases||[f.name]).some(name=>matches(name,r.person)))return false;
 if(f.query&&!matches(f.query,[r.person,r.what,r.provider,r.destination,e.title,e.publicationTitle].join(' ')))return false;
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
export function archiveCard({e,r}){
 const box=node('article');box.className='pane minister-record';box.id=r.id;
 box.append(node('p',r.status+' · '+(r.rawDate||r.date)),node('h3',r.person+' — '+(r.what||'Purpose not stated')),node('strong',money(r.amount)));
 const category=spotlightCategory(r);if(category){const note=node('p','Spending spotlight · '+category+'. '+spotlightCaveat);note.className='spotlight-note';box.append(note)}
 if(r.rawAmount&&!Number.isSafeInteger(r.amount))box.append(node('p','Original amount field: '+r.rawAmount));
 if(r.amountScope)box.append(node('p','Published amount covers: '+r.amountScope));
 if(r.destination)box.append(node('p','Destination: '+r.destination+(r.departure?' · Departure: '+r.departure:'')));
 if(r.mode)box.append(node('p','Transport: '+r.mode));
 if(r.travel!=null||r.associated!=null)box.append(node('p','Travel: '+money(r.travel)+' · associated costs: '+money(r.associated)));
 if(r.officials)box.append(node('p','Officials column: '+r.officials));
 if(r.partner)box.append(node('p','Partner / family / friend at public expense: '+r.partner));
 if(r.provider)box.append(node('p','Provider / organisation: '+r.provider));
 if(r.outcome)box.append(node('p','Recorded outcome: '+r.outcome));
 const d=node('div');d.innerHTML=ministerContextMarkup(ministerExplanation(r,e),{guidance:r.kind==='travel'});box.append(d);
 box.append(node('p',e.publicationTitle||e.title),link(e.url,'Original government table · '+(r.sheet?'sheet '+r.sheet+' · ':'')+'source line '+r.row+' ↗'));
 if(e.publication)box.append(node('p',''),link(e.publication,'Publication and other documents ↗'));
 box.append(node('p',''),link('mps.html?'+new URLSearchParams({q:r.person}),'Find this name in MP expense records →'));
 box.append(node('p',''),link('connections.html?'+new URLSearchParams({q:r.person,record:r.id}),'Find related records and donation timelines →'));
 const share=node('div');share.innerHTML=shareMarkup('historical-data.html?'+new URLSearchParams({kind:'ministerial',year:r.date.slice(0,4),record:r.id}),r.person+' — '+money(r.amount)+' · '+r.what,{citation:r.person+' — '+money(r.amount)+' ('+r.status+': '+r.what+', '+r.date+'). Source: '+e.title+' '+e.url});box.append(share);

 return box;
}
