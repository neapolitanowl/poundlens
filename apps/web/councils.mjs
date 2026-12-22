const $=id=>document.getElementById(id),node=(tag,text)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;return e};
const link=(url,text)=>{const e=node('a',text);e.href=url;return e};
const validCode=c=>/^[EWSN]\d{8}$/.test(c||'');
const fetchJSON=async p=>{const r=await fetch(p,{cache:'no-cache'});if(!r.ok)throw Error('Data unavailable');return r.json()};
const money=n=>Number.isSafeInteger(n)?new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP',maximumFractionDigits:0}).format(n):'Not published';
const region={
 E:['England','https://www.gov.uk/government/collections/local-authority-revenue-expenditure-and-financing'],
 S:['Scotland','https://www.gov.scot/collections/local-government-finance-statistics/'],
 W:['Wales','https://stats.gov.wales/en-GB/213aeb99-18eb-42c9-b00e-e4b716e82cdf/start'],
 N:['Northern Ireland','https://www.communities-ni.gov.uk/articles/contact-your-council']
};
let directory={},sourceDirectory={},current=null,councilData=null,seq=0,figSeq=0;
const query=new URLSearchParams(location.search);
const key=s=>s.toLocaleLowerCase('en-GB').replace(/[^a-z0-9]+/g,' ').trim();
const postcode=s=>/^(?:GIR0AA|[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]{2})$/.test(s.toUpperCase().replace(/\s/g,''));
function list(matches){
 const out=$('council-matches');out.replaceChildren();
 for(const [code,name] of matches){
  const b=node('button',name+' · '+region[code[0]][0]+' →');b.type='button';b.className='secondary';b.onclick=()=>open(code,name);out.append(b);
 }
 $('council-status').textContent=matches.length?matches.length+' matching council'+(matches.length===1?'':'s')+'.':'No council found. Try a full UK postcode, council name or nearby town.';
}
async function search(){
 const q=$('council-search').value.trim(),n=++seq;
 if(!q){list(Object.entries(sourceDirectory).sort((a,b)=>a[1].localeCompare(b[1])));return}
 if(postcode(q)){
  $('council-status').textContent='Finding local authorities…';
  try{
   const r=await fetch('https://api.postcodes.io/postcodes/'+encodeURIComponent(q.toUpperCase().replace(/\s/g,'')),{credentials:'omit',referrerPolicy:'no-referrer'});
   if(!r.ok)throw Error('Postcode not found');
   const d=(await r.json()).result;
   if(n!==seq)return;
   const candidates=[[d.codes?.admin_district,d.admin_district],[d.codes?.admin_county,d.admin_county]];
   const found=[...new Map(candidates.filter(([code,name])=>validCode(code)&&name))];
   for(const [code,name] of found)sourceDirectory[code]=name;
   list(found);if(found.length===1)open(...found[0]);
  }catch(e){if(n===seq)$('council-status').textContent='Postcode lookup failed. Try the council name or a valid full postcode.'}
  }else{
  const direct=Object.entries(sourceDirectory).filter(([code,name])=>key(name).includes(key(q))||code===q.toUpperCase());
  if(direct.length){list(direct.sort((a,b)=>a[1].localeCompare(b[1])));return}
  $('council-status').textContent='Looking up area…';
  try{
   const prefix=/^[A-Z]{1,2}\d[A-Z\d]?(?:\s?\d[A-Z]?)?$/i.test(q);
   const endpoint=prefix?'postcodes':'places';
   const r=await fetch('https://api.postcodes.io/'+endpoint+'?'+new URLSearchParams({q,limit:100}),{credentials:'omit',referrerPolicy:'no-referrer'});
   if(!r.ok)throw Error('Lookup failed');const data=(await r.json()).result||[];
   if(n!==seq)return;
   const found=new Map();
   for(const place of data){
    if(prefix){for(const [code,name] of [[place.codes?.admin_district,place.admin_district],[place.codes?.admin_county,place.admin_county]])if(validCode(code)&&name){sourceDirectory[code]=name;found.set(code,name)}}
    else for(const name of [place.district_borough,place.county_unitary])if(name)for(const [code,label] of Object.entries(sourceDirectory))if(region[code[0]][0]===place.country&&key(name)===key(label))found.set(code,label);
   }
   list([...found]);if(prefix&&data.length===100)$('council-status').textContent+=' First 100 postcode matches only; enter more characters.';
  }catch{if(n===seq)$('council-status').textContent='Area lookup unavailable. Try a council name or full postcode.'}
 }
}
async function figures(){
 const n=++figSeq,c=current;if(!c)return;
 const year=$('council-year').value,box=$('council-figures');box.replaceChildren();
 if(!year){box.append(node('p','No compatible figures have been ingested for this council. Open its official finance records below.'));return}
 try{
  let data;
  try{data=await fetchJSON('data/councils/'+c.code+'/'+year+'.json')}catch{
   councilData??=await fetchJSON('transparency/councils.json');
   let snap=councilData.years[year];if(!snap){try{snap=await fetchJSON('transparency/council-sources/years/'+year+'.json')}catch{}}const row=snap?.rows.find(r=>r.ons===c.code);
   if(!row)throw Error('No matching council');
   data={source:snap.source,labels:snap.labels||councilData.labels,values:row.values,certification:row.certification};
  }
  if(n!==figSeq)return;
  for(const [i,label] of data.labels.entries()){
   const card=node('article');card.className='stat';card.append(node('span',label),node('strong',money(data.values[i])));box.append(card);
  }
  const a=link(data.source,'Original official revenue outturn workbook ↗');box.append(a);
 }catch(e){if(n===figSeq)box.append(node('p','No published value is available in this snapshot. The original sources remain accessible.'))}
}
async function open(code,name){
 if(!validCode(code))return;
 current={code,name};const result=directory[code];
 $('council-detail').hidden=false;$('council-name').textContent=name;
 const ys=$('council-year');ys.replaceChildren();
 const years=result?.years||[];for(const y of years)ys.append(new Option(y.replace('-','–'),y));
 if(!years.length)ys.append(new Option('No ingested years',''));
 if(years.includes(query.get('year')))ys.value=query.get('year');
 $('council-coverage').textContent=years.length?'PoundLens has '+years.length+' financial years of compatible service spending, from '+years.at(-1)+'. Earlier figures may be available from the official sources.':'Pending ingest. No comparable figures are available here. This does not indicate zero spending.';
 const sources=$('council-sources');sources.replaceChildren(link(region[code[0]][1],region[code[0]][0]+(code[0]==='N'?' official council directory ↗':' official finance publications ↗')),link('https://www.gov.uk/find-local-council','Find the council website ↗'),link('https://www.data.gov.uk/search?q='+encodeURIComponent(name+' councillor allowances'),'Search published councillor allowances ↗'),link('https://www.data.gov.uk/search?q='+encodeURIComponent(name+' expenditure'),'Search published expenditure transactions ↗'));
 if(name.toLowerCase().includes('rochdale'))sources.append(link('https://www.data.gov.uk/dataset/31c14f68-550e-49c9-bbfe-c72e0c3d2b19/payments-to-councillors','Rochdale councillor payments (official historical files) ↗'));
 const update=()=>{const u=new URL(location.href);u.search='';u.searchParams.set('council',code);if(ys.value)u.searchParams.set('year',ys.value);history.replaceState({},'',u);figures()};
 ys.onchange=update;update();$('council-detail').scrollIntoView({block:'start'});
}
$('council-form').onsubmit=e=>{e.preventDefault();search()};
$('council-clear').onclick=()=>{$('council-search').value='';$('council-matches').replaceChildren();$('council-status').textContent='';$('council-detail').hidden=true;current=null;seq++;figSeq++;history.replaceState({},'',location.pathname)};
(async()=>{
 const ons=await fetchJSON('transparency/council-sources/authorities.json');sourceDirectory={...ons.authorities};
 try{directory=(await fetchJSON('data/councils/index.json')).councils}catch{
  try{councilData=await fetchJSON('transparency/councils.json');for(const [year,snap] of Object.entries(councilData.years))for(const r of snap.rows){if(!validCode(r.ons))continue;const e=directory[r.ons]??={name:r.name,years:[]};e.years.push(year)}const history=await fetchJSON('transparency/council-sources/index.json');for(const [year,e] of Object.entries(history.years))if(e.file){const snap=await fetchJSON('transparency/council-sources/'+e.file);for(const r of snap.rows){const d=directory[r.ons]??={name:r.name,years:[]};if(!d.years.includes(year))d.years.push(year)}}for(const e of Object.values(directory))e.years.sort().reverse()}catch{}
 }
 for(const [id,d] of Object.entries(directory))sourceDirectory[id]??=d.name;
 const id=query.get('council');if(validCode(id)&&sourceDirectory[id])open(id,sourceDirectory[id]);
 else $('council-status').textContent='Search '+Object.keys(sourceDirectory).length+' current and recorded historical council codes.';
})().catch(()=>{$('council-status').textContent='Council directory unavailable. Postcode lookup remains available.'});
