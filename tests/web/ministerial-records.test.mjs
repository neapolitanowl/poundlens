import test from 'node:test';
import assert from 'node:assert/strict';
import {records,sources,people,contexts,filterRecords,totals,relevantRecords,relevantContexts,relatedRecords,memberCount,ministerialUrl,memberUrl} from '../../apps/web/ministerial-records.mjs';
test('each reviewed source has all unique original rows and HTTPS provenance',()=>{
 assert.equal(records.length,40);assert.equal(new Set(records.map(r=>r.id)).size,records.length);
 for(const [id,s] of Object.entries(sources)){
  assert.match(s.url,/^https:\/\/www\.gov\.uk\/csv-preview\//);
  assert.deepEqual(records.filter(r=>r.sourceId===id).map(r=>r.row).sort((a,b)=>a-b),Array.from({length:s.rows},(_,i)=>i+1));
 }
 for(const r of records){
  if(r.personId)assert.ok(people[r.personId]);
  if(r.state==='published'){
   assert.ok(Number.isSafeInteger(r.total));
   if(r.kind==='travel'&&r.associated!==null)assert.equal(r.total,r.travel+r.associated);
  }else assert.equal(r.total,null);
  if(r.kind==='hospitality'&&r.state==='published')assert.ok(r.provider);
 }
});
test('reviewed Nandy records retain raw amount formatting, separate hospitality, and no reported group-total double count',()=>{
 const rows=relevantRecords('4082');assert.equal(rows.length,5);
 const world=rows.find(r=>r.sourceId==='dcmsQ2');assert.equal(world.state,'format-review');assert.equal(world.rawTotal,'£9,919,24');assert.equal(world.total,null);assert.equal(world.approxPounds,9919);
 assert.deepEqual(totals(rows),{travel:1266553,hospitality:220600,travelCount:1,hospitalityCount:3,pending:0,formatReview:1,nil:0});
 assert.equal(rows.find(r=>r.provider==='FIFA').total,95000);
 assert.equal(rows.find(r=>r.provider==='Motorsport UK').total,120000);
 assert.equal(relevantContexts('4082').length,2);
 assert.equal(contexts.find(c=>c.id==='world-cup-news').kind,'reporting');
});
test('linked events use exact curated keys and verified people rather than inferred financial connections',()=>{
 const trip=records.find(r=>r.id==='dcmsQ2-1');
 assert.deepEqual(relatedRecords(trip).map(r=>r.id),['dcmsJuly-3']);
 const grand=records.find(r=>r.id==='dcmsJuly-1');assert.deepEqual(relatedRecords(grand).map(r=>r.personId),['4607']);
 assert.equal(relevantContexts('1427')[0].id,'media-licence');
 assert.equal(relevantRecords('unknown').length,0);
 assert.equal(memberCount('4491'),0);assert.equal(totals(relevantRecords('4491')).nil,2);
 assert.equal(filterRecords({query:'Wigan',kind:'hospitality'}).length,3);
 assert.equal(filterRecords({query:'FIFA',id:'4082'}).length,1);
 assert.equal(filterRecords({event:'world-cup-atlanta'}).length,2);
 assert.equal(filterRecords({id:'4514',kind:'travel'}).length,3);
});
test('shareable links preserve verified identity and encode user text',()=>{
 assert.equal(new URL(ministerialUrl('4082','Lisa Nandy'),'https://example.com/').searchParams.get('mp'),'4082');
 assert.equal(new URL(memberUrl('4082','Lisa Nandy'),'https://example.com/').searchParams.get('q'),'Lisa Nandy');
 assert.equal(new URL(ministerialUrl('4082','x&mp=999'),'https://example.com/').searchParams.get('mp'),'4082');
});
