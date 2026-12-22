import {representativeSeats} from './public-office.mjs?v=2.2.4';
import {financeLines,fundingCards,serviceGroups,serviceLabel,reserveFlows} from './council-reader.mjs?v=2.2.4&ui=10';
import {historyEntries,readHistory} from './public-history.mjs?v=2.2.4&ui=10';
const $=id=>document.getElementById(id),node=(tag,text)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;return e};
const link=(url,text)=>{const e=node('a',text);e.href=url;return e};
const validCode=c=>/^[EWSN]\d{8}$/.test(c||'');
const fetchJSON=async p=>{const r=await fetch(p,{cache:'no-cache'});if(!r.ok)throw Error('Data unavailable');return r.json()};
const money=n=>Number.isSafeInteger(n)?new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP',maximumFractionDigits:0}).format(n===0?0:n):'Not published';
const region={
 E:['England','https://www.gov.uk/government/collections/local-authority-revenue-expenditure-and-financing'],
 S:['Scotland','https://www.gov.scot/collections/local-government-finance-statistics/'],
 W:['Wales','https://stats.gov.wales/en-GB/213aeb99-18eb-42c9-b00e-e4b716e82cdf/start'],
 N:['Northern Ireland','https://www.communities-ni.gov.uk/articles/contact-your-council']
};
let directory={},sourceDirectory={},current=null,councilData=null,seq=0,figSeq=0;
const query=new URLSearchParams(location.search);
async function currentCouncilData(){
 if(councilData)return councilData;
 try{return councilData=await fetchJSON('transparency/councils.json')}catch{
  const [entry]=await historyEntries('councils');
  if(!entry)return null;
  return councilData=await readHistory(entry);
 }
}
const key=s=>s.toLocaleLowerCase('en-GB').replace(/[^a-z0-9]+/g,' ').trim();
const postcode=s=>/^(?:GIR0AA|[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]{2})$/.test(s.toUpperCase().replace(/\s/g,''));
function list(matches){
 const out=$('council-matches');out.replaceChildren();
 for(const [code,name] of matches){
  const b=node('button',name+' · '+region[code[0]][0]+' →');b.type='button';b.className='secondary';b.onclick=()=>open(code,name);out.append(b);
 }
 $('council-status').textContent=matches.length?matches.length+' matching council'+(matches.length===1?'':'s')+'.':'No council found. Try a full UK postcode, council name or nearby town.';
}
async function search(){
 const q=$('council-search').value.trim(),n=++seq;
 if(!q){list(Object.entries(sourceDirectory).sort((a,b)=>a[1].localeCompare(b[1])));return}
 if(postcode(q)){
  $('council-status').textContent='Finding local authorities…';
  try{
   const r=await fetch('https://api.postcodes.io/postcodes/'+encodeURIComponent(q.toUpperCase().replace(/\s/g,'')),{credentials:'omit',referrerPolicy:'no-referrer'});
   if(!r.ok)throw Error('Postcode not found');
   const d=(await r.json()).result;
   if(n!==seq)return;
   const candidates=[[d.codes?.admin_district,d.admin_district],[d.codes?.admin_county,d.admin_county]];
   const found=[...new Map(candidates.filter(([code,name])=>validCode(code)&&name))];
   for(const [code,name] of found)sourceDirectory[code]=name;
   list(found);if(found.length===1)open(...found[0]);
  }catch(e){if(n===seq)$('council-status').textContent='Postcode lookup failed. Try the council name or a valid full postcode.'}
  }else{
  const direct=Object.entries(sourceDirectory).filter(([code,name])=>key(name).includes(key(q))||code===q.toUpperCase());
  if(direct.length){list(direct.sort((a,b)=>a[1].localeCompare(b[1])));if(direct.length===1)open(...direct[0]);return}
  $('council-status').textContent='Looking up area…';
  try{
   const prefix=/^[A-Z]{1,2}\d[A-Z\d]?(?:\s?\d[A-Z]?)?$/i.test(q);
   const endpoint=prefix?'postcodes':'places';
   const r=await fetch('https://api.postcodes.io/'+endpoint+'?'+new URLSearchParams({q,limit:100}),{credentials:'omit',referrerPolicy:'no-referrer'});
   if(!r.ok)throw Error('Lookup failed');const data=(await r.json()).result||[];
   if(n!==seq)return;
   const found=new Map();
   for(const place of data){
    if(prefix){for(const [code,name] of [[place.codes?.admin_district,place.admin_district],[place.codes?.admin_county,place.admin_county]])if(validCode(code)&&name){sourceDirectory[code]=name;found.set(code,name)}}
    else for(const name of [place.district_borough,place.county_unitary])if(name)for(const [code,label] of Object.entries(sourceDirectory))if(region[code[0]][0]===place.country&&key(name)===key(label))found.set(code,label);
   }
   list([...found]);if(prefix&&data.length===100)$('council-status').textContent+=' First 100 postcode matches only; enter more characters.';
  }catch{if(n===seq)$('council-status').textContent='Area lookup unavailable. Try a council name or full postcode.'}
 }
}
async function figures(){
 const n=++figSeq,c=current;if(!c)return;
 const year=$('council-year').value,box=$('council-figures');box.replaceChildren();
 $('council-finance').replaceChildren();
 if(!year){box.append(node('p','No compatible figures have been ingested for this council. Open its official finance records below.'));return}
 try{
  let data;
  try{data=await fetchJSON('data/councils/'+c.code+'/'+year+'.json')}catch{
   let modern=null;try{modern=await currentCouncilData()}catch{}
   let snap=modern?.years?.[year];if(!snap){try{snap=await fetchJSON('transparency/council-sources/years/'+year+'.json')}catch{}}const row=snap?.rows.find(r=>r.ons===c.code);
   if(!row)throw Error('No matching council');
   data={source:snap.source,labels:snap.labels||modern?.labels,values:row.values,certification:row.certification};
  }
  if(n!==figSeq)return;
  const note=node('p','Public spending · net annual revenue expenditure, '+year.replace('-','–')+'. Service totals are not itemised invoices, payment dates or individual councillor claims. Funding can combine council tax, grants and other income. '+(data.certification==='Y'?'Return marked certified.':data.certification==='N'?'Return marked not certified.':'Certification not stated.'));
  note.className='council-note';note.style.gridColumn='1 / -1';box.append(note);
  const details=node('details'),summary=node('summary','Original net expenditure figures');details.className='council-accounting';details.append(summary);
  const raw=node('div');raw.className='council-card-grid';
  for(const [i,label] of data.labels.entries()){
   const card=node('article');card.className='council-reader-card';card.append(node('h3',label),node('strong',money(data.values[i])));
   if(data.values[i]<0)card.append(node('p','Net credit of '+money(-data.values[i])+'. Recorded income or offsets exceed the reported cost.'));
   raw.append(card);
  }
  details.append(raw,link(data.source,'Original official revenue outturn workbook ↗'));
  box.append(details);
 }catch(e){if(n===figSeq)box.append(node('p','No published value is available in this snapshot. The original sources remain accessible.'))}
 if(n===figSeq)await finance(c,year,n);
}
const section=(title,note)=>{const e=node('section');e.className='council-reading-section';e.append(node('h2',title),node('p',note));return e};
const grid=()=>{const e=node('div');e.className='council-card-grid';return e};
function card(title,icon,value,note){
 const e=node('article');e.className='council-reader-card';const h=node('h3'),i=node('span',icon);i.className='council-card-icon';i.setAttribute('aria-hidden','true');h.append(i,node('span',title));e.append(h);
 if(value!==undefined){const v=node('strong',money(value));v.className='value';e.append(v)}
 if(note)e.append(node('p',note));return e;
}
function detailRows(e,rows){const dl=node('dl');for(const [label,value] of rows){const d=node('div');d.append(node('dt',label),node('dd',typeof value==='string'?value:money(value)));dl.append(d)}e.append(dl)}
const sourceRow=(url,title)=>{const p=node('p');p.className='council-source-row';if(url)p.append(link(url,title+' ↗'));return p};
function serviceCards(groups){
 const cards=grid();
 for(const g of groups){
  if(!['gross','net','income'].some(k=>Object.hasOwn(g,k)))continue;
  const label=/parking|congestion|bus lane/i.test(g.name)?{title:g.name,icon:'🅿️',note:'Published transport account.'}:serviceLabel(g.name),c=card(label.title,label.icon,g.gross,label.note||'Published service category.');
  const heading=node('p','Total spent before income');c.insertBefore(heading,c.children[1]);
  detailRows(c,[['Fees and charges',g.fees],['Other income',g.other],['Total service income',g.income],...(g.staff!=null?[['Staff costs (included)',g.staff]]:[]),...(g.running!=null?[['Running costs (included)',g.running]]:[])]);
  const net=node('div');net.className='council-net';net.append(node('p',g.net<0?'Income exceeded spending by':'Cost after service income'),node('strong',money(Number.isSafeInteger(g.net)?Math.abs(g.net):null)));if(g.net<0){net.classList.add('credit');net.append(node('p','Net credit, not negative spending or unrestricted cash.'))}c.append(net);cards.append(c);
 }
 return cards;
}
async function finance(c,year,n){
 const panel=$('council-finance');panel.replaceChildren(node('p','Loading the council accounts…'));
 let data;try{data=await fetchJSON('transparency/council-sources/finance/'+year+'.json')}catch{}
 if(n!==figSeq)return;
 panel.replaceChildren();
 const {funding,services,parking,grants}=data?.tables??{};
 const f=section('1. Where the money comes from','These are separate types of income and funding. Some are already included in other figures, so adding every card would double-count. Missing information is not £0.');
 const incoming=grid();
 for(const item of fundingCards(funding,parking,c.code))incoming.append(card(item.title,item.icon,item.value,item.note));
 f.append(incoming,sourceRow(funding?.source,'Official funding summary (RS)'));
 const gs=financeLines(grants,c.code);
 if(gs.length){const details=node('details'),g=grid();details.className='council-accounting';details.append(node('summary','See named government grants and their purpose'));for(const item of gs.filter(x=>x.value!==0&&x.value!=null&&!/Total Revenue Grants/i.test(x.label)))g.append(card(item.label.split(' - ').at(-1),'🏛️',item.value,'Published grant amount; not necessarily spent in full.'));details.append(g,sourceRow(grants.source,'Official grants return (RG)'));f.append(details)}
 panel.append(f);
 const s=section('2. What the council spends money on','The large figure is what was spent before income was deducted. Below it you can see what the service received and what remained as a net cost. Service income may already include grants and fees.');
 const groups=serviceGroups(services,c.code);
 if(groups.length)s.append(serviceCards(groups),sourceRow(services.source,'Official service accounts (RSX)'));else s.append(node('p','Detailed service income and gross costs have not been loaded for this year. Open the original net expenditure figures above.'));
 const salaries=groups.some(g=>Number.isSafeInteger(g.staff));
 if(!salaries)s.append(node('p','Staff salaries and council-house accounts are not separately itemised in these loaded summary columns. Council administration is not the same as salaries; look for employee expenditure and the Housing Revenue Account in the original accounts.'));
 panel.append(s);
 const p=section('3. Parking fines, permits and charges','Parking income includes different charges. Penalty Charge Notices (PCNs) are a part of on-street fees, not a separate addition. The return does not show precisely which expense each fine paid for.');
 const park=serviceGroups(parking,c.code).filter(g=>Object.hasOwn(g,'gross'));
 if(park.length)p.append(serviceCards(park),sourceRow(parking.source,'Official highways and parking accounts (RO2)'));else p.append(node('p','No separately loaded parking return for this council and year.'));
 panel.append(p);
 const r=section('4. What is left?','The annual funding requirement, net service expenditure and money in the bank are different measures. A service’s net credit does not tell us how much cash the entire council has left.');
 const reserves=grid();for(const item of reserveFlows(funding,c.code))reserves.append(card(item.title,'💼',item.amount,item.direction+' during this financial year; this is a movement, not the closing balance.'));
 r.append(reserves,card('Money left at year end','💷',null,'Closing usable reserves and cash are not established by this summary. Check the council’s audited balance sheet and movements in reserves.'));
 panel.append(r);
 const raw=node('details');raw.className='council-accounting';raw.append(node('summary','Original financing lines and accounting signs'));const rawGrid=node('div');rawGrid.className='finance-original';const table=node('table'),caption=node('caption','Original labels and signed amounts (not additive)');table.append(caption);const thead=node('thead'),header=node('tr');header.append(node('th','Accounting line'),node('th','Amount as published'));thead.append(header);table.append(thead);const tbody=node('tbody');for(const item of financeLines(funding,c.code)){const tr=node('tr'),th=node('th',item.label),td=node('td',money(item.value));th.scope='row';td.className='numeric';tr.append(th,td);tbody.append(tr)}table.append(tbody);rawGrid.append(table);raw.append(rawGrid);panel.append(raw,sourceRow(data?.page,'All official return workbooks'));
}
let representationData;
async function representatives(c){
 const out=$('council-people');out.replaceChildren(node('h2','Who represents this area?'),node('p','Looking up current representatives…'));
 const files=['council-representatives','commons-directory','council-officeholders','regional-mayors'];
 const [geo,roster,local,mayors]=await (representationData??=Promise.all(files.map(f=>fetchJSON('transparency/'+f+'.json').catch(()=>null))));
 if(current!==c)return;
 out.replaceChildren(node('h2','Who represents this area?'));
 const intro=node('p','Current representatives, not officeholders during the selected financial year. MPs represent constituencies, not the council.');intro.className='muted';out.append(intro);
 const main=grid();main.className='representative-grid';
 const localCard=node('article');localCard.className='representative-card';localCard.append(node('h3','Council mayor or leader'),node('p','Current local officeholders, councillors and their allowances.'));
 const localLinks=node('div');localLinks.className='person-actions';
 const directory=local?.councils?.[c.code];
 localLinks.append(link(directory?.url||'https://www.gov.uk/find-local-council',directory?'Official councillor directory ↗':'Find the official council ↗'),link('https://www.data.gov.uk/search?q='+encodeURIComponent(c.name+' councillor allowances'),'Find allowance records ↗'));localCard.append(localLinks);main.append(localCard);
 const reg=c.code.startsWith('E09')?{code:'London',name:'Greater London'}:geo?.regions?.[c.code];
 const regional=reg&&mayors?.rows?.[reg.code];
 if(reg){
  const card=node('article');card.className='representative-card';card.append(node('h3','Regional mayor · '+reg.name),node('strong',regional?.name||'No current mayor verified'),node('p',regional?.office||'Regional officeholder not loaded.'));
  const buttons=node('div');buttons.className='person-actions';
  if(regional?.source)buttons.append(link(regional.source,'Officeholder source ↗'));
  if(regional?.expenses)buttons.append(link(regional.expenses,regional.expenseLabel+' ↗'));
  else buttons.append(link('https://www.data.gov.uk/search?q='+encodeURIComponent(reg.name+' mayor expenses'),'Search official expenses ↗'));
  card.append(buttons);main.append(card);
 }
 out.append(main);
 const reps=representativeSeats(geo,roster,c.code);
 out.append(node('h3','Members of Parliament'+(reps.length?' ('+reps.length+')':'')));
 if(reps.length){
  const cards=grid();cards.className='representative-grid';
  for(const r of reps){
   const item=node('article');item.className='representative-card';item.append(node('strong',r.member?.name||'No current member matched'),node('p',r.seat));
   if(r.member){
    const y=roster.asOf?Number(roster.asOf.slice(0,4))-(Number(roster.asOf.slice(5,7))<4?1:0):null;
    const year=y?y+'-'+String(y+1).slice(-2):'';
    const actions=node('div');actions.className='person-actions';
    actions.append(link('mps.html?'+new URLSearchParams({mp:r.member.id,q:r.member.name,...(year?{year}:{})}),'MP expenses →'),link('ministerial.html?'+new URLSearchParams({mp:r.member.id,name:r.member.name}),'Ministerial records →'),link('https://members.parliament.uk/member/'+encodeURIComponent(r.member.id)+'/career','Parliament ↗'));item.append(actions);
   }
   cards.append(item);
  }
  if(reps.length>4){const more=node('details');more.className='record-extra';more.append(node('summary','See all '+reps.length+' constituencies and MP expenses'),cards);out.append(more)}else out.append(cards);
 }else out.append(node('p','No current constituency mapping available for this council code. Historical boundaries may differ.'),link('https://members.parliament.uk/FindYourMP','Find your current MP using Parliament ↗'));
 const source=node('p');source.className='muted council-source-row';
 if(geo)source.append(link(geo.wardSource,'ONS constituency boundaries · '+geo.wardAsOf),' · ');
 if(roster)source.append(link(roster.source,'Commons directory · '+roster.asOf),' · ');
 if(local)source.append(link(local.source,'Local councillor directory source'),' · ');
 if(regional)source.append('Mayoral officeholder checked '+mayors.reviewed+'. ');
 source.append('No missing expenses are treated as £0.');out.append(source);
}
async function open(code,name){
 if(!validCode(code))return;
 current={code,name};const result=directory[code];representatives(current);
 $('council-detail').hidden=false;$('council-name').textContent=name;
 const ys=$('council-year');ys.replaceChildren();
 const years=result?.years||[];for(const y of years)ys.append(new Option(y.replace('-','–'),y));
 if(!years.length)ys.append(new Option('No ingested years',''));
 if(years.includes(query.get('year')))ys.value=query.get('year');
 $('council-coverage').textContent=years.length?'PoundLens has '+years.length+' financial years of compatible service spending, from '+years.at(-1)+'. Earlier figures may be available from the official sources.':'Pending ingest. No comparable figures are available here. This does not indicate zero spending.';
 const sources=$('council-sources');sources.replaceChildren(link(region[code[0]][1],region[code[0]][0]+(code[0]==='N'?' official council directory ↗':' official finance publications ↗')),link('https://www.gov.uk/find-local-council','Find the council website ↗'),link('https://www.data.gov.uk/search?q='+encodeURIComponent(name+' councillor allowances'),'Search published councillor allowances ↗'),link('https://www.data.gov.uk/search?q='+encodeURIComponent(name+' expenditure'),'Search published expenditure transactions ↗'));
 if(name.toLowerCase().includes('rochdale'))sources.append(link('https://www.data.gov.uk/dataset/31c14f68-550e-49c9-bbfe-c72e0c3d2b19/payments-to-councillors','Rochdale councillor payments (official historical files) ↗'));
 const update=()=>{const u=new URL(location.href);u.search='';u.searchParams.set('council',code);if(ys.value)u.searchParams.set('year',ys.value);history.replaceState({},'',u);figures()};
 ys.onchange=update;update();$('council-detail').scrollIntoView({block:'start'});
}
$('council-form').onsubmit=e=>{e.preventDefault();search()};
$('council-browse').onclick=()=>{$('council-search').value='';search()};
$('council-clear').onclick=()=>{$('council-search').value='';$('council-matches').replaceChildren();$('council-status').textContent='';$('council-detail').hidden=true;current=null;seq++;figSeq++;history.replaceState({},'',location.pathname)};
(async()=>{
 const ons=await fetchJSON('transparency/council-sources/authorities.json');sourceDirectory={...ons.authorities};
 try{directory=(await fetchJSON('data/councils/index.json')).councils}catch{
  const addYears=(year,snap)=>{for(const r of snap?.rows||[]){if(!validCode(r.ons))continue;const e=directory[r.ons]??={name:r.name,years:[]};if(!e.years.includes(year))e.years.push(year)}};
  try{const modern=await currentCouncilData();for(const [year,snap] of Object.entries(modern?.years||{}))addYears(year,snap)}catch{}
  try{const history=await fetchJSON('transparency/council-sources/index.json');await Promise.allSettled(Object.entries(history.years).filter(([,e])=>e.file).map(async ([year,e])=>addYears(year,await fetchJSON('transparency/council-sources/'+e.file))))}catch{}
  for(const e of Object.values(directory))e.years.sort().reverse();

 }
 for(const [id,d] of Object.entries(directory))sourceDirectory[id]??=d.name;
 const id=query.get('council');if(validCode(id)&&sourceDirectory[id])open(id,sourceDirectory[id]);
 else if(query.get('q')){$('council-search').value=query.get('q').slice(0,120);await search()}else $('council-status').textContent='Search '+Object.keys(sourceDirectory).length+' current and recorded historical council codes, or select Browse all councils.';
})().catch(()=>{$('council-status').textContent='Council directory unavailable. Postcode lookup remains available.'});
