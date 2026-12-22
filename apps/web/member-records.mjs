import {historyEntries,readHistory} from './public-history.mjs?v=2.2.5&ui=11';
import {money} from './model.mjs?v=2.2.5&ui=11';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ext=(url,label)=>'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+' ↗</a>';
const date=v=>/^\d{4}-\d{2}-\d{2}/.test(String(v))?String(v).slice(0,10):'Date not supplied';
export function voteLabel(v){return v.actedAsTeller?(v.inAffirmativeLobby?'Aye (teller)':v.inNegativeLobby?'No (teller)':'Teller'):v.inAffirmativeLobby&&!v.inNegativeLobby?'Aye':v.inNegativeLobby&&!v.inAffirmativeLobby?'No':'Not specified'}
export const memberRecordsMarkup=()=>`<section id="profile-records" class="pane profile-records"><h3>Beyond expenses</h3><p class="muted">These records cover parliamentary activity, not just the selected spending year.</p><div class="record-tabs" role="group" aria-label="Parliamentary records"><button class="secondary" data-record="votes">Voting records</button><button class="secondary" data-record="statements">Original statements</button><button class="secondary" data-record="interests">Registered interests</button><button class="secondary" data-record="news">Search recent news</button></div><div id="member-record-output" aria-live="polite"><p>Select a section to load records or search news.</p></div></section>`;
// Financial interests are outside the expense ledger. Keep received, expected,
// ongoing agreements, and non-cash benefits separate; no grand total.
const has=v=>v!==undefined&&v!==null&&v!=='';
const interestLink=(id,label='Original declaration')=>/^\d+$/.test(String(id))?ext('https://interests-api.parliament.uk/api/v2/Interests/'+id,label):'';
const interestMoney=v=>{
 if(!Number.isSafeInteger(v?.pence))return 'Value unavailable';
 const currency=v.currency||'GBP';if(currency==='GBP')return money(v.pence);
 try{return new Intl.NumberFormat('en-GB',{style:'currency',currency,minimumFractionDigits:2,maximumFractionDigits:2}).format(v.pence/100)}catch{return 'Value unavailable'}
};
const humanDate=v=>/^\d{4}-\d{2}-\d{2}$/.test(String(v))?new Date(v+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}):'';
const field=(label,value)=>has(value)?'<div><dt>'+esc(label)+'</dt><dd>'+esc(value)+'</dd></div>':'';
const detailList=items=>items.some(Boolean)?'<dl class="interest-facts">'+items.join('')+'</dl>':'';
const amountList=(amounts,label)=>amounts?.length?'<div class="interest-values">'+amounts.map(a=>'<div><span>'+esc(label||a.label)+'</span><strong>'+esc(interestMoney(a))+'</strong></div>').join('')+'</div>':'';
const typeLabel=t=>t==='In kind'?'Non-cash benefit':t==='Monetary'?'Money':t;
export function interestKind(r){
 const n=r.details?.categoryNumber||'',c=String(r.category||'');
 if(n==='1'||c==='Employment and earnings')return 'agreement';
 if(n.startsWith('1.')||/employment and earnings/i.test(c))return 'earnings';
 if(n==='4'||/visits outside the UK/i.test(c))return 'visit';
 if(n==='3'||n==='5'||/gifts|hospitality/i.test(c))return 'gift';
 if(n==='2'||/donations|support/i.test(c))return 'support';
 if(n.startsWith('7')||/shareholdings/i.test(c))return 'shareholding';
 if(n.startsWith('6')||/land and property/i.test(c))return 'property';
 return 'other';
}
const classifications={
 agreement:'Outside work arrangement',earnings:'Outside earnings',visit:'Travel funded by declared donors',gift:'Gift or hospitality',support:'Declared support / donation',shareholding:'Shareholding or company interest',property:'Property interest',other:'Other declared interest'
};
function paymentMeaning(r,k,f){
 if(k==='earnings'){
  if(f.PaymentReceived===true)return f.PaymentType==='In kind'?'Non-cash remuneration received':f.PaymentType==='Monetary'?'Money received for outside work':'Payment recorded as received';
  if(f.PaymentReceived===false)return 'Expected payment · not recorded as received';
  if(has(f.PaymentFrequency)||has(f.Frequency)||has(f.PaymentPeriod)||/regular/i.test(r.category||'')||r.details?.categoryNumber==='1.2')return 'Agreed remuneration · not a confirmed receipt';
  return 'Declared remuneration · receipt status not stated';
 }
 if(k==='gift'||k==='support')return f.PaymentType==='In kind'?'Declared non-cash benefit':f.PaymentType==='Monetary'?'Declared monetary support':'Declared benefit or support value';
 if(k==='visit')return 'Declared travel funding value';
 return 'Declared value (not an expense claim)';
}
const parentFields=(r,byId)=>{
 const parent=byId.get(r.details?.parentId);
 // byId is constructed solely from the selected member's own rows.
 return parent?.details?.fields||{};
};
export function interestCard(r,byId=new Map()){
 const k=interestKind(r),i=r.details,f=i?.fields||{},p=parentFields(r,byId),parentId=i?.parentId;
 const payer=f.PayerName||p.PayerName,role=f.JobTitle||p.JobTitle;
 const received=f.PaymentReceived,meaning=paymentMeaning(r,k,f);
 const title=k==='earnings'||k==='agreement'?role||classifications[k]:k==='visit'?f.Purpose||'Overseas visit':k==='gift'? (f.PaymentType==='Monetary'?'Monetary gift':'Gift / hospitality received'):k==='support'?'Support declared':k==='shareholding'?f.CompanyName||classifications[k]:k==='property'?f.PropertyType||classifications[k]:f.MiscellaneousInterestType||r.category||classifications[k];
 const mainAmounts=amountList(r.money,meaning);
 let body='';
 if(k==='agreement'||k==='earnings'){
  body=detailList([
   field('Work or service',role),field(k==='agreement'?'Payer named in agreement':'Payer recorded for this work',payer),
   field('Payer’s declared business',f.PayerNatureOfBusiness||p.PayerNatureOfBusiness),
   f.IsUltimatePayerDifferent===true?field('Ultimate payer',f.UltimatePayerProtectedByConfidentiality===true?'Identity withheld in register':f.UltimatePayerName||'Different payer recorded; name not published'): '',
   field('Ultimate payer’s business',f.UltimatePayerNatureOfBusiness),
   field(received===false?'Service date':received===true?'Date received':'Payment / service date',humanDate(f.ReceivedDate)),
   field('Agreement from',humanDate(f.StartDate)),field('Agreement to',humanDate(f.EndDate)),
   field('Payment frequency',f.PaymentFrequency||f.Frequency||f.PaymentPeriod||f.Period),
   field('Form of payment',typeLabel(f.PaymentType)),
   field('Hours declared',has(f.HoursWorked)?f.HoursWorked+' hours':null),
   field('Context for hours',f.HoursDetails),
   f.IsPaymentDonated===true?field('Donation of payment','Recorded as donated or intended for donation; retention not assumed'):'',
   f.IsPaymentDonated===true?field('Donation route',f.DonateePaidBy):'',
   f.IsPaymentDonated===true?field('Donation recipient',f.DonateeDetails||f.DonateeType):'',
   field('Payment details',f.PaymentDescription)
  ]);
  if(parentId&&interestLink(parentId))body+='<p class="interest-related">'+interestLink(parentId,'Linked employment declaration')+(!byId.has(parentId)?' · Full agreement context not included in this snapshot.':'')+'</p>';
 }else if(k==='visit'){
  const places=(i?.locations||[]).map(l=>[l.Destination,l.Country].filter(Boolean).join(', ')).filter(Boolean).join(' · ');
  body=detailList([field('Destination',places),field('Purpose as declared',f.Purpose),field('Left the UK',humanDate(f.StartDate)),field('Returned to the UK',humanDate(f.EndDate)),field('Parliamentary group',f.Appg)]);
 }else{
  body=detailList([
   field('Provided by / donor',f.DonorName||f.DonorCompanyName),
   f.DonorCompanyName&&f.DonorName!==f.DonorCompanyName?field('Donor company',f.DonorCompanyName):'',
   field('Donor type',f.DonorStatus),field('Company registration number',f.DonorCompanyIdentifier),
   field('What was received / declared',f.PaymentDescription||f.Description),field('Form of support',typeLabel(f.PaymentType)),
   field('Date received',humanDate(f.ReceivedDate)),field('Date accepted',humanDate(f.AcceptedDate)),field('Received until',humanDate(f.ReceivedEndDate)),
   f.IsSoleBeneficiary===false?field('Beneficiaries','Declaration includes someone other than the MP'):'',
   field('Company',f.CompanyName),field('Nature of business',f.CompanyNatureOfBusiness),field('Type of shareholding',f.ShareholdingType),field('Property type',f.PropertyType),
   field('Interest arose',humanDate(f.AroseOn||f.StartDate)),field('Interest ended',humanDate(f.EndDate))
  ]);
 }
 const donors=i?.donors||[];
 if(donors.length)body+='<div class="interest-donors"><h5>'+ (k==='visit'?'Who funded this visit':'Named sources of support')+'</h5>'+donors.map(d=>{
  const f=d.fields||{};
  return '<section class="interest-donor"><h5>'+esc(f.Name||'Donor name not supplied')+'</h5>'+amountList(d.money,f.PaymentType==='In kind'?'Value of benefit provided':f.PaymentType==='Monetary'?'Declared monetary funding':'Declared funding value')+detailList([field('Type of funding',typeLabel(f.PaymentType)),field('What it covered',f.PaymentDescription),field('Donor type',f.IsPrivateIndividual===true?'Individual':f.DonorStatus),f.IsSoleBeneficiary===false?field('Beneficiaries','Includes someone other than the MP'):''])+'</section>';
 }).join('')+'</div>';
 const detailsMissing=!i?'<p class="muted">This older snapshot contains figures and categories only. Open the original declaration for payer and purpose.</p>':!body?'<p class="muted">Further detail is in the original declaration.</p>':'';
 const amountMissing=!(r.money||[]).length&&!donors.some(d=>d.money?.length)&&!['agreement','other','shareholding','property'].includes(k)?'<p class="muted">No usable monetary figure is included in this snapshot.</p>':'';
 return '<article class="interest-card"><div class="interest-card-heading"><div><span class="interest-tag interest-'+k+'">'+esc(classifications[k])+'</span><h4>'+esc(title)+'</h4></div>'+mainAmounts+'</div>'+
 body+detailsMissing+amountMissing+'<div class="interest-footer"><small>'+(r.registered?'Registered '+esc(humanDate(r.registered)||'date unavailable'):'Registration date unavailable')+(r.published&&r.published!==r.registered?' · Published '+esc(humanDate(r.published)):'')+(r.rectified?' · Rectified (see official entry)':'')+'</small>'+interestLink(r.id)+'</div></article>';
}
export function interestRegisterMarkup(d,member,selected='all'){
 const rows=d.members?.[member]||[],byId=new Map(rows.map(r=>[r.id,r])),listed=rows.filter(r=>selected==='all'||interestKind(r)===selected);
 const groups=[['all','All declarations'],['earnings','Outside earnings'],['agreement','Work arrangements'],['gift','Gifts & hospitality'],['visit','Overseas visits'],['support','Donations & support'],['shareholding','Shareholdings'],['property','Property'],['other','Other interests']];
 return '<h4>Registered financial interests</h4><p>See outside work, payments, gifts, sponsored trips and other interests declared to Parliament. These are register disclosures, not IPSA expense payments. The named payer or donor is shown as declared; this register alone does not establish where their funds originally came from. A declaration is not a finding of wrongdoing.</p><p class="muted">Register snapshot: '+esc(humanDate(d.date)||d.date)+' · Entries captured at that date, not lifetime totals. Payment received, expected payments, ongoing agreements and benefits are different measures. Do not add them together.</p>'+
 (d.schema===1?'<p class="warning">This snapshot predates detailed interest records. Refresh the register to see payer, purpose and funding details.</p>':'')+
 '<p>'+ext('https://members.parliament.uk/member/'+member+'/registeredinterests','Full official register and historic records')+'</p>'+
 (rows.length?'<div class="interest-tools"><label>Show declarations<select id="interest-filter">'+groups.map(([key,label])=>{const count=key==='all'?rows.length:rows.filter(r=>interestKind(r)===key).length;return count?'<option value="'+key+'"'+(key===selected?' selected':'')+'>'+esc(label)+' ('+count+')</option>':''}).join('')+'</select></label></div><div class="record-list interest-list">'+listed.map(r=>interestCard(r,byId)).join('')+'</div>':'<p>No entries in this snapshot; check the official register for historic records.</p>');
}

