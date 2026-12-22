import {initReviewLinks} from './review-links.mjs?v=2.2.5&ui=11';
import {donorSource,donorPage} from './donor-model.mjs?v=2.2.5&ui=11';
import {records,sources,fundingEvidence,fundingMarkup,trailCaveat} from './ministerial-records.mjs?v=2.2.5&ui=11';
import {shareMarkup} from './share.mjs?v=2.2.5&ui=11';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=p=>new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'}).format(p/100);
const source=(url,label)=>'<a href="'+esc(url)+'" rel="noopener noreferrer">'+esc(label)+' ↗</a>';
async function init(){
 const response=await fetch('transparency/cross_references.json?v=2.2.5');if(!response.ok)throw Error('Connections unavailable');
 const d=await response.json();if(d.schema!==1)throw Error('Unsupported connection schema');
 const byId=new Map(records.map(r=>[r.id,r]));
 const stories=d.trails.map(t=>'<article class="pane trail-card" data-trail="'+(new Set(t.records.map(r=>r.kind)).size>1?'cross':'same')+'" id="'+esc(t.id)+'"><span class="record-type">Documented event · '+esc(t.date)+'</span><h2>'+esc(t.title)+'</h2><div class="trail-steps">'+t.records.map(r=>{
  const match=byId.get(r.id);
  const full=match&&match.kind===r.kind&&match.row===r.sourceRow&&sources[match.sourceId]?.url===r.source?match:null;
  // An unmatched snapshot row cannot establish the payment method.
  const evidence=full?fundingEvidence(full):{label:'Declaration · check source',amountLabel:'Reported amount'};
  return '<section><span>'+esc(evidence.label)+'</span><strong>'+esc(r.total!==null?money(r.total):r.approxPounds?'About £'+r.approxPounds.toLocaleString('en-GB'):'Exact amount unavailable')+'</strong><p class="amount-meaning">'+esc(evidence.amountLabel)+'</p><h3>'+esc(r.title)+'</h3><p>'+esc(r.name)+'</p>'+(full?fundingMarkup(full):'<p>Payment and provider details could not be matched to the reviewed record.</p>')+(r.state!=='published'?'<p class="warning">Source requires review; excluded from exact totals.</p>':'')+source(r.source,'Original table · row '+r.sourceRow)+'<p><a href="ministerial.html?event='+encodeURIComponent(t.id)+'#'+encodeURIComponent(r.id)+'">Open full declaration →</a></p></section>';
 }).join('')+'</div><p>'+esc(trailCaveat(t.records))+'</p><div class="topic-links">'+t.people.map(m=>'<a class="secondary small" href="ministerial.html?mp='+encodeURIComponent(m.id)+'">'+esc(m.name)+' →</a>').join('')+'</div>'+shareMarkup('connections.html#'+t.id,t.title+' · documented records')+'</article>');
 const timeline='<article class="pane trail-card" data-trail="cross" id="political-funding"><span class="record-type">Related policy chronology · no donor/event link established</span><h2>Political funding and digital assets</h2><div class="trail-steps"><section><span>25 September 2025 · meeting</span><h3>Digital assets discussed</h3><p>Nigel Farage and Richard Tice met the Bank of England Governor.</p>'+source(d.timeline.minutes,'Published meeting record')+'</section><section><span>July 2026 · declared donations</span><h3>'+money(d.timeline.donations.reduce((n,r)=>n+r.amount,0))+'</h3><p>Cash donations to the central party, not to MPs personally.</p>'+d.timeline.donations.map(r=>'<p><a href="'+esc(donorPage({q:r.donor}))+'">'+esc(r.donor)+'</a> · '+money(r.amount)+' · '+source(donorSource(r.reference),r.reference)+'</p>').join('')+'<a href="records.html?view=donors&amp;party=Reform+UK#donor-context">Open donor timeline →</a></section></div><p>The meeting predates the donations. The records do not establish that donations influenced policy, were cryptocurrency transfers, or were personal payments to MPs.</p>'+shareMarkup('connections.html#political-funding','Political funding and digital assets · documented chronology')+'</article>';
 document.getElementById('trails').innerHTML=stories.slice(0,1).join('')+timeline+stories.slice(1).join('');
 const filters=[...document.querySelectorAll('[data-trail-filter]')],cards=[...document.querySelectorAll('[data-trail]')],year=document.getElementById('trail-year');
 const years=new Map(d.trails.map(t=>[t.id,[String(t.date).slice(0,4)]]));years.set('political-funding',['2025','2026']);
 for(const y of [...new Set([...years.values()].flat())].filter(y=>/^\d{4}$/.test(y)).sort().reverse())year.append(new Option(y,y));
 let kind='all';const labels=new Map(filters.map(b=>[b,b.textContent]));
 function render(){const matches=c=>!year.value||years.get(c.id)?.includes(year.value);for(const b of filters){const key=b.dataset.trailFilter;b.textContent=labels.get(b)+' ('+cards.filter(c=>matches(c)&&(key==='all'||c.dataset.trail===key)).length+')';b.classList.toggle('active',key===kind);b.setAttribute('aria-pressed',String(key===kind))}for(const c of cards)c.hidden=!matches(c)||(kind!=='all'&&c.dataset.trail!==kind)}
 for(const b of filters)b.onclick=()=>{kind=b.dataset.trailFilter;render()};year.onchange=render;render();
 if(location.hash)document.getElementById(location.hash.slice(1))?.scrollIntoView();
}
init().catch(()=>{document.getElementById('trails').textContent='Connections could not be loaded. Try the official registers on Public records.'});

const reviewReady=initReviewLinks().catch(()=>{document.getElementById('name-match-status').textContent='Name-match index unavailable; the original registers remain accessible.'});

import {initSupplierLinks} from './supplier-links.mjs?v=2.2.5';
reviewReady.then(()=>initSupplierLinks()).catch(()=>{});
