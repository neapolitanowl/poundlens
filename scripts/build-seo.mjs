// Build crawlable, useful HTML summaries from verified snapshots, not redirects or guessed identities.
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {people,records,sources,totals} from '../apps/web/ministerial-records.mjs';
const base='https://neapolitanowl.github.io/poundlens/';
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const gbp=n=>Number.isSafeInteger(n)?new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'}).format(n/100):'Not available';
export const slug=(name,id)=>name.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')+'-'+id;
const verified=m=>/^\d{1,7}$/.test(m.id)&&['matched','reviewed_alias'].includes(m.identity);
export function collectMembers(snapshots){
 const map=new Map();
 for(const d of snapshots)for(const m of d.members){
  if(!verified(m)||!/^20\d{2}-\d{2}$/.test(m.year)||typeof m.name!=='string'||!m.name.trim())continue;
  const entry=map.get(m.id)||{years:[],latest:m,annual:null};
  if(!entry.years.some(x=>x.year===m.year))entry.years.push(m);
  if(m.year>entry.latest.year)entry.latest=m;
  if(Number.isSafeInteger(m.annualTotal)&&(!entry.annual||m.year>entry.annual.year))entry.annual=m;
  map.set(m.id,entry);
 }
 return map;
}
export function build({site,output}){
 const read=p=>JSON.parse(readFileSync(join(site,p),'utf8'));
 const version=read('release.json').version;
 const archive=read('archive/catalog.json').years;
 const modern=read('data/index.json');
 const members=collectMembers([...archive.map(y=>read('archive/'+y+'/index.json')),modern]);
 if(!members.size)throw Error('No verified MP identities');
 const canonicalPages=['','mps.html','government.html','ministerial.html','records.html','connections.html','statistics.html','about.html','history.html','historical-data.html','councils.html','role-records.html'];
 const paths=[...canonicalPages];
 const commonHead=readFileSync(join(site,'index.html'),'utf8').match(/<meta http-equiv="Content-Security-Policy" content="[^"]+">/)?.[0]||'';
 function writeProfile(dir,id,name,description,body){
  const path=dir+'/'+slug(name,id)+'/';
  if(!/^(mp|minister)\/[a-z0-9-]+\/$/.test(path))throw Error('Invalid path');
  const root=join(output,path);mkdirSync(root,{recursive:true});
  const url=base+path;
  const html='<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer">'+commonHead+'<title>'+escape(name+' – '+(dir==='mp'?'MP expenses':'Ministerial disclosures')+' | PoundLens')+'</title><meta name="description" content="'+escape(description)+'"><link rel="canonical" href="'+url+'"><meta property="og:title" content="'+escape(name+' | PoundLens')+'"><meta property="og:description" content="'+escape(description)+'"><meta property="og:url" content="'+url+'"><meta property="og:type" content="website"><meta property="og:image" content="'+base+'og/home.png"><meta name="twitter:card" content="summary_large_image"><link rel="stylesheet" href="../../style.css?v='+version+'&amp;ui=10"><link rel="icon" href="../../favicon.png"><script src="../../theme.js?v='+version+'"></script><script defer src="../../analytics-consent.js?v='+version+'&amp;ui=2"></script><script type="module" src="../../support.mjs?v='+version+'"></script></head><body><header class="top"><div class="shell top-inner"><a href="../../index.html" class="brand"><span class="lens-mark" aria-hidden="true"><span>£</span></span><span class="wordmark">Pound<span class="brand-light">Lens</span></span></a><nav class="main-nav" aria-label="Main navigation"><a href="../../index.html">Home</a><a href="../../mps.html">MP expenses</a><a href="../../government.html">Government spending</a><a href="../../ministerial.html">Ministerial expenses</a><a href="../../councils.html">Council spending</a><a href="../../records.html">Public records</a><a href="../../connections.html">Connections</a><a href="../../history.html">Historical records</a><a href="../../historical-data.html">Explore historical data</a><a href="../../statistics.html">Statistics</a><a href="../../about.html">About</a></nav><div class="header-actions"><button id="theme-toggle" class="theme-switch" type="button" aria-pressed="false"><span id="theme-icon">☾</span> <span id="theme-label">Dark</span></button></div></div></header><main class="shell"><section class="welcome"><h1>'+escape(name)+'</h1><nav class="breadcrumbs" aria-label="Breadcrumb"><a href="../../index.html">Home</a><span aria-hidden="true">/</span><a href="../../'+(dir==='mp'?'mps.html':'ministerial.html')+'">'+(dir==='mp'?'MP expenses':'Ministerial expenses')+'</a><span aria-hidden="true">/</span><span aria-current="page">'+escape(name)+'</span></nav><p>'+escape(description)+'</p></section>'+body+'</main><footer><div class="shell footer-inner"><p>Independent public data. <a href="../../about.html">Sources, methodology, privacy and corrections</a>.</p></div></footer></body></html>\n';
  writeFileSync(join(root,'index.html'),html);paths.push(path);
 }
 function mpLink(id,year){return '../../mps.html?'+new URLSearchParams({mp:id,year})}
 for(const [id,{latest,annual,years}] of members){
  const m=annual||latest;
  const description='Published MP business costs, salary and claim payments for '+m.name+' ('+m.year+'). Official IPSA records, explained in plain English.';
  const link=escape(mpLink(id,m.year));
  const facts=[['Annual business costs',m.annualTotal],['Basic salary recorded separately',m.finance?.basic_salary],['Published claim payments (different coverage)',m.paid]].map(([label,n])=>'<div class="stat"><span>'+escape(label)+'</span><strong class="value">'+gbp(n)+'</strong></div>').join('');
  const source='https://www.theipsa.org.uk/mp-staffing-business-costs';
  let body='<section class="pane trail-card"><h2>'+escape(m.year)+' financial year</h2><p>'+escape(m.seat||'')+' · '+escape(m.party||'Affiliation unavailable')+' (in that year)</p><div class="stats">'+facts+'</div><p>Business costs include staff and office expenditure, not personal income. Missing figures are not zero; data may be revised. Some annual categories can be unavailable.</p><a class="action-button" href="'+link+'">Open detailed expense report →</a><p><a href="'+source+'">IPSA annual publications ↗</a> · <a href="https://members.parliament.uk/member/'+id+'/career">UK Parliament member history ↗</a></p></section><section class="pane trail-card"><h2>Financial years</h2><div class="topic-links">'+years.sort((a,b)=>b.year.localeCompare(a.year)).map(x=>'<a class="secondary small" href="'+escape(mpLink(id,x.year))+'">'+escape(x.year)+'</a>').join('')+'</div></section>';
  if(people[id])body+='<p><a href="../../minister/'+slug(people[id].name,id)+'/">Ministerial records for '+escape(people[id].name)+' →</a></p>';
  writeProfile('mp',id,latest.name,description,body);
 }
 for(const [id,p] of Object.entries(people)){
  if(!/^\d{1,7}$/.test(id))continue;
  const rows=records.filter(r=>r.personId===id),t=totals(rows);
  const body='<section class="pane trail-card"><h2>Reviewed ministerial disclosures</h2><div class="stats"><div class="stat"><span>Public travel costs with usable totals</span><strong class="value">'+gbp(t.travelCount?t.travel:null)+'</strong></div><div class="stat"><span>Benefits received · declared value</span><strong class="value">'+gbp(t.hospitalityCount?t.hospitality:null)+'</strong></div></div><p>'+escape(t.pending+t.formatReview+t.arithmeticReview)+' pending or review-required declarations excluded from exact totals. Hospitality values describe benefits from providers, not proof of public purchase or reimbursement. The method of settling reported travel costs is not specified. Reviewed tables only; government costs and MP expenses have different coverage.</p><a class="action-button" href="../../ministerial.html?mp='+id+'">Open government disclosures →</a>'+ (members.has(id)?'<p><a href="../../mp/'+slug(members.get(id).latest.name,id)+'/">MP expense record →</a></p>':'')+'</section><section class="pane trail-card"><h2>Original source tables</h2><ul>'+[...new Set(rows.map(r=>r.sourceId))].map(k=>'<li><a href="'+escape(sources[k].url)+'">'+escape(sources[k].title)+'</a></li>').join('')+'</ul></section>';
  writeProfile('minister',id,p.name,'Government travel and hospitality disclosures for '+p.name+'. Public costs and estimated third-party benefits shown separately.',body);
 }
 const sitemap='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+paths.map(p=>'<url><loc>'+base+p+'</loc></url>').join('')+'</urlset>\n';
 if(new Set(paths).size!==paths.length)throw Error('Duplicate canonical page');
 mkdirSync(output,{recursive:true});writeFileSync(join(output,'sitemap.xml'),sitemap);
 writeFileSync(join(output,'robots.txt'),'User-agent: *\nAllow: /\nSitemap: '+base+'sitemap.xml\n');
 console.log('Generated '+members.size+' MP profile pages and '+(paths.length-canonicalPages.length-members.size)+' minister pages; '+paths.length+' sitemap entries.');
 return paths;
}
if(process.argv[1]?.endsWith('build-seo.mjs')){
 const site=resolve(process.argv[2]||'apps/web'),output=resolve(process.argv[3]||site);
 // Generated paths must be clean. Never overwrite unmanaged profile directories.
 for(const f of ['mp','minister','sitemap.xml','robots.txt'])if(existsSync(join(output,f)))throw Error('Generated destination already exists: '+f);
 build({site,output});
}
