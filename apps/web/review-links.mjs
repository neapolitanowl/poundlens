// Independent public records only. Matching names are leads that require identity verification.
const $=id=>document.getElementById(id);
const node=(tag,text)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;return e};
const a=(href,text)=>{const e=node('a',text);e.href=href;return e};
const money=n=>Number.isSafeInteger(n)?new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'}).format(n/100):'Amount not published';
const match=(query,...values)=>query.toLowerCase().trim().split(/\s+/).filter(Boolean).every(t=>values.some(v=>String(v??'').toLowerCase().includes(t)));
export async function initReviewLinks(){
 const container=$('name-match-results');if(!container)return;
 const response=await fetch('transparency/review-links.json');if(!response.ok)throw Error('Index unavailable');
 const d=await response.json(),params=new URLSearchParams(location.search);
 const search=$('connection-query'),year=$('connection-year'),status=$('name-match-status'),more=$('connection-more');
 search.value=params.get('q')||'';let exact=params.get('record')||'',limit=12;
 for(const y of [...new Set(d.events.map(e=>e.date.slice(0,4)))].sort().reverse())year.append(new Option(y,y));
 function render(){
  const q=search.value,events=[];
  for(const e of d.events){
   if(exact&&e.id!==exact||year.value&&e.date.slice(0,4)!==year.value)continue;
   const related=(d.donors[e.donorKey]||[]).filter(r=>r.received>e.date&&match(q,e.person,e.provider,e.what,e.date,r.name,r.party,r.reference,r.received));
   if(related.length)events.push({e,related});
  }
  container.replaceChildren();
  status.textContent=events.length+' event records with later donations under the same published name. '+d.scope.donations.toLocaleString('en-GB')+' donation records and '+d.scope.archiveRows.toLocaleString('en-GB')+' archived ministerial records searched. Identity and influence are not established.';
  if(!events.length)container.append(node('p','No exact name matches found in the available data. This does not establish that no connection exists.'));
  for(const {e,related} of events.slice(0,limit)){
   const card=node('article');card.className='pane trail-card';card.append(node('p','Name match · identity not verified'),node('h3',e.person+' — '+e.provider),node('p',e.date+' · '+e.kind+' · '+e.what),node('p',e.amountMeaning+(Number.isSafeInteger(e.amount)?' · '+money(e.amount):'')));
   card.append(a(e.link,'Full event record →'),node('p',''),a(e.source,'Original disclosure · row '+e.sourceRow+' ↗'));
   const dt=node('details');dt.className='council-accounting';dt.open=related.length<=3;dt.append(node('summary',related.length+' later donation'+(related.length===1?'':'s')+' with the same recorded name'));
   const list=node('div');list.className='spotlight-grid';let n=0;
   function add(){
    for(const r of related.slice(n,n+20)){
     const c=node('div');c.className='council-reader-card';c.append(node('h3',r.name),node('strong',money(r.amount)),node('p','Recipient: '+r.party+(r.unit?' · '+r.unit:'')),node('p','Received '+r.received+(r.accepted?' · accepted '+r.accepted:'')),node('p',r.type+' · not a personal payment to the minister'),a(r.source,'Official donation '+r.reference+' ↗'),a('historical-data.html?'+new URLSearchParams({kind:'funding',year:(r.accepted||r.received).slice(0,4),q:r.reference}),'Find in historical funding →'));list.append(c);
    }
    n+=20;button.hidden=n>=related.length;
   }
   const button=node('button','Show more donations');button.type='button';button.className='secondary';button.onclick=add;dt.append(list,button);add();
   card.append(dt,node('p','These are two separate records. The party at the time of the event, the donor’s identity, any personal meeting, and causation are not inferred from the shared name.'));container.append(card);
  }
  more.hidden=events.length<=limit;
 }
 search.oninput=()=>{exact='';limit=12;render()};year.onchange=()=>{exact='';limit=12;render()};more.onclick=()=>{limit+=12;render()};
 $('connection-clear').onclick=()=>{exact='';search.value='';year.value='';limit=12;render()};
 if(exact&&!d.events.some(e=>e.id===exact))exact='';render();
}
