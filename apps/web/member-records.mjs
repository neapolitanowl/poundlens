import {money} from './model.mjs?v=2.1.1';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ext=(url,label)=>'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+' ↗</a>';
const date=v=>/^\d{4}-\d{2}-\d{2}/.test(String(v))?String(v).slice(0,10):'Date not supplied';
export function voteLabel(v){return v.actedAsTeller?(v.inAffirmativeLobby?'Aye (teller)':v.inNegativeLobby?'No (teller)':'Teller'):v.inAffirmativeLobby&&!v.inNegativeLobby?'Aye':v.inNegativeLobby&&!v.inAffirmativeLobby?'No':'Not specified'}
export const memberRecordsMarkup=()=>`<section id="profile-records" class="pane profile-records"><h3>Beyond expenses</h3><p class="muted">These records cover parliamentary activity, not just the selected spending year.</p><div class="record-tabs" role="group" aria-label="Parliamentary records"><button class="secondary" data-record="votes">Voting records</button><button class="secondary" data-record="statements">Original statements</button><button class="secondary" data-record="interests">Registered interests</button><button class="secondary" data-record="news">Search recent news</button></div><div id="member-record-output" aria-live="polite"><p>Select a section to load records or search news.</p></div></section>`;
let interestsPromise;
export function wireMemberRecords(root,m){
 if(!root||!/^\d+$/.test(m.id))return;
 const output=root.querySelector('#member-record-output'),tabs=[...root.querySelectorAll('[data-record]')];let sequence=0,controller=null,kind='',page=0;
 async function load(next,p=0){
  const token=++sequence;controller?.abort();controller=new AbortController();kind=next;page=p;
  tabs.forEach(b=>{b.classList.toggle('active',b.dataset.record===kind);b.setAttribute('aria-pressed',String(b.dataset.record===kind))});
  output.textContent='Loading official records…';
  try{
   if(kind==='news'){
    output.innerHTML='<h4>News search for '+esc(m.name)+'</h4><div class="news-fields"><label>Topic<select id="news-topic"><option value="">All news</option><option value="expenses">Expenses and Parliament</option><option value="contracts">Contracts and procurement</option><option value="interests">Financial interests</option><option value="statements">Public statements</option><option value="investigation">Investigations and official findings</option></select></label><label>Published within<select id="news-period"><option value="7">7 days</option><option value="30" selected>30 days</option><option value="90">90 days</option><option value="365">1 year</option></select></label></div><div id="member-news-links" class="news-links"></div><p class="muted">Opens live external search results, not PoundLens findings. Verify the identity, date, underlying evidence and response before drawing conclusions.</p>';
    const update=()=>{const topic=output.querySelector('#news-topic').value,period=output.querySelector('#news-period').value;const q='"'+m.name.replaceAll('"','')+'" UK Parliament '+topic+' when:'+period+'d';output.querySelector('#member-news-links').innerHTML=ext('https://news.google.com/search?q='+encodeURIComponent(q)+'&hl=en-GB&gl=GB&ceid=GB%3Aen','Search current headlines')+' · '+ext('https://www.google.com/search?q='+encodeURIComponent(q)+'&tbm=nws','Alternative news search')};
    output.querySelectorAll('select').forEach(s=>s.onchange=update);update();return;
   }
   if(kind==='interests'){
    interestsPromise??=fetch('transparency/interests.json?v=2.1.1').then(r=>{if(!r.ok)throw Error('Register snapshot unavailable');return r.json()}).catch(e=>{interestsPromise=null;throw e});
    const d=await interestsPromise;if(token!==sequence||!root.isConnected)return;
    const rows=d.members[m.id]||[];
    output.innerHTML='<h4>Registered financial interests</h4><p class="muted">Current, unexpired register entries captured '+esc(d.date)+'. A declaration is not a finding of wrongdoing, nor a complete statement of personal wealth. Values are as registered, not expense payments. Some entries have no monetary amount.</p><p>'+ext('https://members.parliament.uk/member/'+m.id+'/registeredinterests','Full official register and entry details')+'</p>'+
     (rows.length?'<div class="record-list">'+rows.map(r=>'<article><h4>'+esc(r.category)+'</h4><p>Published '+esc(date(r.published))+' · Registered '+esc(date(r.registered))+(r.rectified?' · Rectified':'')+'</p><p>'+r.money.map(v=>esc(v.label)+': <strong>'+money(v.pence)+'</strong>').join(' · ')+(r.money.length?'':'No structured amount')+'</p>'+ext('https://interests-api.parliament.uk/api/v2/Interests/'+r.id,'Original entry')+'</article>').join('')+'</div>':'<p>No matching entries in this snapshot; check the official register, including historic records.</p>');return;
   }
   const endpoint=kind==='votes'?'Voting':'ContributionSummary';
   const response=await fetch('https://members-api.parliament.uk/api/Members/'+m.id+'/'+endpoint+'?house=1&page='+p,{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer'});
   if(!response.ok)throw Error('Parliament service returned '+response.status);const d=await response.json();
   if(token!==sequence||!root.isConnected)return;
   const rows=(d.items||[]).map(r=>r.value).filter(Boolean),total=Number(d.totalResults)||0;
   output.innerHTML='<h4>'+(kind==='votes'?'Commons recorded divisions':'Original Commons contributions')+'</h4><p class="muted">'+(kind==='votes'?'A recorded vote is a position in that particular division. Absence or abstention is not inferred.':'Original speeches, questions and interventions are linked to the official Hansard transcript. A speech summary is not a verbatim quotation.')+'</p>'+
     (rows.length?'<div class="record-list">'+rows.map(v=>{
      if(kind==='votes')return '<article><h4>'+esc(v.title)+'</h4><p>'+date(v.date)+' · <strong>'+voteLabel(v)+'</strong> · Division '+esc(v.divisionNumber)+' · '+esc(v.numberInFavour)+' Ayes / '+esc(v.numberAgainst)+' Noes</p>'+(/^\d+$/.test(v.id)?ext('https://commonsvotes-api.parliament.uk/data/division/'+v.id+'.json','Official division record'):'')+'</article>';
      const id=String(v.debateWebsiteId||'');return '<article><h4>'+esc(v.debateTitle)+'</h4><p>'+date(v.sittingDate)+' · '+esc(v.section)+' · '+esc(v.totalContributions)+' contribution(s)</p>'+(/^[0-9a-f-]{36}$/i.test(id)?ext('https://hansard.parliament.uk/Commons/'+date(v.sittingDate)+'/debates/'+id,'Read original Hansard debate'):'')+'</article>';
     }).join('')+'</div>':'<p>No matching records returned by Parliament.</p>')+'<div class="pagination"><button class="secondary" data-record-page="'+(page-1)+'" '+(page===0?'disabled':'')+'>Previous</button><span>Page '+(page+1)+' · '+total+' records</span><button class="secondary" data-record-page="'+(page+1)+'" '+((page+1)*20>=total?'disabled':'')+'>Next</button></div>';
    output.querySelectorAll('[data-record-page]').forEach(b=>b.onclick=()=>load(kind,Number(b.dataset.recordPage)));
  }catch(e){if(token===sequence&&root.isConnected&&e.name!=='AbortError')output.innerHTML='<p class="warning">Records could not be loaded. Please try again or '+ext('https://members.parliament.uk/member/'+m.id+'/career','open the official Parliament profile')+'.</p>'}
 }
 tabs.forEach(b=>b.onclick=()=>load(b.dataset.record));
}
