import {humanDate} from './reading-format.mjs';
// Independent public records only. Matching names are leads that require identity verification.
const $=id=>document.getElementById(id);
const node=(tag,text)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;return e};
const a=(href,text)=>{const e=node('a',text);e.href=href;return e};
const money=n=>Number.isSafeInteger(n)?new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'}).format(n/100):'Amount not published';
export const recipientName=name=>name==='Labour Party'?'Labour':name;
export function donationHeading(rows){
 const recipients=[...new Set(rows.map(r=>recipientName(r.party)))].sort();
 return rows.length+' later donation'+(rows.length===1?'':'s')+' from the same published name'+(recipients.length===1?' to '+recipients[0]:recipients.length?' to '+recipients.length+' recipients: '+recipients.join(', '):'');
}
export function donorIdentity(rows){
 const types=[...new Set(rows.map(r=>r.donorStatus||'Not stated in source'))];
 return types.join(' / ');
}
const descriptions={'unison':{text:'Trade union representing people working in public services, including health, education and local government.',source:'https://unison.org.uk/about'}};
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
   const related=(d.donors[e.donorKey]||[]).filter(r=>r.received>e.date&&match(q,e.person,e.provider,e.what,e.date,r.name,r.party,r.donorStatus,r.reference,r.received));
   if(related.length)events.push({e,related});
  }
  container.replaceChildren();
  status.textContent=events.length+' event records with later donations under the same published name. '+d.scope.donations.toLocaleString('en-GB')+' donation records and '+d.scope.archiveRows.toLocaleString('en-GB')+' archived ministerial records searched. Identity and influence are not established.';
  if(!events.length)container.append(node('p','No exact name matches found in the available data. This does not establish that no connection exists.'));
  for(const {e,related} of events.slice(0,limit)){
   const card=node('article');card.className='pane trail-card lead-card';card.append(node('p',e.kind==='meeting'?'Recorded meeting':e.kind==='gift'?'Gift declaration':'Recorded hospitality'),node('h3',e.provider+' — event and later donations'),node('p',e.person+' · '+humanDate(e.date)),node('p',(e.kind==='meeting'?'Meeting recorded with ':e.kind==='gift'?'Gift declaration naming ':'Hospitality declaration naming ')+e.provider+': '+e.what+'.'),node('p',e.amountMeaning+(Number.isSafeInteger(e.amount)?' · '+money(e.amount):'')));
   const info=node('p','Donor named in Electoral Commission register: '+related[0].name+' · Registered type: '+donorIdentity(related)+'.');info.className='donor-identity';card.append(info);
   const desc=descriptions[e.donorKey];if(desc){const p=node('p',desc.text+' ');p.append(a(desc.source,'Organisation description ↗'));card.append(p)}
   const actions=node('div');actions.className='person-actions';for(const [href,label] of [[e.link,'Full event record →'],[e.source,'Original disclosure · row '+e.sourceRow+' ↗'],['records.html?'+new URLSearchParams({view:'donors',q:related[0].name}),'Donor funding history →']]){const l=a(href,label);l.className='secondary small';actions.append(l)}card.append(actions);
   const explanation=node('p','Why these records appear together: '+e.provider+' is named in '+e.person+'’s '+e.kind+' disclosure and the Electoral Commission recorded '+related.length+' later donation'+(related.length===1?'':'s')+' using the same published name. The recipient'+(new Set(related.map(r=>r.party)).size===1?' was '+recipientName(related[0].party):'s were '+[...new Set(related.map(r=>recipientName(r.party)))].join(', '))+'.');explanation.className='connection-reason';card.append(explanation);
   const groups=node('div');groups.className='record-quick-facts';for(const party of [...new Set(related.map(r=>r.party))]){const rows=related.filter(r=>r.party===party),g=node('div');const dates=rows.map(r=>r.received).sort();g.append(node('span',recipientName(party)+' · '+rows.length+' donation'+(rows.length===1?'':'s')),node('strong',money(rows.reduce((sum,r)=>sum+r.amount,0))),node('span',humanDate(dates[0])+(dates.length>1&&dates.at(-1)!==dates[0]?' – '+humanDate(dates.at(-1)):'')));groups.append(g)}card.append(groups);
   const dt=node('details');dt.className='council-accounting';dt.open=false;dt.append(node('summary',donationHeading(related)));
   const list=node('div');list.className='spotlight-grid';let n=0;
   function add(){
    for(const r of related.slice(n,n+20)){
     const c=node('div');c.className='donation-highlight';c.append(node('h3','🏛 '+r.party+(r.unit?' · '+r.unit:'')),node('strong',money(r.amount)),node('p','Received '+humanDate(r.received)+(r.accepted?' · accepted '+humanDate(r.accepted):'')),node('p','Donor: '+r.name+' · '+(r.donorStatus||'Registered type not stated')),node('p',r.type+' · not a personal payment to the minister'),a(r.source,'Official donation '+r.reference+' ↗'),a('historical-data.html?'+new URLSearchParams({kind:'funding',year:(r.accepted||r.received).slice(0,4),q:r.reference}),'Find in historical funding →'));list.append(c);
    }
    n+=20;button.hidden=n>=related.length;
   }
   const button=node('button','Show more donations');button.type='button';button.className='secondary';button.onclick=add;dt.append(list,button);add();
   const caveat=node('p','What we do not know: a matching name and sequence of dates do not establish identity, contact with the recipient party, influence or misconduct. Donations are recorded against the named recipient, not as payments to the minister.');caveat.className='record-scope';card.append(dt,caveat);container.append(card);
  }
  more.hidden=events.length<=limit;
 }
 search.oninput=()=>{exact='';limit=12;render()};year.onchange=()=>{exact='';limit=12;render()};more.onclick=()=>{limit+=12;render()};
 $('connection-clear').onclick=()=>{exact='';search.value='';year.value='';limit=12;render()};
 if(exact&&!d.events.some(e=>e.id===exact))exact='';render();
}
