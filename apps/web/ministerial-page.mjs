import {humanDate,plainField} from './reading-format.mjs';
import {spotlightCategory,spotlightCaveat} from './public-cost-review.mjs?v=2.2.5&ui=11';
import {archiveMatches,archiveCard,catalogue,parsedYears,yearRows,matches,sourceKey,dedupeArchiveRows,financialYear} from './historical-ministerial.mjs?v=2.2.5&ui=11';
import {ministerExplanation,ministerContextMarkup,supplementaryReporting,purposeBriefMarkup} from './spending-context.mjs?v=2.2.5&ui=11';
import {yearOfDate} from './public-history.mjs?v=2.2.5&ui=11';
import {shareMarkup} from './share.mjs?v=2.2.5&ui=11';
import {donorPage} from './donor-model.mjs?v=2.2.5&ui=11';
import {people,sources,records,contexts,reviewedOn,memberUrl,ministerialUrl,filterRecords,totals,relevantContexts,relatedRecords,sameProvider,partyOf,breakdown,topicOf,govSearch,fundingEvidence,fundingMarkup,travelDeparture} from './ministerial-records.mjs?v=2.2.5&ui=11';
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const gbp=p=>new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'}).format(p/100);
const date=d=>humanDate(d);
const link=(url,label)=>'<a href="'+esc(url)+'">'+esc(label)+'</a>';
const url=(params={},hash='')=>'ministerial.html?'+new URLSearchParams({...params})+hash;
const mpParty=(party,year='2026-27')=>'mps.html?'+new URLSearchParams({year,party})+'#explore';
const sourceLink=r=>link(sources[r.sourceId].url,'Official source · row '+r.row+' ↗');
const status=r=>({'format-review':'Source formatting issue','arithmetic-review':'Reported total does not reconcile',pending:'Cost pending',nil:'Nothing declared','not-applicable':'Not applicable'})[r.state]||'Official disclosure';
const amount=r=>r.state==='format-review'?'Approx. £'+r.approxPounds.toLocaleString('en-GB'):r.state==='arithmetic-review'?gbp(r.reportedTotal)+' (reported)':r.state==='pending'?'Not yet reported':r.state==='nil'?'Nothing declared':r.state==='not-applicable'?'N/A':gbp(r.total);
const params=new URLSearchParams(location.search);
const initialId=/^\d+$/.test(params.get('mp')||'')?params.get('mp'):'';
let linked=params.get('linked')==='1',member=initialId,fallbackName=(params.get('name')||'').slice(0,120),event=records.some(r=>r.event===params.get('event'))?params.get('event'):'',page=0;
let kind=['travel','hospitality','spotlight','gift','meeting'].includes(params.get('type'))?params.get('type'):'';
const pageSize=15;
const filters={q:'query',year:'year',type:'kind',department:'department',party:'party',provider:'provider',topic:'topic',status:'status',sort:'sort'};
const displayName=id=>{
 const p=people[id];if(!p)return '';const other=[...new Set(records.filter(r=>r.personId===id).map(r=>r.name))].find(n=>n!==p.name&&!/^(Baroness|Lord|Viscount|The Rt Hon)/i.test(n));
 return other&&/^(Baroness|Lord|Viscount)/i.test(p.name)?other+' ('+p.name+')':p.name;
};
const name=()=>displayName(member)||fallbackName||'Selected Parliament member';
const typedName=()=> $('minister-person').value.trim();
const filterName=r=>!typedName()||matches(typedName(),r.name+' '+(people[r.personId]?.name||''));
const getFilters=()=>Object.fromEntries(Object.values(filters).map(k=>[k,k==='kind'?(kind==='spotlight'?'travel':kind):$('minister-'+k).value]));
function updateURL(){
 const next=new URL(location.href);for(const k of ['mp','name','event',...Object.keys(filters)])next.searchParams.delete(k);next.searchParams.delete('linked');if(linked)next.searchParams.set('linked','1');
 next.searchParams.delete('v');if(member){next.searchParams.set('mp',member);if(!people[member]&&fallbackName)next.searchParams.set('name',fallbackName)}else if(typedName())next.searchParams.set('name',typedName());
 const f=getFilters();for(const [p,k] of Object.entries(filters))if(f[k]&&!(p==='sort'&&f[k]==='recent'))next.searchParams.set(p,(p==='type'&&kind==='spotlight'?'spotlight':f[k]).slice(0,120));
 if(event)next.searchParams.set('event',event);history.replaceState({},'',next);
}
function personLink(r){
 const p=people[r.personId];if(!p)return esc(r.name);
 return link(ministerialUrl(r.personId),r.name)+' · '+link(p.house==='Lords'?'https://members.parliament.uk/member/'+r.personId+'/career':memberUrl(r.personId,p.name,r.year),p.house==='Lords'?'Parliament profile':'MP expenses');
}
function renderRecord(r){
 const n=people[r.personId],related=relatedRecords(r),providers=sameProvider(r);
 const empty=['nil','not-applicable'].includes(r.state);
 const evidence=fundingEvidence(r),departure=travelDeparture(r),explanation=ministerExplanation(r,sources[r.sourceId],n);
 const purpose='<span class="'+(empty?'status-tag':r.kind==='travel'?'money-tag public-funds':'money-tag hospitality-value')+'">'+esc(evidence.label)+'</span>';
 const detail=empty?'<p class="muted">The original table reports '+esc(status(r))+'. No amount is supplied; this is not evidence of zero spending elsewhere.</p>':r.kind==='travel'?
 '<p class="muted">Government’s stated purpose: '+esc(r.title)+'.</p><dl class="minister-facts"><div><dt>Travel costs</dt><dd>'+esc(r.state==='format-review'?amount(r):r.travel===null?'Not available':gbp(r.travel))+'</dd></div><div><dt>Associated costs</dt><dd>'+esc(r.associated!==null?gbp(r.associated):plainField(r.associatedStatus))+'</dd></div>'+
 (r.mode?'<div><dt>Transport</dt><dd>'+esc(r.mode==='G-GBNI'?'Government aircraft (G-GBNI)':r.mode)+'</dd></div>':'')+(r.officials!=null?'<div><dt>Officials recorded</dt><dd>'+esc(plainField(r.officials,{officials:true}))+'</dd></div>':'')+(r.spouse?'<div><dt>Partner at public expense</dt><dd>'+esc(plainField(r.spouse))+'</dd></div>':'')+'</dl>'+
 (r.state==='format-review'?'<p class="warning">Both original amount cells say '+esc(r.rawTotal)+'. The approximate figure is not included in the published-value total.</p>':r.state==='arithmetic-review'?'<p class="warning">The reported total differs from the sum of the supplied components. It is displayed as reported, not corrected or included in the exact-value total.</p>':''):
 '<p><strong>Guest:</strong> '+esc(r.guest)+' · '+link(url({provider:r.provider}),'Other disclosures naming '+r.provider)+'</p>';
 return '<article class="minister-record pane compact-record" id="'+esc(r.id)+'"><div class="minister-record-top"><div>'+purpose+(topicOf(r)==='events'?'<span class="status-tag">Sport / culture / event</span>':'')+'<h3>'+esc(r.state==='nil'?'Nothing reported':r.title)+'</h3><p>'+personLink(r)+' · '+esc(r.date?date(r.date)+(r.end&&r.end!==r.date?' – '+date(r.end):''):sources[r.sourceId].period)+'</p></div><div class="minister-amount"><strong>'+esc(amount(r))+'</strong><span>'+esc(evidence.amountLabel)+'</span><span>'+esc(status(r))+'</span>'+(r.state==='arithmetic-review'&&[r.reportedTotal,r.travel,r.associated].every(Number.isSafeInteger)?'<span>Difference: '+esc(gbp(Math.abs(r.reportedTotal-r.travel-r.associated)))+'</span>':'')+'</div></div>'+
 (n?.party?'<p class="record-affiliation">Recorded party: '+link(url({party:n.party}),n.party)+' · '+link(mpParty(n.party),'MP expenses by this affiliation')+' · '+link(donorPage({party:n.party}),'Party funding (separate register)')+'</p>':'')+
 purposeBriefMarkup(r)+
 '<div class="record-quick-facts">'+(r.destination?'<div><span>Destination</span><strong>'+esc(r.destination)+'</strong></div>':'')+(r.mode?'<div><span>Transport</span><strong>'+esc(r.mode)+'</strong></div>':'')+(r.provider?'<div><span>Provider</span><strong>'+esc(r.provider)+'</strong></div>':'')+'<div><span>Reported by</span><strong>'+esc(sources[r.sourceId].department)+'</strong></div></div><p class="record-scope">'+esc(empty?'No amount supplied in this return.':r.kind==='travel'?'Reported government cost; not necessarily the full delegation cost.':'Declared benefit value; not confirmed public spending.')+'</p><p class="record-source-brief">'+sourceLink(r)+' · '+esc(date(sources[r.sourceId].published))+'</p>'+supplementaryReporting(r)+'<details class="record-extra"><summary>Details, original breakdown &amp; evidence</summary><div class="record-extra-body">'+ministerContextMarkup(explanation)+(r.kind==='travel'&&!empty?'<div class="travel-route"><strong>Journey</strong><span>'+(departure&&!departure.assumed?'Departure: '+esc(departure.place)+' → ':'Departure: not stated · ')+'Destination: '+esc(r.destination||'Not specified')+'</span><span>Hotel city / nights: '+esc(r.hotelCity||'Not separately reported in reviewed table')+' · '+esc(r.nights??'Nights not stated')+'</span></div>':'')+(spotlightCategory(r)?'<p class="spotlight-note"><strong>Spending spotlight · '+esc(spotlightCategory(r))+'</strong><br>'+esc(spotlightCaveat)+'</p>':'')+fundingMarkup(r)+detail+
 (related.length?'<details class="linked-event"><summary>'+related.length+' related record'+(related.length!==1?'s':'')+' for the same documented event</summary><ul>'+related.map(other=>'<li>'+link(url({event:r.event},'#'+other.id),other.name+' — '+other.title)+' · '+esc(amount(other))+' · '+esc(fundingEvidence(other).amountLabel)+' · '+sourceLink(other)+'</li>').join('')+'</ul><p>Same event does not mean shared payment, private use, or misconduct.</p>'+link(url({event:r.event}),'View event records →')+'</details>':'')+
 (providers.length?'<details class="linked-event"><summary>'+providers.length+' other declaration'+(providers.length===1?'':'s')+' naming '+esc(r.provider)+'</summary><ul>'+providers.slice(0,6).map(other=>'<li>'+link(url({provider:r.provider},'#'+other.id),other.name+' · '+other.title)+' · '+esc(amount(other))+' · '+esc(fundingEvidence(other).amountLabel)+' · '+esc(date(other.date))+'</li>').join('')+'</ul><p>Same named provider only, not evidence of a contract, donation, financial link or inappropriate influence.</p>'+link(url({provider:r.provider}),'All records naming this provider →')+' · '+link('records.html?'+new URLSearchParams({view:'contracts',q:r.provider}),'Search contract notices (separate records)')+' · '+link(donorPage({q:r.provider}),'Search donor names (separate register)')+'</details>':'')+
 (r.date?'<p>'+link(url({name:r.name,year:r.year,q:r.date}),'Check other declarations with this name and date →')+'</p>':'')+'<p>'+link('connections.html?'+new URLSearchParams({q:r.name,record:r.id}),'Find related records and donation timelines →')+'</p>'+
 '</div></details><div class="minister-record-footer">'+
 
 shareMarkup(url({mp:r.personId||'',event:r.event||''},'#'+r.id),r.name+' — '+r.title+' (official disclosure)',{slug:'ministerial/'+r.id,citation:r.name+' — '+amount(r)+' ('+(r.kind==='travel'?'Reported public travel cost':'Hospitality received from '+(r.provider||'provider not stated'))+': '+r.title+(r.destination?' · '+r.destination:'')+', '+(r.date||r.year)+'). Source: '+sources[r.sourceId].title+' · '+sources[r.sourceId].url+'. '+(r.kind==='hospitality'?'Declared value, not evidence of reimbursement.':'Reported cost may include accompanying officials.')})+'</div></article>';
}
function renderContext(c){
 return '<article class="minister-context pane" id="'+esc(c.id)+'"><span class="record-type">'+(c.kind==='policy'?'Official policy announcement':'Media report · not verified spending data')+'</span><h3>'+esc(c.title)+'</h3><p class="muted">'+esc(c.publisher)+' · '+esc(date(c.date))+'</p><p>'+esc(c.summary)+'</p>'+
 (c.response?'<p><strong>Reported response:</strong> '+esc(c.response)+'</p>':'')+'<p><strong>Documented connection:</strong> '+esc(c.related)+'</p><p>'+c.people.map(id=>link(ministerialUrl(id),people[id].name)).join(' · ')+'</p><p>'+link(c.url,'Read the source ↗')+(c.relatedUrl?' · '+link(c.relatedUrl,'Original BBC report ↗'):'')+'</p>'+shareMarkup(url({mp:c.people[0]||''},'#'+c.id),c.title)+'</article>';
}
function renderBreakdown(rows){
 const selector=$('minister-group'),showTravel=kind!=='hospitality',showHospitality=kind!=='travel'&&kind!=='spotlight';
 selector.querySelector('option[value="provider"]').disabled=!showHospitality;
 if(!showHospitality&&selector.value==='provider')selector.value='department';
 const group=selector.value;
 if(group==='provider')rows=rows.filter(r=>r.kind==='hospitality'&&r.provider);
 const getKey=group==='party'?partyOf:group==='person'?r=>r.personId||'source-only: '+r.name:group==='provider'?r=>r.provider:r=>sources[r.sourceId].department;
 const list=breakdown(rows,getKey);
 const lbl=k=>group==='person'?people[k]?.name??k:k;
 const href=k=>group==='person'?people[k]?ministerialUrl(k):null:url({[group]:k});
 $('minister-breakdown').innerHTML=list.length?'<div class="table-scroll"><table><thead><tr><th>Group</th><th>Rows</th>'+(showTravel?'<th class="numeric">Public travel costs</th>':'')+(showHospitality?'<th class="numeric">Value of benefits received</th>':'')+'<th>Needs review / pending</th></tr></thead><tbody>'+list.map(g=>'<tr><th scope="row">'+(href(g.label)?link(href(g.label),lbl(g.label)):esc(lbl(g.label)))+'</th><td>'+g.rows+'</td>'+(showTravel?'<td class="numeric">'+(g.travelCount?gbp(g.travel):'—')+'</td>':'')+(showHospitality?'<td class="numeric">'+(g.hospitalityCount?gbp(g.hospitality):'—')+'</td>':'')+'<td>'+(g.pending+g.formatReview+g.arithmeticReview)+'</td></tr>').join('')+'</tbody></table></div>':'<p>No matching records for this breakdown.</p>';
}
function render({anchor=false}={}){
 const statusControl=$('minister-status');
 for(const option of statusControl.options)if(['nil','not-applicable'].includes(option.value))option.disabled=!!kind;
 if(kind&&['nil','not-applicable'].includes(statusControl.value))statusControl.value='';
 const f=getFilters(),rows=filterRecords({id:member,event,...f}).filter(r=>filterName(r)&&(!linked||relatedRecords(r).length>0)&&(kind!=='spotlight'||spotlightCategory(r))),t=totals(rows);
 const excluded=rows.filter(r=>r.kind==='travel'&&['arithmetic-review','format-review','pending'].includes(r.state));
 $('minister-title').textContent=member?name()+': ministerial expenses':'Ministerial expenses';
 $('minister-intro').textContent=member?'Check this person’s government travel, hospitality received, policy and reporting. MP expenses are a separate source.':'See reported public travel costs, benefits received and who provided them. Search by person, party, provider or department.';
 $('minister-person-links').innerHTML=member?link(people[member]?.house==='Lords'?'https://members.parliament.uk/member/'+member+'/career':memberUrl(member,people[member]?.name||fallbackName),people[member]?.house==='Lords'?'Official Parliament profile ↗':'MP expenses & history →')+' · '+link(govSearch(name()),'Search further official disclosures ↗')+' · '+link(ministerialUrl(),'All ministers'):'';
 $('minister-event').hidden=!event;
 $('minister-stats').innerHTML=[
 ['travel','Checked tables · usable public travel totals',t.travelCount?gbp(t.travel):'Unavailable',t.travelCount+' trips with usable totals · '+excluded.length+' pending or unreconciled entries excluded'],
 ['hospitality','Checked tables · declared hospitality value',t.hospitalityCount?gbp(t.hospitality):'Unavailable',t.hospitalityCount+' benefits received from named providers · separate from public spending']
 ].filter(([type])=>!kind||kind===type||kind==='spotlight'&&type==='travel').map(([,label,num,sub])=>'<div class="stat"><span>'+esc(label)+'</span><strong class="value">'+esc(num)+'</strong><span>'+esc(sub)+'</span></div>').join('');
 if(excluded.length){$('minister-stats').insertAdjacentHTML('beforeend','<button id="review-excluded" class="secondary small">Review '+excluded.length+' excluded entries →</button>');$('review-excluded').onclick=()=>{$('minister-status').value='review';page=0;render();$('disclosures').scrollIntoView({block:'start'})}}
 document.querySelectorAll('[data-quick]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.quick==='linked'?linked:b.dataset.quick===(kind||'all'))));
 const linkedButton=document.querySelector('[data-quick=linked]');if(linkedButton)linkedButton.textContent='Connected records ('+filterRecords({id:member,event,...f}).filter(r=>relatedRecords(r).length).length+')';
 $('spotlight-note').hidden=kind!=='spotlight';
 reviewedRows=rows;archiveRows=[];paintCombined(anchor);
  const q=f.query.trim().toLowerCase();
 const cs=(member?relevantContexts(member):contexts).filter(c=>(!f.year||yearOfDate(c.date)===f.year)&&(!event||c.event===event)&&(!q||[c.title,c.summary,...c.people.map(id=>people[id].name)].join(' ').toLowerCase().includes(q))&&(!f.party||c.people.some(id=>people[id]?.party===f.party)));
 $('minister-contexts').innerHTML=cs.map(renderContext).join('');$('related-context').hidden=!cs.length;
 const ss=Object.entries(sources),used=new Set(rows.map(r=>r.sourceId));const sourceMarkup=list=>[...new Set(list.map(([,s])=>s.department))].map(dept=>{const set=list.filter(([,s])=>s.department===dept);return '<details class="source-group"><summary>'+esc(dept)+' · '+set.length+' tables</summary>'+set.map(([,s])=>'<article><h3>'+esc(s.title)+'</h3><p>'+esc(s.rows)+' source rows · published '+esc(date(s.published))+'</p>'+link(s.url,'Original government table ↗')+'</article>').join('')+'</details>'}).join('');$('minister-sources').innerHTML=sourceMarkup(member?ss.filter(([id])=>used.has(id)):ss);$('all-minister-sources').hidden=!member;$('minister-other-sources').innerHTML=member?sourceMarkup(ss):'';
 renderBreakdown(rows);updateURL();scheduleHistorical();
}
const selectOptions=(id,options)=>{for(const [k,label] of options)$(id).append(new Option(label,k))};
const latest=new Date().getFullYear();
selectOptions('minister-year',[...new Set([...records.map(r=>r.year),...Array.from({length:latest-2000},(_,i)=>{const y=latest-i;return y+'-'+String(y+1).slice(-2)})])].sort().reverse().map(y=>[y,y.replace('-','–')]));
$('minister-person').value=member?name():fallbackName;
if(!params.has('year')&&!location.hash&&!member&&!fallbackName&&!params.get('q'))$('minister-year').value=financialYear(new Date().toISOString().slice(0,10));
for(const [id,values] of [['department',Object.values(sources).map(s=>s.department)],['party',records.map(partyOf)],['provider',records.map(r=>r.provider).filter(Boolean)]])selectOptions('minister-'+id,[...new Set(values)].sort().map(v=>[v,v]));
for(const [param,id] of Object.entries(filters)){
 if(id==='kind')continue;
 const el=$('minister-'+id),v=(params.get(param)||'').slice(0,120);
 if(el.tagName==='INPUT'||[...el.options].some(o=>o.value===v))el.value=v;
 el.addEventListener(el.tagName==='INPUT'?'input':'change',()=>{page=0;render()});
}
$('minister-person').oninput=()=>{member='';fallbackName='';event='';page=0;render()};
$('minister-clear').onclick=()=>{member='';fallbackName='';event='';linked=false;kind='';page=0;$('minister-person').value='';for(const k of Object.values(filters))if(k!=='kind')$('minister-'+k).value=k==='sort'?'recent':'';render()};
$('minister-event-clear').onclick=()=>{event='';page=0;render()};
$('minister-group').onchange=()=>renderBreakdown(filterRecords({id:member,event,...getFilters()}).filter(r=>filterName(r)&&(!linked||relatedRecords(r).length>0)&&(kind!=='spotlight'||spotlightCategory(r))));
for(const [id,step] of [['minister-prev',-1],['minister-next',1]])$(id).onclick=()=>{page+=step;paintCombined();$('disclosures').scrollIntoView({block:'start'})};
$('reviewed-on').textContent=date(reviewedOn);$('minister-coverage').textContent=Object.keys(sources).length+' reviewed tables · '+records.length+' source rows · '+[...new Set(records.map(r=>r.year))].sort().join(', ')+'.';
document.querySelectorAll('[data-quick]').forEach(b=>b.onclick=()=>{
 const k=b.dataset.quick;
 if(k==='linked')linked=!linked;
 else {
  kind=['travel','hospitality','spotlight','gift','meeting'].includes(k)?k:'';
 }
 page=0;render();window.trackPoundLensLookup?.('topic',k==='linked'?'connected':k==='travel'?'travel':k==='hospitality'?'hospitality':'ministers');
});
let timer,archiveSequence=0,archiveRows=[],reviewedRows=[],archiveFailed=0,allArchiveRows=[],loadingArchive=false;
const reviewedKeys=new Set(Object.values(sources).map(s=>sourceKey(s.url)));
const openAnchor=()=>decodeURIComponent(location.hash.slice(1));
function paintCombined(anchor=false){
 const entries=[...reviewedRows.map(r=>({reviewed:true,r})),...archiveRows];
 const amt=x=>x.r.total??x.r.amount??x.r.reportedTotal??-1;
 const sort=$('minister-sort').value;
 entries.sort((a,b)=>(sort==='amount'?amt(b)-amt(a):sort==='public-first'?Number(b.r.kind==='travel')-Number(a.r.kind==='travel'):sort==='hospitality-first'?Number(b.r.kind==='hospitality')-Number(a.r.kind==='hospitality'):0)||String(b.r.date||'').localeCompare(a.r.date||''));
 const target=openAnchor();
 if(anchor&&target){const i=entries.findIndex(x=>x.r.id===target||x.editions?.some(e=>e.id===target));if(i>=0)page=Math.floor(i/pageSize)}
 const pages=Math.max(1,Math.ceil(entries.length/pageSize));page=Math.min(page,pages-1);
 const box=$('minister-results');
 box.replaceChildren();
 for(const x of entries.slice(page*pageSize,(page+1)*pageSize)){
  if(x.reviewed)box.insertAdjacentHTML('beforeend',renderRecord(x.r));else box.append(archiveCard(x));
 }
 if(!entries.length){box.textContent=loadingArchive?'Searching the selected period…':'No matching records in the loaded sources. Missing data is not zero.';if(!loadingArchive&&$('minister-year').value){const b=document.createElement('button');b.className='secondary';b.textContent='Search all available years';b.onclick=()=>{$('minister-year').value='';page=0;render()};box.append(b)}}
 $('minister-count').textContent=entries.length+' matching record'+(entries.length===1?'':'s')+(loadingArchive?' · checking additional tables…':'')+(archiveFailed?' · '+archiveFailed+' files or years failed to load':'')+'.';
 $('minister-page').textContent='Page '+(page+1)+' of '+pages;$('minister-prev').disabled=page===0;$('minister-next').disabled=page===pages-1;
 const f=getFilters(),base=filterRecords({id:member,event,...f,kind:''}).filter(filterName),num=base.filter(r=>spotlightCategory(r)).length+allArchiveRows.filter(x=>spotlightCategory(x.r)).length;
 const sb=document.querySelector('[data-quick=spotlight]');if(sb)sb.textContent='Spending Spotlight ('+num+')';
 if(anchor&&target){const el=document.getElementById(target)||document.getElementById(entries.find(x=>x.editions?.some(e=>e.id===target))?.r.id);el?.scrollIntoView({block:'start'})}
}
function scheduleHistorical(){clearTimeout(timer);loadingArchive=true;const n=++archiveSequence;timer=setTimeout(()=>searchHistorical(n),180)}
async function searchHistorical(n){
 const status=$('historical-minister-status'),f={...getFilters(),name:typedName(),aliases:/^(?:liz|elizabeth) truss$/i.test(typedName())?['Liz Truss','Elizabeth Truss']:member&&(people[member]||fallbackName)?[...new Set([people[member]?.name,fallbackName,...records.filter(r=>r.personId===member).map(r=>r.name)].filter(Boolean))]:undefined,kind,event,linked};
 status.textContent='Searching all loaded tables for the selected period…';
 try{
  const index=await catalogue();if(n!==archiveSequence)return;
  const years=parsedYears(index);
  // Include historical financial years discovered in official data, including pre-IPSA releases.
  for(const y of years){for(const fy of [financialYear(y+'-01-01'),financialYear(y+'-12-31')])if(![...$('minister-year').options].some(o=>o.value===fy))$('minister-year').append(new Option(fy.replace('-','–'),fy))}
  const ys=f.year?years.filter(y=>Number(y)===Number(f.year.slice(0,4))||Number(y)===Number(f.year.slice(0,4))+1):years;
  if(f.party||f.topic||f.event||f.linked){archiveRows=[];allArchiveRows=[];loadingArchive=false;status.textContent='Only records with verified party or documented event links match these filters. Clear them to search all source tables.';paintCombined(true);return}
  let failed=0;const all=[];
  for(let i=0;i<ys.length;i+=4){
   const sets=await Promise.allSettled(ys.slice(i,i+4).map(y=>yearRows(y,index)));if(n!==archiveSequence)return;
   for(const set of sets){if(set.status==='fulfilled'){all.push(...set.value.rows);failed+=set.value.failed}else failed++}
  }
  const candidates=dedupeArchiveRows(all.filter(x=>!reviewedKeys.has(sourceKey(x.e.url))));
  allArchiveRows=candidates.filter(x=>archiveMatches(x,{...f,kind:'',status:f.status}));
  archiveRows=candidates.filter(x=>archiveMatches(x,f));archiveFailed=failed;loadingArchive=false;
  status.textContent=failed?'Some source files could not be loaded. Missing data is not zero.':'All matching loaded sources are shown together. Amounts from different types of record are not combined; original source links remain available.';
  paintCombined(true);
 }catch{if(n===archiveSequence){loadingArchive=false;archiveFailed=1;status.textContent='Additional source tables are unavailable. Checked disclosures remain visible.';paintCombined(true)}}
}
render({anchor:true});if(member)window.trackPoundLensLookup?.('minister',member);

fetch('transparency/prime-ministers.json').then(r=>{if(!r.ok)throw Error('Appointment list unavailable');return r.json()}).then(d=>{
 const el=$('prime-minister-list');el.replaceChildren();
 for(const p of d.rows.filter(p=>p.start>='1997-01-01'||p.current)){
  const a=document.createElement('a');a.className='secondary';a.href=url({name:p.name});a.textContent=p.name+' · '+humanDate(p.start)+' – '+(p.current?'current':humanDate(p.end));el.append(a);
 }
}).catch(()=>{$('prime-minister-list').textContent='Appointment list unavailable; use the official history link.'});
