// A deliberately conservative evidence graph. Explicit reviewed event IDs, never inferred similarity.
import {readFileSync,writeFileSync} from 'node:fs';
import {records,sources,contexts,people} from '../apps/web/ministerial-records.mjs';
import {cryptoContext} from '../apps/web/donor-model.mjs';
export function buildConnections(){
 const events=new Map();
 for(const r of records){
  if(!r.event||!sources[r.sourceId]||!r.date||!r.personId)continue;
  if(!events.has(r.event))events.set(r.event,[]);
  events.get(r.event).push(r);
 }
 const trails=[];
 for(const [id,rows] of events){
  if(rows.length<2)continue;
  const members=[...new Set(rows.map(r=>r.personId))];
  // Explicit event tags are reviewed manually; dates must still be compatible (same event within seven days).
  const dates=rows.map(r=>Date.parse(r.date));
  if(dates.some(x=>!Number.isFinite(x))||Math.max(...dates)-Math.min(...dates)>7*86400000)continue; // broad topic, not a single confirmed event window
  trails.push({id,type:'documented-event',confidence:'reviewed event label and date window',title:rows[0].title,date:rows.map(r=>r.date).sort()[0],people:members.map(id=>({id,name:people[id]?.name||rows.find(r=>r.personId===id).name})),records:rows.map(r=>({id:r.id,personId:r.personId,name:r.name,date:r.date,kind:r.kind,title:r.title,provider:r.provider||null,total:r.state==='published'?r.total:null,approxPounds:r.state==='format-review'?r.approxPounds??null:null,state:r.state,source:sources[r.sourceId].url,sourceRow:r.row})),contexts:contexts.filter(c=>c.event===id).map(c=>({id:c.id,title:c.title,url:c.url})),caveat:'Same documented event. Reported public travel costs and estimated hospitality values are different measures; do not add them or infer misconduct.'});
 }
 trails.sort((a,b)=>a.id==='world-cup-atlanta'?-1:b.id==='world-cup-atlanta'?1:a.id.localeCompare(b.id));
 const donors=JSON.parse(readFileSync(new URL('../apps/web/transparency/donors.json',import.meta.url))).rows.filter(r=>cryptoContext.references.includes(r.reference));
 if(donors.length!==cryptoContext.references.length||donors.some(r=>r.party!==cryptoContext.party||r.type!=='Cash'||r.received<=cryptoContext.meeting))throw Error('Funding timeline evidence mismatch');
 return {schema:1,trails,timeline:{...cryptoContext,donations:donors.map(({reference,donor,party,unit,amount,received,accepted})=>({reference,donor,party,unit,amount,received,accepted})),type:'documented-chronology',confidence:'separately documented records; no causal inference'}};
}
if(process.argv[1]?.endsWith('build-connections.mjs')){
 const output=new URL('../apps/web/transparency/cross_references.json',import.meta.url);
 const content=JSON.stringify(buildConnections(),null,2)+'\n';
 if(process.argv.includes('--check')){if(readFileSync(output,'utf8')!==content)throw Error('Connection graph is stale');}
 else writeFileSync(output,content);
}
