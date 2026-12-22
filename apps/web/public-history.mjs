// A content-addressed catalogue is the sole source of archived paths.
export const archiveDatasets=Object.freeze(['government','government-detail','departments','councils','contracts','donations','donors','interests','inflation','corrections','connections','ministerial','evidence']);
export function validHistoryEntry(e){
 return e&&archiveDatasets.includes(e.dataset)&&typeof e.sha256==='string'&&/^[a-f0-9]{64}$/.test(e.sha256)&&typeof e.label==='string'&&e.label.length>0&&e.label.length<=500;
}
export function archivePath(e){
 if(!validHistoryEntry(e))throw Error('Invalid historical snapshot');
 return 'transparency/history/'+e.dataset+'-'+e.sha256+'.json';
}
let catalogue;
export async function historyEntries(kind){
 catalogue??=fetch('transparency/history/index.json',{cache:'no-cache'}).then(async r=>{
  if(!r.ok)throw Error('History catalogue unavailable');
  const d=await r.json();
  if(d.schema!==1||!Array.isArray(d.entries)||!d.entries.every(validHistoryEntry))throw Error('Invalid history catalogue');
  return d.entries;
 }).catch(e=>{catalogue=null;throw e});
 const all=await catalogue;
 return all.filter(e=>!kind||e.dataset===kind).slice().reverse();
}
export async function readHistory(entry){
 const r=await fetch(archivePath(entry),{cache:'force-cache'});
 if(!r.ok)throw Error('Archived snapshot unavailable');
 const d=await r.json();
 if(d.schema!==1&&!(entry.dataset==='interests'&&d.schema===2))throw Error('Unsupported archive schema');
 return d;
}
export function yearOfDate(date){
 const m=/^(\d{4})-(\d{2})-\d{2}$/.exec(date||'');
 if(!m||+m[2]<1||+m[2]>12)return '';
 const y=+m[1]-(+m[2]<4?1:0);
 return y+'-'+String((y+1)%100).padStart(2,'0');
}
