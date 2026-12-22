const url=new URL(location.href);
if(url.searchParams.has('v')){url.searchParams.delete('v');history.replaceState(history.state,'',url)}
fetch('data/meta.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('Missing metadata');return r.json()}).then(d=>{
 const date=d.latest_source_date;if(!/^\d{4}-\d{2}-\d{2}$/.test(date||''))return;
 const label=new Intl.DateTimeFormat('en-GB',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(date+'T00:00:00Z'));
 for(const e of document.querySelectorAll('[data-freshness]')){e.hidden=false;e.textContent='Data updated through '+label+' · latest dated source in the published collection';const a=document.createElement('a');a.href='history.html';a.textContent='Coverage & sources →';e.append(' ',a);if(d.last_checked_utc){const t=document.createElement('small');t.textContent=' · Source check: '+d.last_checked_utc.slice(0,10)+' UTC';e.append(t)}}
}).catch(()=>{});
