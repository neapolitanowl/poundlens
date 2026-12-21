import {types,donorPage,donorSource,filterDonors,donorTotals,cryptoContext,officialPartyName} from './donor-model.mjs?v=1.5.0';
import './support.mjs?v=1.5.0';
import {evidence,officialCaseUrl} from './evidence.mjs?v=1.5.0';
import {sharedCases,statements} from './editorial.mjs?v=1.5.0';
import {csv} from './model.mjs?v=1.5.0';
const $=id=>document.getElementById(id),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ext=(url,label)=>'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+' ↗</a>';
const pounds=n=>n==null?'Not available':new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP',maximumFractionDigits:0}).format(n);
const amount=(n,c)=>n==null?'Not published':new Intl.NumberFormat('en-GB',{style:'currency',currency:c}).format(n/100);
const authorityType=t=>({SD:'District council',SC:'County council',MD:'Metropolitan district',UA:'Unitary authority',London:'London borough / City',GLA:'Greater London Authority',Police:'Police authority',Fire:'Fire and rescue authority',Park:'National park authority',Waste:'Waste authority', 'Combined Authority':'Combined authority'}[t]||t);
const fmt=y=>y.replace('-','–');
const opt=(v,l)=>new Option(l,v);
let kind='departments',data,page=0,filtered=[],columns=[],rowsForCSV=[];
const cache=new Map();
async function json(n){if(!cache.has(n)){const r=await fetch('transparency/'+n+'.json?v=1.5.0');if(!r.ok)throw Error('Source snapshot unavailable');const d=await r.json();if(d.schema!==1)throw Error('Unexpected schema');cache.set(n,d)}return cache.get(n)}
const sources={
 departments:'Departmental totals use HM Treasury’s Total Managed Expenditure accounting framework. They include accounting changes, not just cash paid out. Other expenditure is separate; do not add these figures to the government functions or MPs’ expenses.',
 councils:'English local authorities only. Net revenue service spending after certain income offsets, not capital expenditure or all council spending. Compare authorities of the same type. Some authorities did not return data; missing is not zero. A negative figure may reflect net income.',
 contracts:'Published award notices with named suppliers, not proof of signed contracts, payments, wrongdoing or total procurement. Multiple awards can appear on one notice; notices may overlap across platforms. Values may be missing or in other currencies; do not add them together.',
 donations:'Political party donations and public funding accepted in the quarter are separate from amounts reported, which may include late reports, returns or aggregation. Donations do not establish influence or misconduct.',
 donors:'Cash donations, non-cash support, public funding and exempt trust records are shown separately. Party funding is not an MP’s personal income or expenditure. A named donor does not establish influence over a policy.',
 evidence:'Independently selected official findings, announcements, original statements, responses and PoundLens corrections. This archive is not exhaustive; absence is not evidence of innocence or wrongdoing. Never equate a notice with a finding.'
};
const parliamentParty={'Alliance - Alliance Party of Northern Ireland':'Alliance','Conservative and Unionist Party':'Conservative','Democratic Unionist Party - D.U.P.':'Democratic Unionist Party','Green Party':'Green Party','Labour Party':'Labour','Liberal Democrats':'Liberal Democrat','Plaid Cymru - The Party of Wales':'Plaid Cymru','Reform UK':'Reform UK','Restore Britain':'Restore Britain','Scottish National Party (SNP)':'Scottish National Party','SDLP (Social Democratic & Labour Party)':'Social Democratic & Labour Party','Sinn Féin':'Sinn Féin','Traditional Unionist Voice - TUV':'Traditional Unionist Voice','Ulster Unionist Party':'Ulster Unionist Party'};
const partyCostsLink=name=>Object.hasOwn(parliamentParty,name)?'<br><a href="mps.html?'+esc(new URLSearchParams({v:'1.5.0',party:parliamentParty[name]}))+'#parties">MP expenses by recorded affiliation →</a>':'';
const titles={departments:'Spending by department',councils:'Local authority spending',contracts:'Government contracts and suppliers',donations:'Political party funding totals',donors:'Who funds political parties?',evidence:'Official findings, statements and corrections'};
function tabOptions(){
 const year=$('records-year'),measure=$('records-measure'),party=$('records-party');year.replaceChildren();measure.replaceChildren();party.replaceChildren();$('records-party-label').hidden=kind!=='donors';
 if(kind==='departments'){data.years.slice().reverse().forEach(y=>year.append(opt(y,fmt(y))));measure.append(opt('all','All departments'),opt('other','Other expenditure'))}
 if(kind==='councils'){Object.keys(data.years).reverse().forEach(y=>year.append(opt(y,fmt(y))));data.labels.forEach((l,i)=>measure.append(opt(i,l)));measure.value='13'}
 if(kind==='contracts'){measure.append(opt('','Both official services'),...Object.keys(data.periods).map(s=>opt(s,s)))}
 if(kind==='donations'){measure.append(opt('donations','Donations accepted'),opt('publicFunds','Public funding accepted'),opt('reported','Total reported'),opt('accepted','Total accepted (as published)'))}
 if(kind==='donors'){
  const params=new URLSearchParams(location.search),selected=params.get('view')==='donors'?officialPartyName(params.get('party')):'';
  const parties=[...new Set(data.rows.map(r=>r.party))];if(selected&&!parties.includes(selected))parties.push(selected);
  party.append(opt('','All recipient parties'),...parties.sort().map(n=>opt(n,n)));party.value=selected;
  measure.append(opt('','All funding types'),...Object.entries(types).map(([v,l])=>opt(v,l)));
  const type=params.get('type');if(params.get('view')==='donors'&&Object.hasOwn(types,type))measure.value=type;
 }
 if(kind==='evidence'){measure.append(opt('','All records'),opt('finding','Official cases'),opt('statement','Statement comparisons'),opt('correction','Data corrections'))}
 $('records-year-label').hidden=!['departments','councils'].includes(kind);$('records-measure-label').hidden=false;
}
function sourceText(){
 if(kind==='departments')return 'Source: '+ext(data.source,'HM Treasury PESA table 1.11')+' · '+esc(data.edition)+' · outturn figures.';
 if(kind==='councils')return 'Source: '+ext(data.years[$('records-year').value].source,'MHCLG revenue outturn workbook')+' · '+data.years[$('records-year').value].rows.length+' individual records included. Published figures rounded to nearest pound.';
 if(kind==='contracts')return 'Coverage: '+Object.entries(data.periods).map(([s,p])=>esc(s)+' '+esc(p.from.slice(0,10))+' to '+esc(p.to.slice(0,10))+' (UTC API window; '+ext(p.query,'source query')+')').join(' · ')+'. '+ext('https://www.gov.uk/contracts-finder','Search the full official database')+' · '+ext('https://www.find-tender.service.gov.uk/','Find a Tender');
 if(kind==='donors')return 'Source: '+ext(data.source,'Electoral Commission register (exact search)')+' · Captured '+esc(data.captured)+'. '+esc(data.scope)+' The register and quarterly headline have different coverage; do not add the two. '+ext('https://www.electoralcommission.org.uk/political-registration-and-regulation/financial-reporting/donations-and-loans','Donation reporting guidance')+' · <a href="records.html?v=1.5.0&amp;view=donations">Official quarterly totals</a>.';
 if(kind==='donations')return 'Source: '+ext(data.source,'Electoral Commission quarterly release')+' · '+esc(data.quarter)+'. '+ext('https://search.electoralcommission.org.uk/English/Search/Donations','Search individual donors and donations')+'<p class="warning">'+esc(data.note)+'</p>';
 return 'Sources: '+ext('https://www.parliamentarycompliance.org.uk/our-investigations','IPSA Compliance Officer')+' · '+ext('https://committees.parliament.uk/committee/290/committee-on-standards/','Committee on Standards')+' · <a href="about.html?v=1.5.0#corrections">Corrections and responses</a>';
}
function render(){
 const q=$('records-search').value.trim().toLowerCase(),y=$('records-year').value,m=$('records-measure').value,match=s=>q.split(/\s+/).every(t=>s.toLowerCase().includes(t));let items=[];
 $('records-source').innerHTML=sourceText();$('records-context').textContent=sources[kind];$('record-summary').innerHTML='';$('donor-context').hidden=true;$('donor-context').replaceChildren();
 if(kind==='departments'){
  const i=data.years.indexOf(y),set=m==='other'?data.other:data.rows;
  $('record-summary').innerHTML='<div class="stats gov-stats">'+[['Departmental expenditure',data.departmentTotal[i]],['Other expenditure',data.otherTotal[i]],['Total managed expenditure',data.total[i]]].map(([l,v])=>'<div class="stat"><span>'+l+'</span><strong class="value">'+pounds(v*1e6)+'</strong></div>').join('')+'</div>';
  columns=['Department / accounting group','Outturn'];items=set.filter(r=>match(r.name)).map(r=>({v:r.values[i],cells:[esc(r.name),pounds(r.values[i]*1e6)],csv:[r.name,r.values[i]*1e6,y,data.source]}));
 }else if(kind==='councils'){
  const set=data.years[y].rows,i=Number(m);columns=['Local authority','Authority classification','Net expenditure','Certified return'];
  items=set.filter(r=>match(r.name+' '+authorityType(r.type)+' '+r.ons)).map(r=>({v:r.values[i],cells:[esc(r.name),esc(authorityType(r.type)),pounds(r.values[i]),r.certification==='Y'?'Yes':r.certification==='N'?'No':'Not stated'],csv:[r.name,authorityType(r.type),r.values[i],r.certification,r.ons,y,data.labels[i],data.years[y].source]}));
 }else if(kind==='contracts'){
  columns=['Award notice / buyer','Recipient(s)','Reported award value','Notice date / status'];
  items=data.rows.filter(r=>(!m||r.source===m)&&match([r.title,r.buyer,...r.suppliers,r.ocid].join(' '))).map(r=>({v:r.noticeDate,cells:[ext(r.url,r.title)+'<span class="member-seat">'+esc(r.buyer)+' · '+esc(r.source)+'</span>',r.suppliers.map(esc).join('<br>'),amount(r.amount,r.currency),esc(r.noticeDate)+'<span class="member-seat">'+esc(r.status)+'</span>'],csv:[r.title,r.buyer,r.suppliers.join('; '),r.amount,r.currency,r.noticeDate,r.status,r.url]}));
 }else if(kind==='donations'){
  columns=['Party','Donations accepted','Public funding','Total reported','Total accepted'];
  items=data.rows.filter(r=>match(r.name)).map(r=>({v:r[m],cells:[esc(r.name)+'<br><a href="'+esc(donorPage({party:r.name}))+'">Named donors →</a>'+partyCostsLink(r.name),pounds(r.donations),pounds(r.publicFunds),pounds(r.reported),pounds(r.accepted)],csv:[r.name,r.donations,r.publicFunds,r.reported,r.accepted,data.quarter,data.source]}));
  $('record-summary').innerHTML='<div class="stats gov-stats">'+[['Donations accepted',data.total.donations],['Public funds accepted',data.total.publicFunds],['Official total accepted',data.total.accepted]].map(([l,v])=>'<div class="stat"><span>'+l+'</span><strong class="value">'+pounds(v)+'</strong></div>').join('')+'</div>';
 }else if(kind==='donors'){
  const party=$('records-party').value,matching=filterDonors(data.rows,{query:q,party,type:m}),t=donorTotals(matching);
  const cashNote={'Cash':'Money reported as cash to the party','Non Cash':'Declared value of goods or services, not cash','Public Funds':'Public money; not a private donation','Exempt Trust':'Separate legal reporting category'};
  $('record-summary').innerHTML='<div class="stats">'+Object.entries(types).map(([k,l])=>'<div class="stat"><span>'+esc(l)+'</span><strong class="value">'+amount(t[k].pence,'GBP')+'</strong><span>'+t[k].count+' matching records · '+esc(cashNote[k])+'</span></div>').join('')+'</div><p class="context-note">Q3 2026 · '+data.rows.length+' source records in this snapshot. Amounts above reflect the filters. Smaller or unreported donations may not appear. <a href="records.html?v=1.5.0&amp;view=donations">View official quarterly party totals</a>.</p>';
  columns=['Donor / funding source','Recipient party / unit','Reported amount or value','Funding type','Accepted / received','Official record'];
  items=matching.map(r=>({v:r.amount,cells:['<a href="'+esc(donorPage({q:r.donor}))+'">'+esc(r.donor)+'</a><span class="member-seat">'+esc(r.donorStatus)+'</span>','<a href="'+esc(donorPage({party:r.party}))+'">'+esc(r.party)+'</a><span class="member-seat">'+esc(r.unit)+'</span>'+partyCostsLink(r.party),amount(r.amount,'GBP'),esc(types[r.type])+'<span class="member-seat">'+esc(cashNote[r.type])+'</span>',esc(r.accepted)+(r.accepted<'2026-07-01'?'<span class="member-seat">Date as published; outside search window</span>':'')+'<span class="member-seat">Received: '+esc(r.received||'Not published')+'</span>',ext(donorSource(r.reference),r.reference)],csv:[r.donor,r.donorStatus,r.party,r.unit,r.type,r.amount,r.accepted,r.received,r.reference,donorSource(r.reference),data.quarter]}));
  if((!party||party===cryptoContext.party)&&(!q||matching.some(r=>cryptoContext.references.includes(r.reference)))&&(!m||m==='Cash')){
   const c=$('donor-context');c.hidden=false;c.innerHTML='<h2>Documented timeline: political funding and digital assets</h2><p><strong>25 September 2025:</strong> Nigel Farage and Richard Tice attended a meeting with the Bank of England Governor. Digital assets and UK regulation were discussed. '+ext(cryptoContext.minutes,'Official meeting record')+' (published 18 December 2026).</p><p><strong>July 2026:</strong> The Electoral Commission lists two £36 million cash donations to Reform UK central party from '+ext(donorSource('C0844195'),'Ben Delo')+' and '+ext(donorSource('C0844196'),'Christopher Harborne')+'. The records identify cash donations, not transfers of cryptocurrency. '+ext(cryptoContext.reporting,'Associated Press reporting on their cryptocurrency industry connections')+'.</p><p>The meeting predates these two donations. The records do not show that a donation purchased a policy, that money was paid to an MP personally, or that a rule was broken.</p><p>'+cryptoContext.members.map(p=>'<a href="mps.html?v=1.5.0&amp;year=2025-26&amp;mp='+esc(p.id)+'">'+esc(p.name)+' — MP record</a>').join(' · ')+' · <a href="'+esc(donorPage({party:cryptoContext.party}))+'">All Reform UK records</a></p>';
  }
  history.replaceState({},'',donorPage({party,q:$('records-search').value.trim(),type:m})+location.hash);
 }else{
  const names={1409:'Gregory Campbell',4783:'Kate Osborne',4747:'Tahir Ali',4131:'Jim Shannon',4485:'Johnny Mercer',4388:'Phil Boswell',4059:'Simon Danczuk',1171:'Liam Byrne',3926:'Paul Maynard'};
  const entries=[...Object.entries(evidence).flatMap(([id,cases])=>cases.map(c=>({type:'finding',date:c.date,title:names[id]+' — '+c.status,summary:c.summary,source:officialCaseUrl(c.path)}))),...sharedCases.map(c=>({type:'finding',date:c.date,title:c.title,summary:c.summary,source:c.source,people:c.people})),...statements.map(s=>({type:'statement',date:s.recordDate,title:s.title,summary:s.record+' '+s.context,source:s.recordSource,quote:s.quote,statementSource:s.statementSource})),...data.changes.map(c=>({type:'correction',date:data.date,title:'PESA '+c.year+' — '+c.series,summary:'Corrected '+pounds(c.before*1e8)+' to '+pounds(c.after*1e8)+' after checking the official spreadsheet. Previously flagged breakdown restored.',source:data.source}))];
  filtered=entries.filter(r=>(!m||r.type===m)&&match(r.title+' '+r.summary+' '+(r.people||[]).map(p=>p.name).join(' '))).sort((a,b)=>b.date.localeCompare(a.date));
  $('records-count').textContent=filtered.length+' reviewed records';$('records-table').innerHTML='<div class="record-list archive-records">'+filtered.map(r=>'<article><span class="muted">'+esc(r.date)+' · '+esc(r.type==='finding'?'Official publication':r.type==='statement'?'Statement comparison':'Correction')+'</span><h3>'+esc(r.title)+'</h3>'+(r.quote?'<blockquote>'+esc(r.quote)+'</blockquote><p>'+ext(r.statementSource,'Original statement')+'</p>':'')+'<p>'+esc(r.summary)+'</p><p>'+ext(r.source,'Read official source')+'</p>'+(r.people?'<ul>'+r.people.map(p=>'<li><a href="mps.html?v=1.5.0&amp;year='+encodeURIComponent(p.year)+'&amp;mp='+encodeURIComponent(p.id)+'">'+esc(p.name)+'</a> — '+esc(p.role)+'</li>').join('')+'</ul>':'')+'</article>').join('')+'</div>'+(filtered.length?'':'<p class="empty">No matching reviewed records.</p>');$('records-pagination').hidden=true;$('records-download').hidden=true;return;
 }
 items.sort((a,b)=>kind==='donations'&&m==='accepted'?a.csv[0].localeCompare(b.csv[0]):typeof a.v==='string'?b.v.localeCompare(a.v):(b.v??-Infinity)-(a.v??-Infinity));
 filtered=items;rowsForCSV=items.map(r=>r.csv);const pages=Math.max(1,Math.ceil(items.length/25));page=Math.max(0,Math.min(page,pages-1));
 $('records-count').textContent=items.length+' matching records';$('records-table').innerHTML='<div class="table-scroll"><table><thead><tr>'+columns.map(c=>'<th scope="col">'+esc(c)+'</th>').join('')+'</tr></thead><tbody>'+items.slice(page*25,page*25+25).map(r=>'<tr>'+r.cells.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'+(items.length?'':'<p class="empty">No matching records.</p>');$('records-pagination').hidden=false;$('records-download').hidden=false;$('records-page').textContent='Page '+(page+1)+' of '+pages;$('records-prev').disabled=page===0;$('records-next').disabled=page===pages-1;
}
async function select(k){
 if(!Object.hasOwn(titles,k))k='departments';kind=k;data=null;page=0;$('records-heading').textContent=titles[k];$('records-table').textContent='Loading source snapshot…';
 document.querySelectorAll('[data-kind]').forEach(b=>{b.classList.toggle('active',b.dataset.kind===k);b.setAttribute('aria-pressed',String(b.dataset.kind===k))});
 try{const d=await json(k==='evidence'?'corrections':k);if(kind!==k)return;data=d;tabOptions();render();if(k!=='donors')history.replaceState({},'',new URL('?'+new URLSearchParams({v:'1.5.0',view:k,q:$('records-search').value}),location.href))}catch(e){$('records-table').textContent='Data could not be loaded. Please reload and try again.'}
}
document.querySelectorAll('[data-kind]').forEach(b=>b.onclick=()=>select(b.dataset.kind));
['records-search','records-year','records-measure','records-party'].forEach(id=>$(id).addEventListener(id==='records-search'?'input':'change',()=>{if(data){page=0;render()}}));
$('records-prev').onclick=()=>{page--;render()};$('records-next').onclick=()=>{page++;render()};
$('records-download').onclick=()=>{const headers={departments:['department','outturn_gbp','financial_year','source_url'],councils:['authority','type','net_expenditure_gbp','certified','ons_code','financial_year','measure','source_url'],contracts:['title','buyer','suppliers','amount_minor_units','currency','notice_date','status','source_url'],donations:['party','donations_gbp','public_funds_gbp','reported_gbp','accepted_as_published_gbp','quarter','source_url'],donors:['donor','donor_status','recipient_party','unit','funding_type','amount_pence','accepted','received','reference','source_url','quarter']}[kind];if(!headers)return;const url=URL.createObjectURL(new Blob([csv([headers,...rowsForCSV])],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='poundlens-'+kind+'-'+($('records-year').value||'snapshot')+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
const initial=new URLSearchParams(location.search);$('records-search').value=(initial.get('q')||'').slice(0,120);select(initial.get('view')||'departments');
