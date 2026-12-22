import {historyEntries,archivePath,readHistory} from './public-history.mjs?v=2.2.4&ui=10';
const $=id=>document.getElementById(id);
const groups=[
 ['MP expenses','2010–11 onwards · financial-year selector','mps.html','https://www.theipsa.org.uk/mp-staffing-business-costs'],
 ['National government spending','2003–04 to 2025–26 in the current Treasury series','government.html','https://www.gov.uk/government/collections/public-expenditure-statistical-analyses-pesa'],
 ['Government departments','Select a financial year or a saved edition','records.html?view=departments','https://www.gov.uk/government/collections/public-expenditure-statistical-analyses-pesa'],
 ['Local councils (England)','Select a financial year; older official outturn workbooks are available','records.html?view=councils','https://www.gov.uk/government/collections/local-authority-revenue-expenditure-and-financing'],
 ['Public contracts','Select a saved notice window; an award notice is not a payment','records.html?view=contracts','https://www.gov.uk/contracts-finder'],
 ['Party funding totals','Select a published quarter; official data from 2001, with later Northern Ireland coverage','records.html?view=donations','https://www.electoralcommission.org.uk/political-registration-and-regulation/financial-reporting/donations-and-loans/donations-accepted'],
 ['Named donors','Select a saved quarter; use the original register for missing periods','records.html?view=donors','https://www.electoralcommission.org.uk/political-registration-and-regulation/financial-reporting/political-finance-online'],
 ['Ministerial expenses','Select a year with reviewed declarations; older returns are held by the departments','ministerial.html','https://www.gov.uk/search/all?keywords=ministerial+overseas+travel+hospitality&order=updated-oldest'],
 ['Financial interests','Select a captured register on an MP profile; historical registers are separately published','mps.html','https://www.parliament.uk/mps-lords-and-offices/standards-and-financial-interests/parliamentary-commissioner-for-standards/registers-of-interests/register-of-members-financial-interests/'],
 ['Votes and statements','Original Parliament records remain accessible by date','mps.html','https://hansard.parliament.uk/search/Divisions'],
 ['Evidence and corrections','Select the year of reviewed records or inspect saved editions','records.html?view=evidence','https://www.parliamentarycompliance.org.uk/our-investigations'],
 ['Connections','Cross-referenced records retain their original dates','connections.html','https://www.gov.uk/government/publications/ministers-overseas-travel-and-meetings-publication-guidance/ministers-overseas-travel-and-meetings-publication-guidance'],
 ['Statistics and inflation','Historical published spending, coverage and available consenting-visitor aggregates','statistics.html','https://www.ons.gov.uk/economy/inflationandpriceindices/timeseries/d7bt/mm23/data']
];
const labels={'government':'National spending','government-detail':'Detailed national spending','departments':'Government departments','councils':'Local councils','contracts':'Contracts & recipients','donations':'Party funding totals','donors':'Named donors','interests':'Registered financial interests','inflation':'Inflation reference','corrections':'Data corrections','connections':'Connections','ministerial':'Ministerial expenses','evidence':'Evidence archive'};
const node=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e};
const a=(href,text)=>{const link=node('a',text);link.href=href;return link};
for(const [title,note,local,official] of groups){
 const card=node('article','');card.className='pane';
 card.append(node('h3',title),node('p',note),a(local,'Explore on PoundLens →'),a(official,'Official sources ↗'));$('historical-sources').append(card);
}
const sel=$('history-dataset');
for(const [k,label] of Object.entries(labels))sel.append(new Option(label,k));
const requested=new URLSearchParams(location.search).get('dataset');if(Object.hasOwn(labels,requested))sel.value=requested;
historyEntries().then(entries=>{
 function render(){
  const list=$('history-list');list.replaceChildren();
  const rows=entries.filter(e=>!sel.value||e.dataset===sel.value);
  if(!rows.length){list.append(node('p','No saved editions for this selection yet. Use the official sources above for earlier records.'));return}
  for(const e of rows){
   const item=node('article','');item.className='history-edition';
   item.append(node('h3',labels[e.dataset]),node('p',e.label));
   if(['departments','councils','contracts','donations','donors'].includes(e.dataset))item.append(a('records.html?'+new URLSearchParams({view:e.dataset,edition:e.sha256}),'Explore this edition →'));
   if(e.dataset==='ministerial'){
    const button=node('button','View reviewed disclosures');button.type='button';button.className='secondary';
    const results=node('div','');results.hidden=true;
    button.onclick=async()=>{
     if(!results.hidden){results.hidden=true;button.textContent='View reviewed disclosures';return}
     results.hidden=false;button.textContent='Hide disclosures';results.textContent='Loading reviewed declarations…';
     try{
      const d=await readHistory(e);
      const filters=node('div','');filters.className='gov-fields';
      const search=node('input','');search.type='search';search.placeholder='Search person, event or destination';search.setAttribute('aria-label','Search archived disclosures');
      const year=node('select','');year.setAttribute('aria-label','Financial year');year.append(new Option('All financial years',''),...[...new Set(d.records.map(r=>r.year))].sort().reverse().map(y=>new Option(y.replace('-','–'),y)));
      const type=node('select','');type.setAttribute('aria-label','Disclosure type');type.append(new Option('All disclosures',''),new Option('Public spending','travel'),new Option('Hospitality received','hospitality'));
      filters.append(search,year,type);const cards=node('div','');cards.className='record-list';const count=node('p','');const more=node('button','Show more');more.className='secondary';more.type='button';let limit=25;
      function render(reset=false){
       if(reset)limit=25;
       const q=search.value.trim().toLowerCase(),rows=d.records.filter(r=>(!year.value||r.year===year.value)&&(!type.value||r.kind===type.value&&!['nil','not-applicable'].includes(r.state))&&[r.name,r.title,r.destination,r.provider].join(' ').toLowerCase().includes(q));
       cards.replaceChildren();count.textContent=rows.length+' matching archived declarations';
       for(const r of rows.slice(0,limit)){
        const card=node('article','');const source=d.sources[r.sourceId];const value=Number.isSafeInteger(r.total)?new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'}).format(r.total/100):r.state==='format-review'&&Number.isFinite(r.approxPounds)?'Approx. £'+r.approxPounds.toLocaleString('en-GB')+' · source requires review':r.state==='arithmetic-review'&&Number.isSafeInteger(r.reportedTotal)?new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'}).format(r.reportedTotal/100)+' · does not reconcile':r.state==='nil'?'Nothing declared':r.state==='not-applicable'?'Not applicable':'Exact value unavailable';
        card.append(node('h4',r.name+' — '+r.title),node('p',(r.date||source?.period||'Date unavailable')+' · '+r.year),node('p',(r.kind==='travel'?'Public travel cost: ':'Declared hospitality value: ')+value));
        if(r.provider)card.append(node('p','Provided by '+r.provider));if(r.destination)card.append(node('p','Destination: '+r.destination));
        if(source?.url&&/^https:\/\/www\.gov\.uk\//.test(source.url))card.append(a(source.url,'Original table · row '+r.row+' ↗'));
        if(/^\d+$/.test(r.personId||'')&&d.people?.[r.personId]?.house==='Commons')card.append(a('mps.html?'+new URLSearchParams({mp:r.personId,year:r.year}),'MP expense profile →'));
        cards.append(card);
       }
       more.hidden=rows.length<=limit;
      }
      search.oninput=()=>render(true);year.onchange=()=>render(true);type.onchange=()=>render(true);more.onclick=()=>{limit+=25;render()};results.replaceChildren(filters,count,cards,more);render();
     }catch(e){results.textContent='This archive could not be loaded.'}
    };
    item.append(button,results);
   }
   const download=a(archivePath(e),'Download source-backed JSON');download.download=e.dataset+'.json';item.append(download);
   list.append(item);
  }
 }
 sel.onchange=render;render();
}).catch(()=>$('history-list').textContent='The saved-edition catalogue could not be loaded. Official historical sources are still linked above.');
