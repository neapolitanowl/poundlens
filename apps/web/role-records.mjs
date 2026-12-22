import {otherRoleMarkup} from './other-role-records.mjs?v=2.2.5';
import {humanDate} from './reading-format.mjs?v=2.2.5';
const esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const href=(u,t)=>'<a href="'+esc(u)+'">'+esc(t)+' ↗</a>';
const local=(page,params)=>page+'?'+new URLSearchParams(params);
async function init(){
 const d=await fetch('transparency/role-records.json?v=2.2.5').then(r=>{if(!r.ok)throw Error('Unavailable');return r.json()});
 const choice=document.getElementById('role-choice'),content=document.getElementById('role-content');
 for(const [key,r] of Object.entries(d.roles).sort((a,b)=>a[1].name.localeCompare(b[1].name)))choice.add(new Option(r.name+' · '+r.office,key));
 const selected=new URLSearchParams(location.search).get('role');if(Object.hasOwn(d.roles,selected))choice.value=selected;
 function render(){
  const r=d.roles[choice.value];document.title=r.name+' · Public office records · PoundLens';
  document.getElementById('role-title').textContent=r.name;document.getElementById('role-description').textContent=r.office;
  const memberLinks=r.memberId?'<a class="secondary" href="'+esc(local('mps.html',{mp:r.memberId,q:r.name}))+'">MP expenses &amp; profile →</a><a class="secondary" href="https://members.parliament.uk/member/'+esc(r.memberId)+'/registeredinterests">Parliamentary interests ↗</a>':'';
  content.innerHTML='<section class="pane profile-missing"><h2>Official records</h2><p>Each office has its own rules. Expenses paid by the authority, declared benefits, earnings and campaign donations are different records.</p><div class="person-actions profile-record-actions">'+memberLinks+'<a class="secondary" href="'+esc(local('ministerial.html',{name:r.name}))+'">Ministerial records →</a><a class="secondary" href="'+esc(local('connections.html',{q:r.name}))+'">Connections →</a><a class="secondary" href="https://search.electoralcommission.org.uk/">Electoral Commission funding search ↗</a></div><ul class="role-source-list">'+r.sources.filter(s=>s[1]).map(([label,url])=>'<li>'+href(url,label)+'</li>').join('')+'</ul></section>'+
  (choice.value==='burnham'?otherRoleMarkup('1427',{link:false}):'')+
  '<section class="pane profile-missing"><h2>Published individual records</h2><p>'+esc(r.coverage)+'</p>'+(r.rows.length?'<div class="role-filters"><label>Year<select id="role-year"><option value="">All years</option>'+[...new Set(r.rows.map(x=>x.date.slice(0,4)))].sort().reverse().map(y=>'<option>'+esc(y)+'</option>').join('')+'</select></label><label>Record type<select id="role-kind"><option value="">All types</option>'+[...new Set(r.rows.map(x=>x.kind))].sort().map(t=>'<option>'+esc(t)+'</option>').join('')+'</select></label><label>Search these records<input type="search" id="role-search" placeholder="e.g. travel or tickets"></label></div><p id="role-count" class="muted" role="status"></p><div id="role-rows" class="role-grid"></div><button type="button" id="role-more" class="secondary">Show more</button>':'<p>No itemised rows imported yet. Open the official sources above.</p>')+'</section>';
  if(!r.rows.length)return;
  let limit=24;
  const filters=['role-year','role-kind','role-search'].map(id=>document.getElementById(id));
  function cards(){const [y,k,q]=filters.map(f=>f.value.trim());const rows=r.rows.filter(x=>(!y||x.date.startsWith(y))&&(!k||x.kind===k)&&(!q||[x.item,x.provider,x.value,x.status].join(' ').toLowerCase().includes(q.toLowerCase())));document.getElementById('role-count').textContent=rows.length+' matching records · showing '+Math.min(limit,rows.length);document.getElementById('role-rows').innerHTML=rows.slice(0,limit).map(x=>'<article class="role-card"><span class="record-type">'+esc(x.kind)+'</span><h3>'+esc(x.item)+'</h3><p class="muted">'+esc(humanDate(x.date))+'</p><strong class="role-value">'+esc(x.value)+'</strong><dl><dt>Recorded provider / authority</dt><dd>'+esc(x.provider)+'</dd></dl><p>'+esc(x.status)+'</p>'+href(x.source,'Original record')+'</article>').join('');document.getElementById('role-more').hidden=rows.length<=limit}
  filters.forEach(f=>f.addEventListener(f.tagName==='INPUT'?'input':'change',()=>{limit=24;cards()}));document.getElementById('role-more').onclick=()=>{limit+=24;cards()};cards();
 }
 choice.onchange=()=>{history.replaceState(null,'',local('role-records.html',{role:choice.value}));render()};render();
}
init().catch(()=>{document.getElementById('role-content').textContent='The public office register could not be loaded.'});
