import './site-stats.mjs?v=2.2.4&ui=10';
import {types,donorTotals} from './donor-model.mjs?v=2.2.4&ui=10';
import {records,sources,people,totals,breakdown} from './ministerial-records.mjs?v=2.2.4&ui=10';
import {byParty} from './public-spending.mjs?v=2.2.4&ui=10';
import {money,number} from './model.mjs?v=2.2.4&ui=10';
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const href=(page,p={},hash='')=>page+'.html?'+new URLSearchParams({...p})+hash;
const a=(url,label)=>'<a href="'+esc(url)+'">'+esc(label)+'</a>';
const stat=(label,val,note)=>'<div class="stat"><span>'+esc(label)+'</span><strong class="value">'+esc(val)+'</strong><span>'+esc(note)+'</span></div>';
const sum=(xs,k)=>xs.reduce((n,x)=>n+(Number.isSafeInteger(x[k])?x[k]:0),0);
const get=async path=>{const r=await fetch(path+'?release=2.2.4',{cache:'no-cache'});if(!r.ok)throw Error(path+' unavailable');return r.json()};
function ministerStats(){
 const year=$('minister-stats-year').value;
 const rows=year?records.filter(r=>r.year===year):records;
 const t=totals(rows);
 $('minister-stats-coverage').innerHTML=stat('Source tables',number(new Set(rows.map(r=>r.sourceId)).size),year||'All reviewed years')+stat('Source rows',number(rows.length),'Includes nil and N/A')+stat('Reported travel entry sum',money(t.travel),t.travelCount+' reported trip totals')+stat('Benefits received · declared value',money(t.hospitality),t.hospitalityCount+' benefits received · separate from public travel');
 const groups=breakdown(rows,r=>sources[r.sourceId].department);
 $('minister-stats-table').innerHTML='<div class="table-scroll"><table><thead><tr><th>Department</th><th>Rows</th><th>Public travel</th><th>Benefits received · declared value</th><th>Review / pending</th></tr></thead><tbody>'+groups.map(g=>'<tr><th scope="row">'+a(href('ministerial',{department:g.label,year}),g.label)+'</th><td>'+g.rows+'</td><td class="numeric">'+(g.travelCount?money(g.travel):'—')+'</td><td class="numeric">'+(g.hospitalityCount?money(g.hospitality):'—')+'</td><td>'+(g.pending+g.formatReview+g.arithmeticReview)+'</td></tr>').join('')+'</tbody></table></div>';
}
async function init(){
 for(const year of [...new Set(records.map(r=>r.year))].sort().reverse())$('minister-stats-year').append(new Option(year.replace('-','–'),year));
 $('minister-stats-year').onchange=ministerStats;ministerStats();
 const [history,modern]=await Promise.all([get('archive/catalog.json'),get('data/index.json')]);
 const allSources=[...history.sources,...modern.sources];
 const summary=[...history.summary,...modern.years.map(year=>{
 const m=modern.members.filter(r=>r.year===year),hasAnnual=m.some(r=>Number.isSafeInteger(r.annualTotal));
 return {year,members:m.length,claimLines:sum(m,'lines'),claimPaid:sum(m,'paid'),annualTotal:hasAnnual?sum(m,'annualTotal'):null};
 })].sort((a,b)=>a.year.localeCompare(b.year));
 $('coverage-stats').innerHTML=stat('Financial years',number(summary.length),summary[0].year+' to '+summary.at(-1).year)+stat('Source rows',number(sum(allSources,'source_records')),'All IPSA source files')+stat('Published claim lines',number(sum(allSources.filter(s=>s.source_id.startsWith('business_costs_')),'source_records')),'Individual published rows')+stat('IPSA source files',number(allSources.length),'Historical and recent snapshots');
 const y=$('stats-year');
 for(const s of [...summary].reverse())y.append(new Option(s.year.replace('-','–'),s.year));
 y.value=modern.years.includes('2025-26')?'2025-26':summary.at(-1).year;
 function chart(){
  const key=$('stats-measure').value,monetary=['claimPaid','annualTotal'].includes(key),max=Math.max(1,...summary.map(s=>Math.abs(s[key]??0)));
  $('stats-years').innerHTML=summary.map(s=>'<div class="stat-chart-row">'+a(href('mps',{year:s.year},'#explore'),s.year.replace('-','–'))+'<div class="bartrack"><div class="bar" style="width:'+Math.abs(s[key]??0)/max*100+'%"></div></div><strong>'+esc(s[key]==null?'Unavailable':monetary?money(s[key]):number(s[key]))+(s.year==='2026-27'?' *':'')+'</strong></div>').join('');
 }
 let generation=0;
 async function representation(){
  const request=++generation,year=y.value;$('representation-table').textContent='Loading year…';$('representation-summary').replaceChildren();
  try{
   const m=modern.years.includes(year)?modern.members.filter(r=>r.year===year):(await get('archive/'+year+'/index.json')).members;if(request!==generation)return;
   const rows=byParty(m,'paid'),matched=m.filter(r=>['matched','reviewed_alias'].includes(r.identity)).length;
   $('representation-summary').innerHTML=stat('Member records',number(m.length),'Includes former / part-year MPs')+stat('Recorded party groups',number(rows.length),'Includes unknown / mixed groups')+stat('Matched identity records',number(matched),'Verified or reviewed alias');
   $('representation-table').innerHTML='<div class="table-scroll"><table><thead><tr><th>Party or record group</th><th>Member records</th><th>Records with payment figures</th><th>Published claim payments</th></tr></thead><tbody>'+rows.map(r=>'<tr><th scope="row">'+a(href('mps',{year,party:r.party,metric:'paid'},'#explore'),r.party)+'</th><td>'+r.records+'</td><td>'+r.available+'</td><td class="numeric">'+esc(money(r.total))+'</td></tr>').join('')+'</tbody></table></div>';
  }catch(e){if(request===generation)$('representation-table').textContent='This year could not be loaded. Try again.'}
 }
 $('stats-measure').onchange=chart;y.onchange=representation;chart();await representation();
}
init().catch(()=>{$('coverage-stats').textContent='IPSA source summary unavailable. Ministerial statistics are still available.'});

