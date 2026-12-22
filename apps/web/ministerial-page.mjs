import {spotlightCategory,spotlightCaveat} from './public-cost-review.mjs?v=2.2.2&ui=9';
import {archiveMatches,archiveCard,catalogue,parsedYears,yearRows,matches,sourceKey} from './historical-ministerial.mjs?v=2.2.2&ui=9';
import {ministerExplanation,ministerContextMarkup,supplementaryReporting} from './spending-context.mjs?v=2.2.2&ui=9';
import {yearOfDate} from './public-history.mjs?v=2.2.2&ui=9';
import {shareMarkup} from './share.mjs?v=2.2.2&ui=9';
import {donorPage} from './donor-model.mjs?v=2.2.2&ui=9';
import {people,sources,records,contexts,reviewedOn,memberUrl,ministerialUrl,filterRecords,totals,relevantContexts,relatedRecords,sameProvider,partyOf,breakdown,topicOf,govSearch,fundingEvidence,fundingMarkup,travelDeparture} from './ministerial-records.mjs?v=2.2.2&ui=9';
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const gbp=p=>new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'}).format(p/100);
const date=d=>d?new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(d+'T00:00:00Z')):'Not dated';
const link=(url,label)=>'<a href="'+esc(url)+'">'+esc(label)+'</a>';
const url=(params={},hash='')=>'ministerial.html?'+new URLSearchParams({...params})+hash;
const mpParty=(party,year='2026-27')=>'mps.html?'+new URLSearchParams({year,party})+'#explore';
const sourceLink=r=>link(sources[r.sourceId].url,'Official source · row '+r.row+' ↗');
const status=r=>({'format-review':'Source formatting issue','arithmetic-review':'Reported total does not reconcile',pending:'Cost pending',nil:'Nothing declared','not-applicable':'Not applicable'})[r.state]||'Official disclosure';
const amount=r=>r.state==='format-review'?'Approx. £'+r.approxPounds.toLocaleString('en-GB'):r.state==='arithmetic-review'?gbp(r.reportedTotal)+' (reported)':r.state==='pending'?'Not yet reported':r.state==='nil'?'Nothing declared':r.state==='not-applicable'?'N/A':gbp(r.total);
const params=new URLSearchParams(location.search);
const initialId=/^\d+$/.test(params.get('mp')||'')?params.get('mp'):'';
let linked=params.get('linked')==='1',member=initialId,fallbackName=(params.get('name')||'').slice(0,120),event=records.some(r=>r.event===params.get('event'))?params.get('event'):'',page=0;
let kind=['travel','hospitality','spotlight'].includes(params.get('type'))?params.get('type'):'';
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
 const evidence=fundingEvidence(r),departure=travelDeparture(r);
 const purpose='<span class="'+(empty?'status-tag':r.kind==='travel'?'money-tag public-funds':'money-tag hospitality-value')+'">'+esc(evidence.label)+'</span>';
 const detail=empty?'<p class="muted">The original table reports '+esc(status(r))+'. No amount is supplied; this is not evidence of zero spending elsewhere.</p>':r.kind==='travel'?
 '<p class="muted">Government’s stated purpose: '+esc(r.title)+'.</p><dl class="minister-facts"><div><dt>Travel costs</dt><dd>'+esc(r.state==='format-review'?amount(r):r.travel===null?'Not available':gbp(r.travel))+'</dd></div><div><dt>Associated costs</dt><dd>'+esc(r.associated!==null?gbp(r.associated):r.associatedStatus||'Not reported')+'</dd></div>'+
 (r.mode?'<div><dt>Transport</dt><dd>'+esc(r.mode==='G-GBNI'?'Government aircraft (G-GBNI)':r.mode)+'</dd></div>':'')+(r.officials!=null?'<div><dt>Officials recorded</dt><dd>'+esc(r.officials)+'</dd></div>':'')+(r.spouse?'<div><dt>Partner at public expense</dt><dd>'+esc(r.spouse)+'</dd></div>':'')+'</dl>'+
 (r.state==='format-review'?'<p class="warning">Both original amount cells say '+esc(r.rawTotal)+'. The approximate figure is not included in the published-value total.</p>':r.state==='arithmetic-review'?'<p class="warning">The reported total differs from the sum of the supplied components. It is displayed as reported, not corrected or included in the exact-value total.</p>':''):
 '<p><strong>Guest:</strong> '+esc(r.guest)+' · '+link(url({provider:r.provider}),'Other disclosures naming '+r.provider)+'</p>';
 return '<article class="minister-record pane" id="'+esc(r.id)+'"><div class="minister-record-top"><div>'+purpose+(topicOf(r)==='events'?'<span class="status-tag">Sport / culture / event</span>':'')+'<h3>'+esc(r.title)+'</h3><p>'+personLink(r)+' · '+esc(r.date?date(r.date)+(r.end&&r.end!==r.date?' – '+date(r.end):''):sources[r.sourceId].period)+'</p></div><div class="minister-amount"><strong>'+esc(amount(r))+'</strong><span>'+esc(evidence.amountLabel)+'</span><span>'+esc(status(r))+'</span></div></div>'+
 (n?.party?'<p class="record-affiliation">Recorded party: '+link(url({party:n.party}),n.party)+' · '+link(mpParty(n.party),'MP expenses by this affiliation')+' · '+link(donorPage({party:n.party}),'Party funding (separate register)')+'</p>':'')+
 (r.kind==='travel'&&!empty?'<div class="travel-route"><strong>Journey</strong><span>'+(departure&&!departure.assumed?'Departure: '+esc(departure.place)+' → ':'Departure: not stated · ')+'Destination: '+esc(r.destination||'Not specified')+'</span><span>Hotel city / nights: '+esc(r.hotelCity||'Not separately reported in reviewed table')+' · '+esc(r.nights??'Nights not stated')+'</span></div>':'')+(spotlightCategory(r)?'<p class="spotlight-note"><strong>Spending spotlight · '+esc(spotlightCategory(r))+'</strong><br>'+esc(spotlightCaveat)+'</p>':'')+fundingMarkup(r)+detail+ministerContextMarkup(ministerExplanation(r,sources[r.sourceId],n))+supplementaryReporting(r)+
 (related.length?'<details class="linked-event" open><summary>'+related.length+' related record'+(related.length!==1?'s':'')+' for the same documented event</summary><ul>'+related.map(other=>'<li>'+link(url({event:r.event},'#'+other.id),other.name+' — '+other.title)+' · '+esc(amount(other))+' · '+esc(fundingEvidence(other).amountLabel)+' · '+sourceLink(other)+'</li>').join('')+'</ul><p>Same event does not mean shared payment, private use, or misconduct.</p>'+link(url({event:r.event}),'View event records →')+'</details>':'')+
 (providers.length?'<details class="linked-event"><summary>'+providers.length+' other declaration'+(providers.length===1?'':'s')+' naming '+esc(r.provider)+'</summary><ul>'+providers.slice(0,6).map(other=>'<li>'+link(url({provider:r.provider},'#'+other.id),other.name+' · '+other.title)+' · '+esc(amount(other))+' · '+esc(fundingEvidence(other).amountLabel)+' · '+esc(date(other.date))+'</li>').join('')+'</ul><p>Same named provider only, not evidence of a contract, donation, financial link or inappropriate influence.</p>'+link(url({provider:r.provider}),'All records naming this provider →')+' · '+link('records.html?'+new URLSearchParams({view:'contracts',q:r.provider}),'Search contract notices (separate records)')+' · '+link(donorPage({q:r.provider}),'Search donor names (separate register)')+'</details>':'')+
 '<p>'+link('connections.html?'+new URLSearchParams({q:r.name,record:r.id}),'Find related records and donation timelines →')+'</p>'+
 '<div class="minister-record-footer">'+
 '<div class="minister-source"><span>'+link(url({department:sources[r.sourceId].department}),sources[r.sourceId].department)+' · '+esc(date(sources[r.sourceId].published))+'</span>'+sourceLink(r)+'</div>'+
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
 ['travel','Public spending · usable published travel totals',t.travelCount?gbp(t.travel):'Unavailable',t.travelCount+' trips with usable totals · '+excluded.length+' pending or unreconciled entries excluded'],
 ['hospitality','Hospitality received · declared value',t.hospitalityCount?gbp(t.hospitality):'Unavailable',t.hospitalityCount+' benefits received from named providers · separate from public spending']
 ].filter(([type])=>!kind||kind===type||kind==='spotlight'&&type==='travel').map(([,label,num,sub])=>'<div class="stat"><span>'+esc(label)+'</span><strong class="value">'+esc(num)+'</strong><span>'+esc(sub)+'</span></div>').join('');
 if(excluded.length){$('minister-stats').insertAdjacentHTML('beforeend','<button id="review-excluded" class="secondary small">Review '+excluded.length+' excluded entries →</button>');$('review-excluded').onclick=()=>{$('minister-status').value='review';page=0;render();$('disclosures').scrollIntoView({block:'start'})}}
 document.querySelectorAll('[data-quick]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.quick==='linked'?linked:b.dataset.quick===(kind||'all'))));
 const linkedButton=document.querySelector('[data-quick=linked]');if(linkedButton)linkedButton.textContent='Connected records ('+filterRecords({id:member,event,...f}).filter(r=>relatedRecords(r).length).length+')';
 $('spotlight-note').hidden=kind!=='spotlight';
 $('minister-count').textContent=kind==='spotlight'?rows.length+' reviewed public spending spotlight records.':kind?rows.length+(kind==='travel'?' public spending travel record':' hospitality declaration')+(rows.length===1?'':'s')+'. Reviewed tables only.':(rows.length-t.nil-t.notApplicable)+' trips and hospitality declarations · '+t.nil+' nothing declared · '+t.notApplicable+' not applicable. Reviewed tables only.';
 const anchorId=location.hash.slice(1);if(anchor){const i=rows.findIndex(r=>r.id===anchorId);if(i>=0)page=Math.floor(i/pageSize)}
 const pages=Math.max(1,Math.ceil(rows.length/pageSize));page=Math.min(page,pages-1);
 $('minister-results').innerHTML=rows.length?rows.slice(page*pageSize,(page+1)*pageSize).map(renderRecord).join(''):'<div class="pane empty">No matching reviewed records. Clear filters or search original government registers. Missing records are not zero.</div>';
 $('minister-page').textContent='Page '+(page+1)+' of '+pages;$('minister-prev').disabled=page===0;$('minister-next').disabled=page===pages-1;
 const q=f.query.trim().toLowerCase();
 const cs=(member?relevantContexts(member):contexts).filter(c=>(!f.year||yearOfDate(c.date)===f.year)&&(!event||c.event===event)&&(!q||[c.title,c.summary,...c.people.map(id=>people[id].name)].join(' ').toLowerCase().includes(q))&&(!f.party||c.people.some(id=>people[id]?.party===f.party)));
 $('minister-contexts').innerHTML=cs.map(renderContext).join('');$('related-context').hidden=!cs.length;
 const ss=Object.entries(sources),used=new Set(rows.map(r=>r.sourceId));const sourceMarkup=list=>[...new Set(list.map(([,s])=>s.department))].map(dept=>{const set=list.filter(([,s])=>s.department===dept);return '<details class="source-group"><summary>'+esc(dept)+' · '+set.length+' tables</summary>'+set.map(([,s])=>'<article><h3>'+esc(s.title)+'</h3><p>'+esc(s.rows)+' source rows · published '+esc(date(s.published))+'</p>'+link(s.url,'Original government table ↗')+'</article>').join('')+'</details>'}).join('');$('minister-sources').innerHTML=sourceMarkup(member?ss.filter(([id])=>used.has(id)):ss);$('all-minister-sources').hidden=!member;$('minister-other-sources').innerHTML=member?sourceMarkup(ss):'';
 renderBreakdown(rows);updateURL();scheduleHistorical();if(anchor&&anchorId)document.getElementById(anchorId)?.scrollIntoView();
}
const selectOptions=(id,options)=>{for(const [k,label] of options)$(id).append(new Option(label,k))};
const latest=new Date().getFullYear();
selectOptions('minister-year',[...new Set([...records.map(r=>r.year),...Array.from({length:latest-2009},(_,i)=>{const y=latest-i;return y+'-'+String(y+1).slice(-2)})])].sort().reverse().map(y=>[y,y.replace('-','–')]));
$('minister-person').value=member?name():fallbackName;
for(const [id,values] of [['department',Object.values(sources).map(s=>s.department)],['party',records.map(partyOf)],['provider',records.map(r=>r.provider).filter(Boolean)]])selectOptions('minister-'+id,[...new Set(values)].sort().map(v=>[v,v]));
for(const [param,id] of Object.entries(filters)){
 if(id==='kind')continue;
 const el=$('minister-'+id),v=(params.get(param)||'').slice(0,120);
 if(el.tagName==='INPUT'||[...el.options].some(o=>o.value===v))el.value=v;
 el.addEventListener(el.tagName==='INPUT'?'input':'change',()=>{page=0;render()});
}
$('minister-person').oninput=()=>{member='';fallbackName='';event='';page=0;render()};
$('minister-clear').onclick=()=>{archiveForced=false;member='';fallbackName='';event='';linked=false;kind='';page=0;$('minister-person').value='';for(const k of Object.values(filters))if(k!=='kind')$('minister-'+k).value=k==='sort'?'recent':'';render()};
$('minister-event-clear').onclick=()=>{event='';page=0;render()};
$('minister-group').onchange=()=>renderBreakdown(filterRecords({id:member,event,...getFilters()}).filter(r=>filterName(r)&&(!linked||relatedRecords(r).length>0)&&(kind!=='spotlight'||spotlightCategory(r))));
for(const [id,step] of [['minister-prev',-1],['minister-next',1]])$(id).onclick=()=>{page+=step;render();$('disclosures').scrollIntoView({block:'start'})};
$('reviewed-on').textContent=date(reviewedOn);$('minister-coverage').textContent=Object.keys(sources).length+' reviewed tables · '+records.length+' source rows · '+[...new Set(records.map(r=>r.year))].sort().join(', ')+'.';
document.querySelectorAll('[data-quick]').forEach(b=>b.onclick=()=>{
 const k=b.dataset.quick;
 if(k==='linked')linked=!linked;
 else {
  kind=['travel','hospitality','spotlight'].includes(k)?k:'';
 }
 page=0;render();window.trackPoundLensLookup?.('topic',k==='linked'?'connected':k==='travel'?'travel':k==='hospitality'?'hospitality':'ministers');
});
let timer,archiveSequence=0,archiveRows=[],archiveLimit=15,archiveForced=false;
const reviewedKeys=new Set(Object.values(sources).map(s=>sourceKey(s.url)));
function scheduleHistorical(){clearTimeout(timer);const n=++archiveSequence;timer=setTimeout(()=>searchHistorical(n),180)}
function showArchive(){const box=$('historical-minister-results');box.replaceChildren(...archiveRows.slice(0,archiveLimit).map(archiveCard));$('historical-minister-more').hidden=archiveRows.length<=archiveLimit}
async function searchHistorical(n){
 const status=$('historical-minister-status'),f={...getFilters(),name:typedName(),aliases:member&&(people[member]||fallbackName)?[...new Set([people[member]?.name,fallbackName,...records.filter(r=>r.personId===member).map(r=>r.name)].filter(Boolean))]:undefined,kind,event,linked};
 try{
  const index=await catalogue();if(n!==archiveSequence)return;
  const years=parsedYears(index),count=index.entries.filter(e=>e.dataset==='ministerial'&&e.status==='Parsed source rows').reduce((sum,e)=>sum+e.rows,0);
  if(!archiveForced&&!f.name&&!f.year&&!f.query&&!f.kind&&!f.department&&!f.provider&&!f.status){
   archiveRows=[];showArchive();status.textContent=count+' source rows indexed across '+(years.length?years.at(-1)+'–'+years[0]:'no parsed years')+'. Type a minister’s name, select a year, or search all historical records.';return
  }
  if(f.party||f.topic||f.event||f.linked){archiveRows=[];showArchive();status.textContent='Historical source rows do not establish party, reviewed topic or event links. Clear those filters to search the archive.';return}
  status.textContent='Searching historical government files…';archiveRows=[];showArchive();
  const ys=f.year?years.filter(y=>Number(y)===Number(f.year.slice(0,4))||Number(y)===Number(f.year.slice(0,4))+1):years;
  let failed=0;const all=[];
  for(let i=0;i<ys.length;i+=4){
   const sets=await Promise.allSettled(ys.slice(i,i+4).map(y=>yearRows(y,index)));if(n!==archiveSequence)return;
   for(const set of sets){if(set.status==='fulfilled'){all.push(...set.value.rows);failed+=set.value.failed}else failed++}
  }
  archiveRows=all.filter(x=>!reviewedKeys.has(sourceKey(x.e.url))&&archiveMatches(x,f));
  archiveRows.sort((a,b)=>(f.sort==='amount'?(b.r.amount??-1)-(a.r.amount??-1):0)||b.r.date.localeCompare(a.r.date));
  archiveLimit=15;showArchive();const suffix=failed?' '+failed+' source files or years failed to load.':'';
  status.textContent=(archiveRows.length?archiveRows.length+' historical matching records.':'No matching historical records in the available files. Missing records are not evidence of zero spending.')+suffix+' Reviewed tables appear separately below.';
 }catch{if(n===archiveSequence)status.textContent='Historical catalogue unavailable. Original sources remain available.'}
}
$('historical-minister-search').onclick=()=>{archiveForced=true;scheduleHistorical()};
$('historical-minister-more').onclick=()=>{archiveLimit+=15;showArchive()};
render({anchor:true});if(member)window.trackPoundLensLookup?.('minister',member);
