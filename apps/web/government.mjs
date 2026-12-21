import {ministerialTravel} from './ministerial.mjs?v=1.3.0';
import {realAmount} from './inflation.mjs?v=1.3.0';
import {governmentRows,governmentTotal,billions} from './public-spending.mjs?v=1.3.0';
import {csv} from './model.mjs?v=1.3.0';
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmtYear=y=>y.replace('-','–');
const option=(value,label)=>new Option(label,value);
const descriptions={general:'Public administration, international services and debt interest.',defence:'National defence and military services.',order:'Police, courts, prisons and other public safety services.',economic:'Transport, business support, employment and economic development.',environment:'Waste management, pollution control and environmental protection.',housing:'Housing services and community development.',health:'Public health, hospitals and other health services.',culture:'Sport, recreation, cultural and religious services.',education:'Schools, further and higher education, and other education services.',social:'Pensions, benefits and other social protection.',eu:'Published EU-related transactions, including signed adjustments.'};
let data;
function render(){
 const year=$('gov-year').value,query=$('gov-query').value;
 const total=key=>governmentTotal(data,year,key),tes=total('tes'),tme=total('tme');
 $('gov-overview').innerHTML=[['Total public spending',tme,'Total managed expenditure'],['Spending on services',tes,'Total expenditure on services'],['Accounting adjustments',total('adjustments'),'Difference in scope']].map(([label,note,subtitle])=>'<div class="stat"><span>'+label+'</span><strong class="value">'+billions(note)+'</strong><span>'+subtitle+'</span></div>').join('');
 const rows=governmentRows(data,year,query);
 $('gov-count').textContent=fmtYear(year)+' · '+(data.qaNotes?.[year]?'category breakdown withheld pending review':rows.length+' matching categories and subcategories');
 const parents=rows.filter(r=>!r.parent);
 $('gov-rows').innerHTML=rows.length?'<div class="gov-bars">'+parents.map(r=>row(r,tes)+rows.filter(s=>s.parent===r.id).map(s=>row(s,tes,true)).join('')).join('')+rows.filter(r=>r.parent&&!parents.some(p=>p.id===r.parent)).map(r=>row(r,tes,true)).join('')+'</div>':(data.qaNotes?.[year]?'<p class="empty">Category figures for this year are withheld pending an independent source check. Official totals remain available.</p>':'<p class="empty">No matching spending category. Try health, education or transport.</p>');
 $('gov-reconcile').innerHTML='<strong>How the totals relate</strong><p>'+billions(tes)+' on services + '+billions(total('adjustments'))+' in accounting adjustments = '+billions(tme)+' total public spending (rounded). Subcategories are already included in their parent. Search results are not a new total.</p>';
 if(data.qaNotes?.[year])$('gov-reconcile').append(Object.assign(document.createElement('p'),{className:'warning',textContent:data.qaNotes[year]}));
 renderHistory();
}
function row(r,tes,sub=false){const share=100*r.amount/tes;const parent=data.series.find(s=>s.id===r.parent);return '<article class="gov-row'+(sub?' gov-sub':'')+'"><div><h3>'+esc(r.label)+'</h3><p>'+esc(sub?'Included in '+parent.label:descriptions[r.id]||r.label)+'</p><div class="bartrack" aria-hidden="true"><div class="bar'+(r.amount<0?' signed':'')+'" style="width:'+Math.min(100,Math.abs(share))+'%"></div></div></div><div class="gov-amount"><strong>'+billions(r.amount)+'</strong><span>'+share.toFixed(1)+'% of service spending</span></div></article>'}
function renderHistory(){const s=data.series.find(r=>r.id===$('gov-trend').value);if(!s)return;const values=s.values.map((v,i)=>$('gov-real').checked?realAmount(v,data.years[i]):v);const max=Math.max(1,...values.map(Math.abs));$('gov-history').innerHTML=data.years.map((y,i)=>'<div class="timeline-row gov-timeline"><button type="button" data-gov-year="'+esc(y)+'">'+fmtYear(y)+'</button><div class="bartrack"><div class="bar'+(values[i]<0?' signed':'')+'" style="width:'+(data.qaNotes?.[y]&&s.parent!=='total'?0:Math.abs(values[i])/max*100)+'%"></div></div><strong>'+(data.qaNotes?.[y]&&s.parent!=='total'?'Under review':values[i]===null?'Unavailable':billions(values[i]))+'</strong></div>').join('')}
async function init(){
 const r=await fetch('government-data.json?v=1.3.0');if(!r.ok)throw Error('Government data could not be loaded');data=await r.json();if(data.schema!==1)throw Error('Unknown data version');
 const params=new URLSearchParams(location.search);for(const y of [...data.years].reverse())$('gov-year').append(option(y,fmtYear(y)));$('gov-year').value=data.years.includes(params.get('year'))?params.get('year'):data.years.at(-1);
 $('gov-query').value=(params.get('q')||'').slice(0,120);
 for(const s of data.series)$('gov-trend').append(option(s.id,s.label));$('gov-trend').value='tme';
 for(const id of ['gov-year','gov-query'])$(id).addEventListener(id==='gov-query'?'input':'change',render);
 $('gov-trend').onchange=renderHistory;$('gov-real').onchange=renderHistory;$('gov-reset').onclick=()=>{$('gov-query').value='';render()};
 $('gov-history').onclick=e=>{const y=e.target.closest('[data-gov-year]');if(y){$('gov-year').value=y.dataset.govYear;render();$('gov-overview').scrollIntoView({block:'start'})}};
 $('gov-download').onclick=()=>{const y=$('gov-year').value;const rows=[['financial_year','category','parent','amount_gbp','source','edition','quality_note'],...data.series.map(s=>[y,s.label,s.parent||'',data.qaNotes?.[y]&&s.parent!=='total'?'':governmentTotal(data,y,s.id)*100000000,data.source,data.edition,data.qaNotes?.[y]&&s.parent!=='total'?'Under review':''])];const url=URL.createObjectURL(new Blob([csv(rows)],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='poundlens-government-'+y+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};render();
}
init().catch(e=>{$('gov-error').hidden=false;$('gov-error').textContent=e.message});

// Render the independent ministerial return even if the PESA table cannot load.
function renderMinisterial(){
 const q=(document.getElementById('minister-search').value||'').trim().toLowerCase();
 const rows=ministerialTravel.filter(r=>[r.minister,r.destination,r.purpose].some(v=>v.toLowerCase().includes(q)));
 const format=v=>v===null?'Returns pending':new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'}).format(v/100);
 const e=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 document.getElementById('minister-count').textContent=rows.length+' published trips · '+rows.filter(r=>r.total===null).length+' with total costs pending';
 document.getElementById('minister-rows').innerHTML=rows.map(r=>'<tr><td><strong>'+e(r.minister)+'</strong><span class="member-seat">'+e(r.start)+' to '+e(r.end)+'</span><span class="member-seat">'+e(r.destination)+' · '+e(r.purpose)+'</span></td><td>'+format(r.travel)+'</td><td>'+(r.associated===null?e(r.associatedStatus):format(r.associated))+'</td><td><strong>'+format(r.total)+'</strong></td><td>'+r.officials+' officials · Partner at public expense: '+e(r.spouse)+'</td></tr>').join('')||'<tr><td colspan="5">No matching trips in this published return.</td></tr>';
}
document.getElementById('minister-search').addEventListener('input',renderMinisterial);
renderMinisterial();