get('transparency/donors.json').then(d=>{$('donor-stats').innerHTML=Object.entries(donorTotals(d.rows)).map(([k,t])=>stat(types[k],money(t.pence),number(t.count)+' source entries')).join('')}).catch(()=>{$('donor-stats').textContent='Funding snapshot unavailable.'});


// Consenting-visitor aggregate by calendar year; no annual distinct-user sums.
get('transparency/site-traffic-history.json').then(d=>{
 if(d.schema!==1||!Array.isArray(d.days))throw Error('Invalid traffic history');
 const days=d.days.filter(r=>/^\d{4}-\d{2}-\d{2}$/.test(r.date)&&Number.isSafeInteger(r.pageViews)&&r.pageViews>=0&&Number.isSafeInteger(r.activeUsers)&&r.activeUsers>=10);
 if(!days.length)return;
 const sel=$('traffic-year');$('traffic-year-label').hidden=false;
 for(const year of [...new Set(days.map(r=>r.date.slice(0,4)))].sort().reverse())sel.append(new Option(year,year));
 const render=()=>{
  const rows=days.filter(r=>r.date.startsWith(sel.value+'-')).sort((a,b)=>b.date.localeCompare(a.date));
  $('traffic-history').innerHTML='<p>'+esc(number(rows.length))+' reported days · '+esc(number(sum(rows,'pageViews')))+' page views on those days</p><div class="table-scroll"><table><thead><tr><th>Date</th><th>Page views</th><th>Daily active users</th></tr></thead><tbody>'+rows.map(r=>'<tr><td>'+esc(r.date)+'</td><td>'+number(r.pageViews)+'</td><td>'+number(r.activeUsers)+'</td></tr>').join('')+'</tbody></table></div>';
 };
 sel.onchange=render;render();
}).catch(()=>{});
