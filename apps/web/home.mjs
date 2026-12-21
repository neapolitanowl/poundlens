import './site-stats.mjs?v=2.1.0';
import {isPostcode,constituencyForPostcode} from './reader-model.mjs?v=2.1.0';
import './support.mjs?v=2.1.0';
// Retain old shared bookmarks and old navigation anchors without external redirects.
const current=new URL(location.href);const params=current.searchParams;
const hash=current.hash;
const mpHashes=['#explore','#comparison','#reports','#history','#sources','#parties'];
if(params.has('mp')||params.has('year')||params.has('q')||mpHashes.includes(hash)){
 const next=new URL('mps.html?v=2.1.0',current);
 for(const key of ['mp','year','q','metric','party'])if(params.has(key))next.searchParams.set(key,params.get(key));
 if(mpHashes.includes(hash))next.hash=hash;
 location.replace(next.href);
}else if(hash==='#methodology')location.replace(new URL('about.html?v=2.1.0#methodology',current).href);

const search=document.getElementById('mp-search');
search?.form?.addEventListener('submit',async e=>{
 if(!isPostcode(search.value))return;
 e.preventDefault();const status=document.getElementById('postcode-status');status.textContent='Finding your constituency…';
 try{const seat=await constituencyForPostcode(search.value);location.assign('mps.html?'+new URLSearchParams({v:'2.1.0',q:seat,year:'2026-27'})+'#explore')}catch(err){status.textContent=err.message}
});

// Read the verified Treasury snapshot without downloading every individual MP record.
async function nationalSummary(){
 const response=await fetch('government-data.json?v=2.1.0');if(!response.ok)return;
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
