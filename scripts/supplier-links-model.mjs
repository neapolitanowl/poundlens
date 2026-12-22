// Exact published names only. Legal suffix expansion does not equate entities.
export const organisationKey=s=>String(s??'').normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ').replace(/\bltd\.?$/,'limited');
const valid=s=>/^\d{4}-\d{2}-\d{2}$/.test(s??'');
const https=s=>{try{return new URL(s).protocol==='https:'}catch{return false}};
export function supplierLinks({awards,donations,interests,people,events=[],affiliations=[]}){
 const contracts=new Map(),donorMap=new Map(),interestMap=new Map(),eventMap=new Map();
 const push=(map,k,v)=>{if(!map.has(k))map.set(k,[]);map.get(k).push(v)};
 for(const a of awards)if(a.status==='active'&&https(a.url)&&valid(a.noticeDate))contracts.set(JSON.stringify([a.source,a.ocid,a.awardId]),a);
 for(const d of donations)if(https(d.source)&&valid(d.received)&&Number.isSafeInteger(d.amount)&&d.amount>0)push(donorMap,organisationKey(d.name),d);
 for(const [id,rows] of Object.entries(interests)){
  const person=people[id];if(!person)continue;
  for(const r of rows){
   const f=r.details?.fields||{},pairs=[['PayerName','Named payer'],['DonorName','Named donor'],['DonorCompanyName','Named donor company'],['CompanyName','Company interest']];
   const seen=new Set();
   const add=(name,relationship)=>{const k=organisationKey(name);if(!k||seen.has(k))return;seen.add(k);push(interestMap,k,{person,memberId:id,recordId:r.id,category:r.category,relationship,date:r.published,registered:r.registered,source:'https://interests-api.parliament.uk/api/v2/Interests/'+r.id})};
   for(const [field,relationship] of pairs)add(f[field],relationship+(field==='PayerName'&&f.JobTitle?' · '+f.JobTitle:''));
   for(const d of r.details?.donors||[])if(d.fields?.IsPrivateIndividual!==true)add(d.fields?.Name,'Named source of declared support');
  }
 }
 for(const e of events)if(e.provider&&e.person&&valid(e.date)&&https(e.source))push(eventMap,organisationKey(e.provider),e);
 const supplierAwards=new Map();
 for(const a of contracts.values())for(const name of new Set(a.suppliers||[])){const k=organisationKey(name);if(k.length>=4)push(supplierAwards,k,{name,source:a.source,url:a.url,title:a.title,buyer:a.buyer,noticeDate:a.noticeDate,awardDate:a.awardDate||null,amount:Number.isSafeInteger(a.amount)?a.amount:null,currency:a.currency||null,suppliers:a.suppliers})}
 const groups=[];
 for(const [k,rows] of supplierAwards){
  const direct=(donorMap.get(k)||[]).filter(x=>/company|partnership|trade union|association|society|organisation/i.test(x.donorStatus));
  const declarations=interestMap.get(k)||[],events=eventMap.get(k)||[];
  const directors=affiliations.filter(a=>organisationKey(a.supplier)===k&&https(a.source)&&valid(a.start)&&(!a.end||valid(a.end))).flatMap(a=>{
   const matches=(donorMap.get(organisationKey(a.person))||[]).filter(d=>/individual/i.test(d.donorStatus)&&d.received>=a.start&&(!a.end||d.received<=a.end));
   return matches.length?[{...a,donations:matches}]:[];
  });
  if(!direct.length&&!declarations.length&&!directors.length&&!events.length)continue;
  groups.push({name:rows[0].name,key:k,awards:rows.sort((a,b)=>b.noticeDate.localeCompare(a.noticeDate)),donations:direct.sort((a,b)=>b.received.localeCompare(a.received)),interests:declarations.sort((a,b)=>String(b.date).localeCompare(String(a.date))),affiliations:directors,events:events.sort((a,b)=>b.date.localeCompare(a.date))});
 }
 return {schema:1,scope:{awardCount:contracts.size,donations:donations.length,interestCount:Object.values(interests).reduce((a,r)=>a+r.length,0),noticeFrom:[...contracts.values()].map(x=>x.noticeDate).sort()[0]||null,noticeTo:[...contracts.values()].map(x=>x.noticeDate).sort().at(-1)||null,eventRecords:events.length,affiliationsReviewed:affiliations.length},groups:groups.sort((a,b)=>a.name.localeCompare(b.name))};
}
