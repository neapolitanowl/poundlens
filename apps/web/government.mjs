import {spendingUnit,denominator,populationSource,householdSource} from './reader-model.mjs?v=2.2.5&ui=11';
import {realAmount} from './inflation.mjs?v=2.2.5&ui=11';
import {governmentRows,governmentTotal,billions} from './public-spending.mjs?v=2.2.5&ui=11';
import {csv} from './model.mjs?v=2.2.5&ui=11';
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmtYear=y=>y.replace('-','–');
const option=(value,label)=>new Option(label,value);
const descriptions={general:'Public administration, international services and debt interest.',defence:'National defence and military services.',order:'Police, courts, prisons and other public safety services.',economic:'Transport, business support, employment and economic development.',environment:'Waste management, pollution control and environmental protection.',housing:'Housing services and community development.',health:'Public health, hospitals and other health services.',culture:'Sport, recreation, cultural and religious services.',education:'Schools, further and higher education, and other education services.',social:'Pensions, benefits and other social protection.',eu:'Net EU-related transactions as recorded by the Treasury. Negative amounts can reflect receipts or accounting adjustments, not necessarily payments; see the source table.'};
let data,detail,matchCount=0;
const plainLabel=s=>/^social exclusion not elsewhere classified$/i.test(s)?'Low-income support and other social exclusion spending':/^survivors$/i.test(s)?'Bereavement & survivor benefits':s;
const roundedShare=n=>Math.abs(n)<.05?'0.0':n.toFixed(1);
const display=(units,year=$("gov-year").value)=>spendingUnit(units===null?null:units*100,year,$("gov-unit").value);
function render(){
 const year=$('gov-year').value,query=$('gov-query').value;
 const total=key=>governmentTotal(data,year,key),tes=total('tes'),tme=total('tme');
 $('gov-overview').innerHTML=[['Total government spending',tme,'Treasury total managed expenditure'],['Spending on public services',tes,'Treasury expenditure on services'],['Non-service accounting adjustments',total('adjustments'),'Different accounting treatment; not another spending programme']].map(([label,note,subtitle])=>'<div class="stat"><span>'+label+'</span><strong class="value">'+display(note)+'</strong><span>'+subtitle+'</span></div>').join('');
 const mode=$('gov-unit').value,di=detail?.years.indexOf(year)??-1,d=denominator(year,mode);
 $('gov-denominator').innerHTML=mode==='person'||mode==='household'?(d?'Illustrative average: '+d.toLocaleString('en-GB')+' '+(mode==='person'?'UK residents':'UK households')+' in '+year.slice(0,4)+'. Not your personal tax bill. <a href="'+(mode==='person'?populationSource:householdSource)+'">ONS source ↗</a>':'No matching population or household denominator is available for this year. Select totals.'):'Public spending · financial-year aggregate, not individual payments or payment dates. Amounts are rounded for display. Download exact published source figures.';
 const detailRows=di<0?[]:detail.rows.filter(r=>r.values[di]!==null&&(!query||query.toLowerCase().split(/\s+/).filter(Boolean).every(t=>(r.label+' '+plainLabel(r.label)).toLowerCase().includes(t))));
 const queryParents=new Set(detailRows.map(r=>r.parent));
 const rows=governmentRows(data,year,query).concat(query?governmentRows(data,year).filter(r=>!r.parent&&queryParents.has(r.id)&&!governmentRows(data,year,query).some(x=>x.id===r.id)):[]);
 matchCount=rows.length;document.querySelectorAll('[data-unit]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.unit===mode)));
 $('gov-count').textContent=fmtYear(year)+' · '+(data.qaNotes?.[year]?'category breakdown withheld pending review':rows.length+' matching categories and subcategories');
 const parents=rows.filter(r=>!r.parent);
 $('gov-rows').innerHTML=rows.length?'<div class="gov-bars">'+parents.map(r=>row(r,tes)+drill(r,year,di,detailRows,rows,tes,query)).join('')+rows.filter(r=>r.parent&&!parents.some(p=>p.id===r.parent)).map(r=>row(r,tes,true)).join('')+'</div>':(data.qaNotes?.[year]?'<p class="empty">Category figures for this year are withheld pending an independent source check. Official totals remain available.</p>':'<p class="empty">No matching spending category. Try health, education or transport.</p>');
 $('gov-reconcile').innerHTML='<strong>How the totals relate</strong><p>'+billions(tes)+' on services + '+billions(total('adjustments'))+' in accounting adjustments = '+billions(tme)+' total public spending (rounded). Subcategories are already included in their parent. Search results are not a new total.</p>';
 if(year==='2025-26')$('gov-reconcile').insertAdjacentHTML('beforeend','<p><strong>Day-to-day vs investment:</strong> £1,084.664bn current service spending and £142.984bn capital service spending (Table 5.3). Accounting adjustments bring those totals to £1,360.122bn. <a href="'+esc(detail?.source||data.tableUrl)+'">Treasury tables ↗</a></p>');
 if(data.qaNotes?.[year])$('gov-reconcile').append(Object.assign(document.createElement('p'),{className:'warning',textContent:data.qaNotes[year]}));
 renderHistory();
}
function row(r,tes,sub=false){const share=100*r.amount/tes;const parent=data.series.find(s=>s.id===r.parent);return '<article class="gov-row'+(sub?' gov-sub':'')+'"><div><h3>'+esc(r.label)+'</h3><p>'+esc(sub?'Included in '+parent.label:descriptions[r.id]||r.label)+'</p><div class="bartrack" aria-hidden="true"><div class="bar'+(r.amount<0?' signed':'')+'" style="width:'+Math.min(100,Math.abs(share))+'%"></div></div></div><div class="gov-amount"><strong>'+display(r.amount)+'</strong><span>'+roundedShare(share)+'% of service spending · '+roundedShare(100*r.amount/governmentTotal(data,$('gov-year').value,'tme'))+'p per £1 of total spending</span></div></article>'}
function drill(r,year,di,detailRows,rows,tes,query){
 const items=detailRows.filter(x=>x.parent===r.id);
 if(di<0||!items.length)return rows.filter(s=>s.parent===r.id).map(s=>row(s,tes,true)).join('');
 return '<details class="gov-drill"'+(query?' open':'')+'><summary>See '+items.length+' published spending breakdowns</summary><p class="muted">HM Treasury Table 5.2, £ million; included in the parent total. “Of which” rows overlap their parent and must not be added. <a href="'+esc(detail.source)+'">Source ↗</a></p>'+items.map(x=>'<div class="gov-detail-row'+(x.includedIn?' detail-child':'')+'"><span>'+esc((x.includedIn?'Of which: ':'')+plainLabel(x.label))+(plainLabel(x.label)!==x.label?'<small class="member-seat">Treasury category: '+esc(x.label)+'</small>':'')+'</span><strong>'+spendingUnit(x.values[di],year,$('gov-unit').value)+'</strong></div>').join('')+'</details>';
}
function renderHistory(){const s=data.series.find(r=>r.id===$('gov-trend').value);if(!s)return;const values=s.values.map((v,i)=>$('gov-real').checked?realAmount(v,data.years[i]):v);const max=Math.max(1,...values.map(Math.abs));$('gov-history').innerHTML=data.years.map((y,i)=>'<div class="timeline-row gov-timeline"><button type="button" data-gov-year="'+esc(y)+'">'+fmtYear(y)+'</button><div class="bartrack"><div class="bar'+(values[i]<0?' signed':'')+'" style="width:'+(data.qaNotes?.[y]&&s.parent!=='total'?0:Math.abs(values[i])/max*100)+'%"></div></div><strong>'+(data.qaNotes?.[y]&&s.parent!=='total'?'Under review':values[i]===null?'Unavailable':billions(values[i]))+'</strong></div>').join('')}
async function init(){
 const r=await fetch('government-data.json?v=2.2.5');if(!r.ok)throw Error('Government data could not be loaded');data=await r.json();try{const a=await fetch('transparency/government-detail.json?v=2.2.5');if(a.ok)detail=await a.json()}catch{}if(data.schema!==1)throw Error('Unknown data version');
 const params=new URLSearchParams(location.search);for(const y of [...data.years].reverse())$('gov-year').append(option(y,fmtYear(y)));$('gov-year').value=data.years.includes(params.get('year'))?params.get('year'):data.years.at(-1);
 $('gov-query').value=(params.get('q')||'').slice(0,120);
 for(const s of data.series)$('gov-trend').append(option(s.id,s.label));$('gov-trend').value='tme';
 for(const id of ['gov-year','gov-query','gov-unit'])$(id).addEventListener(id==='gov-query'?'input':'change',render);
 const submit=()=>{render();const msg=$('gov-search-status');msg.hidden=!!matchCount;msg.textContent=matchCount?'':'No matching spending category. Try another word or year.';if(matchCount)$('gov-count').scrollIntoView({block:'start',behavior:'smooth'});else $('gov-query').focus()};
 $('gov-submit').onclick=submit;$('gov-query').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();submit()}});$('gov-query').addEventListener('input',()=>{$('gov-search-status').hidden=true});document.querySelectorAll('[data-unit]').forEach(b=>b.onclick=()=>{$('gov-unit').value=b.dataset.unit;render()});
 $('gov-trend').onchange=renderHistory;$('gov-real').onchange=renderHistory;$('gov-reset').onclick=()=>{$('gov-query').value='';$('gov-search-status').hidden=true;render();$('gov-query').focus()};
 $('gov-history').onclick=e=>{const y=e.target.closest('[data-gov-year]');if(y){$('gov-year').value=y.dataset.govYear;render();$('gov-overview').scrollIntoView({block:'start'})}};
 $('gov-download').onclick=()=>{const y=$('gov-year').value;const rows=[['financial_year','category','parent','amount_gbp','source','edition','quality_note'],...data.series.map(s=>[y,s.label,s.parent||'',data.qaNotes?.[y]&&s.parent!=='total'?'':governmentTotal(data,y,s.id)*100000000,data.source,data.edition,data.qaNotes?.[y]&&s.parent!=='total'?'Under review':''])];if(!data.qaNotes?.[y]&&detail?.years.includes(y)){const i=detail.years.indexOf(y);for(const r of detail.rows)if(r.values[i]!==null)rows.push([y,r.label,r.includedIn||r.parent,r.values[i]*1000000,'HM Treasury PESA Table 5.2',data.edition,r.includedIn?'Of which; overlapping row':'Subfunction; included in parent'])}const url=URL.createObjectURL(new Blob([csv(rows)],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='poundlens-government-'+y+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};render();
}
init().catch(e=>{$('gov-error').hidden=false;$('gov-error').textContent=e.message});

