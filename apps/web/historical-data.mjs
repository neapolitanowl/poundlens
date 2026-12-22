import {humanDate} from './reading-format.mjs';
import {archiveCard,isPublicSpending,yearRows,catalogue,parsedYears,dedupeArchiveRows} from './historical-ministerial.mjs?v=2.2.5&ui=11';
import {ministerExplanation,ministerContextMarkup} from './spending-context.mjs?v=2.2.5&ui=11';
import {shareMarkup} from './share.mjs';
const $=id=>document.getElementById(id),node=(tag,text)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;return e};
const link=(url,text)=>{const e=node('a',text);e.href=url;return e};
const query=new URLSearchParams(location.search),money=n=>Number.isSafeInteger(n)?new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'}).format(n/100):'Value not established';
const validFile=f=>/^(?:ministerial|funding)\/[a-f0-9-]+\.json$/.test(f||'');
let entries=[],rows=[],limit=30,sequence=0;
const cache=new Map(),load=async p=>{if(!cache.has(p)){const promise=fetch(p).then(r=>{if(!r.ok)throw Error('Source unavailable');return r.json()});cache.set(p,promise);promise.catch(()=>cache.delete(p));if(cache.size>12)cache.delete(cache.keys().next().value)}return cache.get(p)};
const match=(q,text)=>q.toLowerCase().trim().split(/\s+/).every(s=>text.toLowerCase().includes(s));
function years(e){return e.years||[e.year||e.published?.slice(0,4)||''].filter(Boolean)}
function configure(){
 const k=$('expanded-kind').value,y=$('expanded-year'),old=y.value||query.get('year');
 let ys=[...new Set(entries.filter(e=>e.dataset===k&&e.status!=='Superseded edition').flatMap(years))].sort().reverse();
 if(['ministerial','public','government','councils','mps'].includes(k))ys=[...new Set([...ys,...Array.from({length:new Date().getFullYear()-(k==='public'||k==='government'?2002:2009)},(_,i)=>String(new Date().getFullYear()-i))])].sort().reverse();
 y.replaceChildren(new Option('Choose year',''),...(k==='funding'?[new Option('All years (search donor / party)','all')]:[]),...ys.map(x=>new Option(x,x)));if(ys.includes(old)||old==='all'&&k==='funding')y.value=old;else if(ys.length)y.value=ys[0];
 const t=$('expanded-type');t.replaceChildren(new Option('All records',''));
 if(k==='public'){t.replaceChildren(new Option('Public spending (public money)','public'));}else if(k==='ministerial')for(const [v,l] of [['public','Public spending (public money)'],['travel','Government travel specifically'],['hospitality','Hospitality received'],['gift','Gifts given / received'],['meeting','Meetings (not expenses)']])t.append(new Option(l,v));
 if(k==='funding')t.append(new Option('Public spending (public funds)','public'));
 if(k==='funding')for(const v of ['Cash','Non Cash','Public Funds','Exempt Trust','Visit','Permissible Donor Exempt Trust'])t.append(new Option(v,v));
 if([...t.options].some(o=>o.value===query.get('type')))t.value=query.get('type');
}
function card(entry){
 const r=entry.r,e=entry.e,box=node('article');box.className='pane';if(entry.custom)return entry.custom;
 if(r&&e.dataset==='ministerial')return archiveCard(entry);
 if(!r){
  box.append(node('h3',e.title),node('p',e.status),link(e.url,'Original source ↗'));return box
 }
 if(e.dataset==='funding'){
  box.append(node('p',r.type+' · Date accepted: '+(r.accepted?humanDate(r.accepted):'Not published')),node('h3',r.donor||'Donor name not published'),node('strong',money(r.amount)),node('p','Recipient: '+r.party+(r.unit?' · '+r.unit:'')),node('p',r.donorStatus+' · '+r.decision),node('p','Funding: '+(r.type==='Public Funds'?'Public funds declared for the party.':r.type==='Cash'?'Declared cash donation; not classified as public funds.':r.type==='Non Cash'?'Declared benefit in kind; not a cash payment.':'Separate funding category; public payment not established.')+' This is a party funding record, not a personal expense.'),node('p','Date received: '+(r.received?humanDate(r.received):'Not separately published')+' · Publication date: '+(e.published?humanDate(e.published):'Not separately published')),link('https://search.electoralcommission.org.uk/Search/Donations?query='+encodeURIComponent(r.reference),'Official register · '+r.reference+' ↗'));
 }else{
  box.id=r.id;box.append(node('p',r.status+' · '+r.date),node('h3',r.person+' — '+(r.what||'Declaration')),node('strong',money(r.amount)));
  if(r.provider)box.append(node('p',(r.status.startsWith('Gift given')?'Recipient / organisation: ':'Provider / organisation: ')+r.provider));if(r.outcome)box.append(node('p','Recorded outcome: '+r.outcome));
  if(r.destination)box.append(node('p','Destination: '+r.destination+(r.departure?' · From '+r.departure:'')));
  if(r.travel!=null||r.associated!=null)box.append(node('p','Travel subtotal: '+money(r.travel)+' · associated costs: '+money(r.associated)));
  const context=node('div');context.innerHTML=ministerContextMarkup(ministerExplanation(r,e),{guidance:r.kind==='travel'});box.append(context);
  box.append(link(e.url,'Original government table · row '+r.row+' ↗'),node('p',''),link('mps.html?'+new URLSearchParams({q:r.person}),'Find this name in MP expense records →'));
  const div=node('div');div.innerHTML=shareMarkup('historical-data.html?'+new URLSearchParams({kind:'ministerial',year:r.date.slice(0,4),record:r.id}),r.person+' — '+money(r.amount)+' · '+r.what,{slug:'ministerial/'+r.id,citation:r.person+' — '+money(r.amount)+' ('+r.status+': '+r.what+', '+r.date+'). Source: '+e.title+' '+e.url});box.append(div)
 }
 return box
}
function render(){
 const box=$('expanded-results');box.replaceChildren();for(const entry of rows.slice(0,limit))box.append(card(entry));$('expanded-more').hidden=rows.length<=limit;
}
const fy=y=>y+'-'+String(Number(y)+1).slice(-2);
function overviewCard(title,description,href,label){
 const box=node('article');box.className='pane';box.append(node('h3',title),node('p',description),link(href,label));return {custom:box};
}
async function spendResults(k,y,q){
 const fiscal=fy(y),items=[];
 if(k==='mps'||k==='public')items.push(overviewCard('MP expenses · '+fiscal,'Public money for staffing, accommodation, travel, office and other parliamentary business costs. Open the MP directory to search individual claims and dates. Coverage is shown for each year.', 'mps.html?'+new URLSearchParams({year:fiscal,q}),'Explore MP spending →'));
 if(k==='mps'||(k==='public'&&q.trim())){
  try{
   let d;try{d=await load('data/mps/'+fiscal+'.json')}catch{try{d=await load('archive/'+fiscal+'/index.json')}catch{d=await load('data/index.json')}}
   for(const member of (d.members||[]).filter(m=>m.year===fiscal&&match(q,[m.name,m.party,m.constituency,m.seat].join(' ')))){
    const annual=Number.isSafeInteger(member.annualTotal),amount=annual?member.annualTotal:member.paid;if(!Number.isSafeInteger(amount))continue;
    const box=node('article');box.className='pane';box.append(node('p','Public money · MP business costs · '+fiscal),node('h3',member.name),node('strong',money(amount)),node('p',annual?'Published annual business costs (including staff and office costs where reported), not personal income.':'Published claim payments, not necessarily the entire annual cost.'),link('mps.html?'+new URLSearchParams({year:fiscal,mp:member.id}),'Open published expense breakdown →'),node('p',''),link('https://www.theipsa.org.uk/mp-staffing-business-costs','IPSA official source ↗'));items.push({custom:box});
   }
  }catch{}
 }
 if(k==='government'||k==='public'){
  try{const d=await load('government-data.json'),i=d.years.indexOf(fiscal);
   if(i>=0){
    for(const r of d.series.filter(r=>match(q,[r.label,r.keywords].join(' '))))if(Number.isFinite(r.values[i])){
     const box=node('article');box.className='pane';box.append(node('p','Public spending · national annual expenditure · '+fiscal),node('h3',r.label),node('strong',new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP',maximumFractionDigits:0}).format(r.values[i]*1e8)),node('p','Published functional expenditure, not an individual payment. Parent categories include subcategories; do not add them together.'),link(d.sourceUrl,'HM Treasury PESA official source ↗'),node('p',''),link('government.html?'+new URLSearchParams({year:fiscal,q:r.label}),'Explore national spending →'));items.push({custom:box});
    }
   }else items.push(overviewCard('National spending · '+fiscal,'No annual PESA figure is loaded for this year. Check the latest available year and publication.','government.html','Explore national spending →'));
  }catch{items.push(overviewCard('National spending','National figures could not be loaded.','government.html','Open government spending →'))}
 }
 if(k==='councils'||k==='public'){
  items.push(overviewCard('Council spending · '+fiscal,'Public expenditure and council income. Search for an authority by name or postcode to view service figures, funding, fees and original accounts.','councils.html?'+new URLSearchParams({year:fiscal,q}),'Explore council spending →'));
 }
 if(k==='councils'||(k==='public'&&q.trim())){
  try{
   let d;try{const current=await load('transparency/councils.json');d=current.years[fiscal];if(d)d={...d,labels:d.labels||current.labels}}catch{}
   if(!d)d=await load('transparency/council-sources/years/'+fiscal+'.json');
   const i=d.labels.findIndex(label=>/total service expenditure/i.test(label));
   if(i>=0)for(const r of d.rows.filter(r=>match(q,r.name))){
    if(!Number.isSafeInteger(r.values[i]))continue;const box=node('article');box.className='pane';box.append(node('p','Public spending · net annual service expenditure · '+fiscal),node('h3',r.name),node('strong',new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP',maximumFractionDigits:0}).format(r.values[i])),node('p','Net service expenditure, not gross payments; income and adjustments can reduce the published total.'),link('councils.html?'+new URLSearchParams({council:r.ons,year:fiscal}),'Open council finance and service breakdown →'),node('p',''),link(d.source,'Official revenue outturn workbook ↗'));items.push({custom:box});
   }
  }catch{}
 }
 if(k==='public'){
  const idx=await catalogue();
  try{const result=await yearRows(y,idx);items.push(...result.rows.filter(({r})=>isPublicSpending(r)&&match(q,[r.person,r.what,r.provider,r.destination].join(' '))));if(result.failed)items.push(overviewCard('Ministerial data coverage','Some archive files could not be loaded.','ministerial.html?'+new URLSearchParams({year:fiscal,q}),'Explore ministerial spending →'))}catch{}
  const files=entries.filter(e=>e.dataset==='funding'&&e.status==='Parsed source rows'&&e.year===y&&validFile(e.file));
  for(const e of files){try{const d=await load('transparency/expanded/'+e.file);items.push(...d.rows.filter(r=>r.type==='Public Funds'&&match(q,[r.party,r.donor,r.unit].join(' '))).map(r=>({e,r})))}catch{}}
  items.push(overviewCard('Party funding and other declarations','Public funding is distinct from individual expenses. Private or non-cash donations, gifts received and meetings are shown in their separate datasets.','historical-data.html?kind=funding&year='+y+'&type=public','Explore public party funding →'));
 }
 return items;
}
async function search(){
 const n=++sequence,k=$('expanded-kind').value,y=$('expanded-year').value,q=$('expanded-query').value,type=$('expanded-type').value,links=$('expanded-links').checked;
 let chosen=entries.filter(e=>e.dataset===k&&e.status!=='Superseded edition');
 const requested=query.get('record');$('expanded-status').textContent='Loading source records…';$('expanded-results').replaceChildren();$('expanded-summary').replaceChildren();let result=[];
 if(!y&&!links&&(k==='ministerial'||k==='funding')){$('expanded-status').textContent='Choose a year first.';return}
 if(!links&&['public','government','councils','mps'].includes(k)){result=await spendResults(k,y,q);if(n!==sequence)return;}else if(links||!['ministerial','funding'].includes(k)){
  if(k==='public')chosen=entries.filter(e=>['government','councils','ministerial','funding'].includes(e.dataset)&&e.status!=='Superseded edition');
  result=chosen.filter(e=>(!y||!years(e).length||years(e).includes(y))&&match(q,e.title+' '+e.url)).map(e=>({e}));
 }else{
  // The deployment build combines ministerial data into an annual shard.
  if(k==='ministerial'){
   try{const d=await load('data/expanded/ministerial/'+y+'.json');result=d.rows}
   catch{const files=chosen.filter(e=>validFile(e.file)&&(!years(e).length||years(e).includes(y)));let failures=0;for(let i=0;i<files.length;i+=8){
     if(n!==sequence)return;const batch=await Promise.allSettled(files.slice(i,i+8).map(e=>load('transparency/expanded/'+e.file).then(d=>d.rows.filter(r=>r.date.slice(0,4)===y).map(r=>({e,r})))));for(const b of batch){if(b.status==='fulfilled')result.push(...b.value);else failures++}
   }if(failures)$('expanded-status').textContent=failures+' source files could not be loaded. '}
  }else{
   if(y==='all'&&!q.trim()){$('expanded-status').textContent='Enter a donor or party before searching all years.';return}
   const files=chosen.filter(e=>(y==='all'||e.year===y)&&validFile(e.file));
   for(let i=0;i<files.length;i+=3){
    if(n!==sequence)return;
    const batch=await Promise.allSettled(files.slice(i,i+3).map(async e=>(await load('transparency/expanded/'+e.file)).rows.filter(r=>match(q,[r.donor,r.party,r.unit,r.reference].join(' '))).map(r=>({e,r}))));
    if(n!==sequence)return;
    for(const b of batch)if(b.status==='fulfilled')result.push(...b.value);
   }
  }
  if(n!==sequence)return;
  result=result.filter(({r})=>(!type||(type==='public'?(r.type==='Public Funds'||isPublicSpending(r)):r.kind===type||r.type===type))&&match(q,[r.person,r.what,r.provider,r.destination,r.donor,r.party,r.unit,r.reference].join(' ')));
  if(requested){const found=result.find(x=>x.r.id===requested);if(found)result=[found,...result.filter(x=>x!==found)]}
  if(k==='funding'&&q){
   // Only sum within an exact funding type and party; never merge cash and benefits.
   const totals={};for(const {r} of result){if(!Number.isSafeInteger(r.amount))continue;const key=r.party+' · '+r.type;totals[key]=(totals[key]||0)+r.amount}
   const panel=node('div');panel.className='pane';panel.append(node('h3','Matching reported values by party and type'),node('p','Matching names may refer to different people or organisations; cash and estimated values are not interchangeable.'));for(const [label,value] of Object.entries(totals).sort((a,b)=>b[1]-a[1]))panel.append(node('p',label+': '+money(value)));$('expanded-summary').replaceChildren(panel);
  }
 }
 if(n!==sequence)return;rows=dedupeArchiveRows(result);
 $('expanded-status').textContent=rows.length?rows.length+' matching '+(links?'source links':'results')+'. Amounts from different datasets may overlap and must not be summed. Annual figures use financial years beginning in the selected year; individual disclosures use calendar years.': 'No matching records in this slice. Use the original source links; missing records are not zero.';
 limit=30;render();const u=new URL(location.href);u.search='';u.searchParams.set('kind',k);if(y)u.searchParams.set('year',y);if(q)u.searchParams.set('q',q);if(type)u.searchParams.set('type',type);if(requested)u.searchParams.set('record',requested);history.replaceState({},'',u);
}
$('expanded-search').onclick=search;$('expanded-more').onclick=()=>{limit+=30;render()};$('expanded-kind').onchange=()=>{configure();search()};$('expanded-year').onchange=search;$('expanded-type').onchange=search;$('expanded-links').onchange=search;
$('expanded-query').onkeydown=e=>{if(e.key==='Enter')search()};
load('transparency/expanded/index.json').then(d=>{entries=d.entries;if([...$('expanded-kind').options].some(o=>o.value===query.get('kind')))$('expanded-kind').value=query.get('kind');$('expanded-query').value=query.get('q')||'';configure();search()}).catch(()=>{$('expanded-status').textContent='Historical catalogue unavailable. See the coverage page for original links.'});