let interestsPromise, historicInterestsPromise;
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
    interestsPromise??=fetch('transparency/interests.json?v=2.2.5&ui=11',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('Register snapshot unavailable');return r.json()}).catch(e=>{interestsPromise=null;throw e});
    const latest=await interestsPromise;
    const editions=await historyEntries('interests').catch(()=>[]);
    historicInterestsPromise??=fetch('transparency/commons-interests-history.json?v=2.2.5',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('Archive unavailable');return r.json()}).catch(()=>null);
    const historic=await historicInterestsPromise;
    if(token!==sequence||!root.isConnected)return;
    const bar=document.createElement('div');bar.className='interest-tools';
    const label=document.createElement('label');label.textContent='Register edition';
    const edition=document.createElement('select');edition.id='interest-edition';edition.append(new Option('Latest · '+latest.date,''));
    if(historic)edition.append(new Option('API archive · includes expired interests ('+(historic.members[m.id]?.length||0)+')','historic'));
    for(const e of editions)edition.append(new Option(e.label,e.sha256));
    label.append(edition);bar.append(label);
    const content=document.createElement('div');output.replaceChildren(bar,content);
    let d=latest,selection=0;
    if(!latest.members[m.id]?.length&&historic?.members[m.id]?.length){d=historic;edition.value='historic'}
    const renderInterests=(selected='all')=>{
     content.innerHTML=(d===historic?'<p class="muted">Includes expired API v2 entries; not all older paper/HTML editions. Do not add this edition to the latest register.</p>':'')+interestRegisterMarkup(d,m.id,selected);
     const filter=content.querySelector('#interest-filter');if(filter)filter.onchange=()=>{renderInterests(filter.value);content.querySelector('#interest-filter')?.focus()};
    };
    edition.onchange=async()=>{
     const requested=++selection,entry=editions.find(e=>e.sha256===edition.value);
     content.textContent='Loading selected register…';
     try{const next=edition.value==='historic'?historic:entry?await readHistory(entry):latest;if(token!==sequence||requested!==selection||!root.isConnected)return;d=next;renderInterests()}catch(e){if(token===sequence&&requested===selection)content.textContent='This historical register could not be loaded. Choose another edition.'}
    };
    const history=document.createElement('a');history.href='history.html?dataset=interests';history.textContent='Previous registers and original sources →';bar.append(history);const older=document.createElement('a');older.href='https://publications.parliament.uk/pa/cm/cmregmem.htm';older.textContent='Older Commons register editions ↗';bar.append(older);
    renderInterests();return;
   }
   const endpoint=kind==='votes'?'Voting':'ContributionSummary';
   const response=await fetch('https://members-api.parliament.uk/api/Members/'+m.id+'/'+endpoint+'?house=1&page='+p,{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer'});
   if(!response.ok)throw Error('Parliament service returned '+response.status);const d=await response.json();
   if(token!==sequence||!root.isConnected)return;
   const rows=(d.items||[]).map(r=>r.value).filter(Boolean),total=Number(d.totalResults)||0;
   output.innerHTML='<h4>'+(kind==='votes'?'Commons recorded divisions':'Original Commons contributions')+'</h4><p class="muted">'+(kind==='votes'?'A recorded vote is a position in that particular division. Absence or abstention is not inferred.':'Original speeches, questions and interventions are linked to the official Hansard transcript. A speech summary is not a verbatim quotation.')+'</p>'+
     '<p>'+ext(kind==='votes'?'https://hansard.parliament.uk/search/Divisions':'https://hansard.parliament.uk/search','Search official records by date')+'</p>'+
     (rows.length?'<div class="record-list">'+rows.map(v=>{
      if(kind==='votes')return '<article><h4>'+esc(v.title)+'</h4><p>'+date(v.date)+' · <strong>'+voteLabel(v)+'</strong> · Division '+esc(v.divisionNumber)+' · '+esc(v.numberInFavour)+' Ayes / '+esc(v.numberAgainst)+' Noes</p>'+(/^\d+$/.test(v.id)?ext('https://commonsvotes-api.parliament.uk/data/division/'+v.id+'.json','Official division record'):'')+'</article>';
      const id=String(v.debateWebsiteId||'');return '<article><h4>'+esc(v.debateTitle)+'</h4><p>'+date(v.sittingDate)+' · '+esc(v.section)+' · '+esc(v.totalContributions)+' contribution(s)</p>'+(/^[0-9a-f-]{36}$/i.test(id)?ext('https://hansard.parliament.uk/Commons/'+date(v.sittingDate)+'/debates/'+id,'Read original Hansard debate'):'')+'</article>';
     }).join('')+'</div>':'<p>No matching records returned by Parliament.</p>')+'<div class="pagination"><button class="secondary" data-record-page="'+(page-1)+'" '+(page===0?'disabled':'')+'>Previous</button><span>Page '+(page+1)+' · '+total+' records</span><button class="secondary" data-record-page="'+(page+1)+'" '+((page+1)*20>=total?'disabled':'')+'>Next</button></div>';
    output.querySelectorAll('[data-record-page]').forEach(b=>b.onclick=()=>load(kind,Number(b.dataset.recordPage)));
  }catch(e){if(token===sequence&&root.isConnected&&e.name!=='AbortError')output.innerHTML='<p class="warning">Records could not be loaded. Please try again or '+ext('https://members.parliament.uk/member/'+m.id+'/career','open the official Parliament profile')+'.</p>'}
 }
 tabs.forEach(b=>b.onclick=()=>load(b.dataset.record));
}
