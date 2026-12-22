import './site-stats.mjs?v=2.2.5&ui=11';
import {bindPostcodeSearch} from './postcode-search.mjs?v=2.2.5&ui=11';
import './support.mjs?v=2.2.5&ui=11';
// Retain old shared bookmarks and old navigation anchors without external redirects.
const current=new URL(location.href);const params=current.searchParams;
const hash=current.hash;
const mpHashes=['#explore','#comparison','#reports','#history','#sources','#parties'];
if(params.has('mp')||params.has('year')||params.has('q')||mpHashes.includes(hash)){
 const next=new URL('mps.html',current);
 for(const key of ['mp','year','q','metric','party'])if(params.has(key))next.searchParams.set(key,params.get(key));
 if(mpHashes.includes(hash))next.hash=hash;
 location.replace(next.href);
}else if(hash==='#methodology')location.replace(new URL('about.html#methodology',current).href);

const search=document.getElementById('mp-search');
if(search)bindPostcodeSearch({input:search,areaButton:document.getElementById('home-postcode-area'),status:document.getElementById('postcode-status'),results:document.getElementById('home-postcode-results'),onSelect:seat=>location.assign('mps.html?'+new URLSearchParams({q:seat,year:'2026-27'})+'#explore')});

// Read the verified Treasury snapshot without downloading every individual MP record.
async function nationalSummary(){
 const response=await fetch('government-data.json?v=2.2.5');if(!response.ok)return;
 const data=await response.json(),i=data.years.length-1,year=data.years[i];
 if(data.qaNotes?.[year])return;
 const fmt=v=>new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP',maximumFractionDigits:2}).format(v/10)+'bn';
 const list=document.getElementById('national-summary-numbers');
 for(const [id,label] of [['tme','Total UK public spending'],['social','Pensions, benefits & other social protection'],['health','Health'],['debt','Debt interest (part of general services)']]){
  const n=data.series.find(x=>x.id===id)?.values[i];if(!Number.isInteger(n))return;
  const box=document.createElement('div');box.className='stat';const text=document.createElement('span');text.textContent=label;const value=document.createElement('strong');value.className='value';value.textContent=fmt(n);box.append(text,value);list.append(box)
 }
 document.getElementById('national-summary-year').textContent='Financial year '+year+' · HM Treasury PESA '+data.edition;
 document.getElementById('national-summary').hidden=false;
}
if(typeof fetch!=='undefined')nationalSummary().catch(()=>{});

async function homeSpotlight(){
 const box=document.getElementById('home-spotlight');if(!box)return;
 const response=await fetch('transparency/spotlight.json');if(!response.ok)throw Error('Index unavailable');const d=await response.json();
 const minister=d.rows.filter(r=>r.kind==='ministerial'),ipsa=d.rows.filter(r=>r.kind==='ipsa');
 const picks=[],people=new Set();
 const add=r=>{if(r&&!people.has(r.person)&&picks.length<6){picks.push(r);people.add(r.person)}};
 // Include distinctly described costs, including historical and MP records where loaded.
 add(minister.find(r=>r.category==='Sport and events'));
 add(ipsa.find(r=>/^Accommodation · Rent$/i.test(r.what)));
 add(ipsa.find(r=>/TV licence/i.test(r.what)));
 add(ipsa.find(r=>/Parking/i.test(r.what)));
 add(minister.find(r=>r.date<'2020-01-01'&&r.category!=='Sport and events'));
 for(const r of [...minister,...ipsa])if(picks.length<6)add(r);
 const make=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e};
 for(const r of picks){
  const c=document.createElement('article');c.className='pane spotlight-card';
  const amount=new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'}).format(r.amount/100);
  c.append(make('span',r.category+' · '+r.date),make('h3',r.person),make('p',r.what),make('strong',(r.amountLabel==='Approximate amount'?'Approx. ':'')+amount),make('p',r.amountLabel+(r.kind==='ipsa'?' · claim date as published, may be an aggregate or processing date.':' · check published cost scope.')));
  const link=make('a','Read full record →');link.href=r.link;const source=make('a','Original official source ↗');source.href=r.source;c.append(link,source);box.append(c);
 }
 if(!picks.length)box.textContent='No source-linked spotlight records available.';
}
if(typeof fetch!=='undefined')homeSpotlight().catch(()=>{});
