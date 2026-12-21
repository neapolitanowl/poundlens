const urls={'mp-expenses':'mps.html',government:'government.html',ministers:'ministerial.html',travel:'ministerial.html?type=travel',hospitality:'ministerial.html?type=hospitality',connected:'ministerial.html?linked=1','tv-licences':'mps.html?metric=report:item:office_tv','rent':'mps.html?metric=report:item:office_rent','council-tax':'mps.html?metric=report:scope:accommodation%7Ccouncil_tax',donors:'records.html?view=donors',contracts:'records.html?view=contracts',councils:'records.html?view=councils',statistics:'statistics.html'};
const labels={'mp-expenses':'MP expenses',government:'Government spending',ministers:'Ministers',travel:'Government travel',hospitality:'Hospitality',connected:'Connected records','tv-licences':'TV licences',rent:'Rent','council-tax':'Council tax',donors:'Named donors',contracts:'Contracts',councils:'Council spending',statistics:'Statistics'};
export async function loadSiteStats(){
 const r=await fetch('transparency/site-stats.json?v=2.0.0',{cache:'no-cache'});if(!r.ok)throw Error('No data');const d=await r.json();if(d.schema!==1||d.status!=='available'||!/^\d{4}-\d{2}-\d{2}$/.test(d.date)||![d.pageViews,d.activeUsers].every(n=>Number.isSafeInteger(n)&&n>=0))return;
 const list=document.getElementById('popular-list')||document.getElementById('audience-popular');
 for(const x of (Array.isArray(d.topics)?d.topics:[]).slice(0,5)){
  if(!Object.hasOwn(urls,x.key)||!Number.isSafeInteger(x.count)||x.count<10)continue;
  const a=document.createElement('a');a.className='secondary small';a.href=urls[x.key];a.textContent=labels[x.key]+' · '+x.count.toLocaleString('en-GB')+' selections';list?.append(a);
 }
 if(list?.children.length&&document.getElementById('popular-topics'))document.getElementById('popular-topics').hidden=false;
 const totals=document.getElementById('audience-totals');if(totals){totals.replaceChildren();for(const [label,value] of [['Page views',d.pageViews],['Active users (GA4)',d.activeUsers]]){const c=document.createElement('div');c.className='stat';const span=document.createElement('span');span.textContent=label;const n=document.createElement('strong');n.className='value';n.textContent=value.toLocaleString('en-GB');c.append(span,n);totals.append(c)}document.getElementById('audience-period').textContent='Analytics for '+d.date+' (property reporting time zone). Consenting visitors only; active users are GA estimates, not unique verified people.';if(!list?.children.length)list.textContent='No topic reached the publication threshold of 10 selections.'}
}
if(typeof document!=='undefined')loadSiteStats().catch(()=>{});
