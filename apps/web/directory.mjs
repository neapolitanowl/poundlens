// Directory search is separate from expense rows, totals, CSV exports and comparisons.
const normalise=s=>String(s??'').normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('en-GB').replace(/['’]/g,'');
export function directoryMatches(query,...values){
 const terms=normalise(query).trim().split(/\s+/).filter(Boolean);
 return terms.length>0&&terms.every(term=>values.some(value=>normalise(value).includes(term)));
}
export function historicalDirectory(trends,modern,query,includeIds=[]){
 const grouped=new Map();
 const add=(id,year,name,seat,party)=>{
  id=String(id);
  if(!grouped.has(id))grouped.set(id,[]);
  grouped.get(id).push({year,name,seat,party});
 };
 for(const [id,rows] of Object.entries(trends??{}))for(const row of rows)add(id,row[0],row[4],row[5]);
 for(const row of modern??[])add(row.id,row.year,row.name,row.seat,row.party);
 const also=new Set(includeIds); const numeric=/^\d+$/.test(String(query).trim());
 return [...grouped].filter(([id,rows])=>also.has(id)||(numeric?id===String(query).trim():rows.some(r=>directoryMatches(query,id,r.name,r.seat,r.party))))
  .map(([id,rows])=>{rows.sort((a,b)=>b.year.localeCompare(a.year));return {id,name:rows[0].name,seat:rows[0].seat,years:[...new Set(rows.map(r=>r.year))]}})
  .sort((a,b)=>a.name.localeCompare(b.name,'en-GB')||a.id.localeCompare(b.id));
}
export function mergeDirectory(history,current,year,selectedYearIds){
 const map=new Map(history.map(h=>[h.id,{...h,years:[...h.years]}]));
 for(const person of current){
  const h=map.get(person.id);
  map.set(person.id,{id:person.id,name:person.name,seat:person.seat,current:person,years:h?.years??[]});
 }
 return [...map.values()].map(p=>({...p,hasSelectedRecord:selectedYearIds.has(p.id)||p.years.includes(year)}))
  .sort((a,b)=>a.name.localeCompare(b.name,'en-GB')||a.id.localeCompare(b.id));
}
export function currentMember(value){
 const m=value?.latestHouseMembership;
 if(!Number.isSafeInteger(value?.id)||value.id<=0||m?.house!==1||m.membershipEndDate!==null||typeof value.nameDisplayAs!=='string'||!value.nameDisplayAs.trim())return null;
 return {id:String(value.id),name:value.nameDisplayAs,seat:String(m.membershipFrom??''),party:String(value.latestParty?.name??''),start:m.membershipStartDate??null,source:'live'};
}
// The official Parliament history already stored with our financial snapshots
// includes open Commons constituency terms independently of paid claims.
export function snapshotDirectory(profiles,asOf,query){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(asOf??''))return [];
 const active=rows=>(rows??[]).filter(r=>r.start_date<=asOf&&(r.end_date===null||r.end_date>asOf)).sort((a,b)=>b.start_date.localeCompare(a.start_date))[0];
 const people=[];
 for(const [id,p] of Object.entries(profiles??{})){
  if(!/^\d+$/.test(id))continue;
  const seat=active(p.seats),name=active(p.names),party=active(p.parties);
  if(!seat||!name||typeof name.display_name!=='string')continue;
  const matching=/^\d+$/.test(String(query).trim())?id===String(query).trim():directoryMatches(query,id,name.display_name,seat.constituency,party?.party_name);
  if(matching)people.push({id,name:name.display_name,seat:seat.constituency,party:party?.party_name??'Not recorded',start:seat.start_date,source:'snapshot',asOf});
 }
 return people;
}
export const parliamentDirectoryUrl='https://members.parliament.uk/members/commons';
export async function searchCurrentMembers(query,{fetcher=globalThis.fetch,signal}={}){
 const term=String(query).trim().slice(0,120);
 if(term.length<2)return {people:[],incomplete:false};
 const base='https://members-api.parliament.uk/api/Members/';
 async function request(url){const r=await fetcher(url,{signal,credentials:'omit',referrerPolicy:'no-referrer'});if(!r.ok)throw Error('Parliament HTTP '+r.status);return r.json()}
 if(/^\d+$/.test(term)){
  const data=await request(base+encodeURIComponent(term));
  const p=currentMember(data.value);
  return {people:p?[p]:[],incomplete:false};
 }
 // Use separate name and constituency queries. Do not infer membership from search labels.
 const results=await Promise.allSettled(['Name','Location'].map(async key=>{
  const params=new URLSearchParams({House:'1',IsCurrentMember:'true',take:'20',[key]:term});
  const first=await request(base+'Search?'+params);const items=[...(first.items||[])];let incomplete=!Array.isArray(first.items);
  const count=Number(first.totalResults)||items.length;
  // The Members API limits pages to twenty; fetch every matching page.
  for(let skip=20;skip<count;skip+=20){
   params.set('skip',String(skip));
   try{const next=await request(base+'Search?'+params);if(!next.items?.length){incomplete=true;break}items.push(...next.items)}catch{incomplete=true;break}
  }
  return {items,totalResults:count,incomplete};
 }));
 if(results.every(r=>r.status==='rejected'))throw Error('Parliament directory unavailable');
 const map=new Map();let incomplete=false;
 for(const [index,r] of results.entries()){
  if(r.status==='rejected'){incomplete=true;continue}
  if(!Array.isArray(r.value.items)){incomplete=true;continue}
  if(r.value.incomplete||Number(r.value.totalResults)>r.value.items.length)incomplete=true;
  for(const item of r.value.items){const p=currentMember(item?.value);if(p&&(index===1||directoryMatches(term,p.name,p.seat,p.id,p.party)))map.set(p.id,p)}
 }
 return {people:[...map.values()],incomplete};
}
