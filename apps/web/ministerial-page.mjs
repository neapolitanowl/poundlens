import {people,sources,records,contexts,reviewedOn,memberUrl,ministerialUrl,filterRecords,totals,relevantContexts,relatedRecords,govSearch} from './ministerial-records.mjs?v=1.4.0';
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const gbp=p=>new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'}).format(p/100);
const date=d=>d?new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(d+'T00:00:00Z')):'Not dated';
const link=(url,label)=>'<a href="'+esc(url)+'">'+esc(label)+'</a>';
const sourceLink=r=>link(sources[r.sourceId].url,'Original official table · row '+r.row+' ↗');
const status=r=>r.state==='format-review'?'Source formatting issue':r.state==='pending'?'Cost pending':r.state==='nil'?'Nil return':'Official disclosure';
const amount=r=>r.state==='format-review'?'Approx. £'+r.approxPounds.toLocaleString('en-GB'):r.state==='pending'?'Not yet reported':r.state==='nil'?'Nil return':gbp(r.total);
const selectOption=(value,name)=>new Option(name,value);
const params=new URLSearchParams(location.search);
const initialId=/^\d+$/.test(params.get('mp')||'')?params.get('mp'):'';
let member=initialId, fallbackName=(params.get('name')||'').slice(0,120);
let event=records.some(r=>r.event===params.get('event'))?params.get('event'):'';
const name=()=>people[member]?.name||fallbackName||'Selected Parliament member';
function updateURL(){
 const url=new URL(location.href);
 for(const k of ['mp','name','q','type','department','event'])url.searchParams.delete(k);
 url.searchParams.set('v','1.4.0');
 if(member){url.searchParams.set('mp',member);if(!people[member]&&fallbackName)url.searchParams.set('name',fallbackName)}
 if($('minister-query').value.trim())url.searchParams.set('q',$('minister-query').value.trim().slice(0,120));
 if($('minister-kind').value)url.searchParams.set('type',$('minister-kind').value);
 if($('minister-department').value)url.searchParams.set('department',$('minister-department').value);
 if(event)url.searchParams.set('event',event);
 history.replaceState({},'',url);
}
function eventLink(r){const p=new URLSearchParams({v:'1.4.0',event:r.event});return link('ministerial.html?'+p,'See linked records for this event →')}
function renderRecord(r){
 const person=r.personId?link(ministerialUrl(r.personId),r.name):esc(r.name);
 const details=r.state==='nil'?'<p class="muted">The publisher recorded “Nil Return” for this period. This does not establish lifetime spending or absence of other records.</p>':r.kind==='travel'?
 '<dl class="minister-facts"><div><dt>Travel</dt><dd>'+esc(r.state==='format-review'?amount(r):r.travel===null?'Pending':gbp(r.travel))+'</dd></div><div><dt>Associated costs</dt><dd>'+esc(r.associated!==null?gbp(r.associated):r.associatedStatus||'Not reported')+'</dd></div>'+
 (r.mode?'<div><dt>Transport</dt><dd>'+esc(r.mode)+'</dd></div>':'')+(r.officials!=null?'<div><dt>Accompanying officials (non-scheduled flight)</dt><dd>'+esc(r.officials)+'</dd></div>':'')+(r.spouse?'<div><dt>Partner at public expense</dt><dd>'+esc(r.spouse)+'</dd></div>':'')+'</dl>'+
 (r.state==='format-review'?'<p class="warning">The original travel and total cells both read '+esc(r.rawTotal)+'. The approximate figure is displayed for context only; the malformed amount is excluded from exact travel totals until corrected or independently confirmed.</p>':''):
 '<p><strong>Provided by:</strong> '+esc(r.provider)+' · Guest accompanied: '+esc(r.guest)+'</p><p class="muted">Estimated hospitality value declared by the department; not a taxpayer-funded purchase or cash paid to the minister.</p>';
 const related=relatedRecords(r);
 return '<article class="minister-record pane" id="'+esc(r.id)+'"><div class="minister-record-top"><div><span class="record-type">'+(r.kind==='travel'?'Government travel':'Third-party hospitality')+'</span><h3>'+esc(r.title)+'</h3><p>'+person+' · '+esc(r.date?date(r.date)+(r.end&&r.end!==r.date?' – '+date(r.end):''):sources[r.sourceId].period)+'</p></div><div class="minister-amount"><strong>'+esc(amount(r))+'</strong><span>'+esc(status(r))+'</span></div></div>'+
 (r.destination?'<p class="muted">'+esc(r.destination)+'</p>':'')+details+
 '<div class="minister-source"><span>'+esc(sources[r.sourceId].department)+' · Published '+esc(date(sources[r.sourceId].published))+'</span>'+sourceLink(r)+'</div>'+
 (related.length?'<details class="linked-event"><summary>'+related.length+' related record'+(related.length!==1?'s':'')+' for the same documented event</summary><ul>'+related.map(other=>'<li>'+esc(other.name)+' — '+esc(other.title)+' · '+esc(amount(other))+' · '+sourceLink(other)+(other.personId?' · '+link(ministerialUrl(other.personId),'Person’s records'):'')+'</li>').join('')+'</ul><p class="muted">The records share a documented event/date, not a finding of misconduct. Amounts represent different types of disclosure.</p>'+eventLink(r)+'</details>':'')+'</article>';
}
function renderContext(c){
 return '<article class="minister-context pane" id="'+esc(c.id)+'"><span class="record-type">'+(c.kind==='policy'?'Official policy announcement':'Media report · not official spending data')+'</span><h3>'+esc(c.title)+'</h3><p class="muted">'+esc(c.publisher)+' · '+esc(date(c.date))+'</p><p>'+esc(c.summary)+'</p>'+
 (c.response?'<p><strong>Reported department response:</strong> '+esc(c.response)+'</p>':'')+'<p><strong>Documented connection:</strong> '+esc(c.related)+'</p><p>'+c.people.map(id=>link(ministerialUrl(id),people[id].name)).join(' · ')+'</p><p>'+link(c.url,'Read the source ↗')+(c.relatedUrl?' · '+link(c.relatedUrl,'Original BBC report ↗'):'')+'</p></article>';
}
function render(){
 const q=$('minister-query').value.slice(0,120),kind=$('minister-kind').value,department=$('minister-department').value;
 const rows=filterRecords({id:member,query:q,kind,department,event});
 const t=totals(rows);
 $('minister-title').textContent=member?name()+': ministerial records':'Ministerial spending & hospitality';
 $('minister-intro').textContent=member?'Explore this person’s government travel, declared hospitality and reviewed related sources. These are separate from MP expenses.':'Search official ministerial travel and hospitality declarations and follow documented links to policy announcements and reporting.';
 $('minister-person-links').innerHTML=member?'<a class="secondary" href="'+esc(people[member]?.house==='Lords'?'https://members.parliament.uk/member/'+member+'/career':memberUrl(member,people[member]?.name||fallbackName))+'">'+(people[member]?.house==='Lords'?'Official Parliament profile':'MP expenses &amp; history')+' ↗</a> '+link(govSearch(name()),'Search further official disclosures ↗')+' · '+link(ministerialUrl(),'All ministers'):'';
 $('minister-event').hidden=!event;
 $('minister-stats').innerHTML=[
 ['Exact published travel costs',t.travelCount?gbp(t.travel):'Unavailable',t.travelCount+' exact-value trip'+(t.travelCount===1?'':'s')+(t.pending?' · '+t.pending+' pending':'')+(t.formatReview?' · '+t.formatReview+' format issue':'')],
 ['Declared hospitality value',t.hospitalityCount?gbp(t.hospitality):'Unavailable',t.hospitalityCount+' valued declaration'+(t.hospitalityCount===1?'':'s')+' · not public expenditure']
 ].map(([label,num,sub])=>'<div class="stat"><span>'+esc(label)+'</span><strong class="value">'+esc(num)+'</strong><span>'+esc(sub)+'</span></div>').join('');
 $('minister-count').textContent=rows.length+' matching source rows'+(t.nil?' · '+t.nil+' nil returns':'')+' · amounts cover only the loaded sources and selected filters.';
 $('minister-results').innerHTML=rows.length?rows.map(renderRecord).join(''):'<div class="pane empty">No matching reviewed records. This does not mean no spending or hospitality was recorded elsewhere. Try clearing filters or search the official government register.</div>';
 const ql=q.trim().toLowerCase();
 const contextRows=(member?relevantContexts(member):contexts).filter(c=>(!event||c.event===event)&&(!ql||[c.title,c.summary,...c.people.map(id=>people[id].name)].join(' ').toLowerCase().includes(ql)));
 $('minister-contexts').innerHTML=contextRows.length?contextRows.map(renderContext).join(''):'<p class="muted">No related reviewed contextual sources match this selection.</p>';
 updateURL();
}
for(const [id,p] of Object.entries(people).sort((a,b)=>a[1].name.localeCompare(b[1].name)))$('minister-person').append(selectOption(id,p.name));
if(member&&!people[member])$('minister-person').append(selectOption(member,name()));
$('minister-person').value=member;
for(const department of [...new Set(Object.values(sources).map(s=>s.department))])$('minister-department').append(selectOption(department,department));
$('minister-query').value=(params.get('q')||'').slice(0,120);
$('minister-kind').value=['travel','hospitality'].includes(params.get('type'))?params.get('type'):'';
if([...$('minister-department').options].some(o=>o.value===params.get('department')))$('minister-department').value=params.get('department');
$('minister-person').onchange=()=>{member=$('minister-person').value;fallbackName='';render()};
$('minister-query').oninput=render;
$('minister-kind').onchange=render;
$('minister-department').onchange=render;
$('minister-clear').onclick=()=>{member='';fallbackName='';event='';for(const id of ['minister-person','minister-query','minister-kind','minister-department'])$(id).value='';render()};
$('minister-event-clear').onclick=()=>{event='';render()};
$('minister-sources').innerHTML=Object.values(sources).map(s=>'<article><h3>'+esc(s.title)+'</h3><p>'+esc(s.rows)+' source rows · published '+esc(date(s.published))+'</p>'+link(s.url,'Original government table ↗')+(s.publication?' · '+link(s.publication,'Publication ↗'):'')+'</article>').join('');
$('reviewed-on').textContent=date(reviewedOn);
render();
