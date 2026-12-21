import test from 'node:test';
import assert from 'node:assert/strict';
import {records,sources,people,contexts,filterRecords,totals,relevantRecords,relevantContexts,relatedRecords,memberCount,ministerialUrl,memberUrl,partyOf,breakdown,sameProvider,topicOf} from '../../apps/web/ministerial-records.mjs';
test('each reviewed source has all unique original rows and HTTPS provenance',()=>{
 assert.equal(records.length,138);assert.equal(new Set(records.map(r=>r.id)).size,records.length);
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
 const rows=relevantRecords('4082');assert.equal(rows.length,9);
 const world=rows.find(r=>r.sourceId==='dcmsQ2');assert.equal(world.state,'format-review');assert.equal(world.rawTotal,'£9,919,24');assert.equal(world.total,null);assert.equal(world.approxPounds,9919);
 assert.deepEqual(totals(rows),{travel:1266553,hospitality:245482,travelCount:1,hospitalityCount:7,pending:0,formatReview:1,arithmeticReview:0,nil:0,notApplicable:0});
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
 assert.equal(memberCount('4491'),0);assert.equal(totals(relevantRecords('4491')).nil,4);
 assert.equal(filterRecords({query:'Wigan',kind:'hospitality'}).length,7);
 assert.equal(filterRecords({query:'FIFA',id:'4082'}).length,1);
 assert.equal(filterRecords({event:'world-cup-atlanta'}).length,2);
 assert.equal(filterRecords({id:'4514',kind:'travel'}).length,3);
});
test('shareable links preserve verified identity and encode user text',()=>{
 assert.equal(new URL(ministerialUrl('4082','Lisa Nandy'),'https://example.com/').searchParams.get('mp'),'4082');
 assert.equal(new URL(memberUrl('4082','Lisa Nandy'),'https://example.com/').searchParams.get('q'),'Lisa Nandy');
 assert.equal(new URL(ministerialUrl('4082','x&mp=999'),'https://example.com/').searchParams.get('mp'),'4082');
});

test('expanded source amounts reconcile only when the source arithmetic agrees',()=>{
 const t=totals(records);
 assert.equal(Object.keys(sources).length,15);assert.equal(t.arithmeticReview,5);assert.equal(t.notApplicable,5);
 assert.equal(t.travel,62511514);assert.equal(t.hospitality,1547124);
 for(const r of records.filter(r=>r.state==='arithmetic-review')){
   assert.equal(r.total,null);assert.ok(Number.isSafeInteger(r.reportedTotal));assert.notEqual(r.travel+(r.associated??0),r.reportedTotal);
 }
 for(const dimension of [partyOf,r=>sources[r.sourceId].department,r=>r.personId||r.name]){
   const b=breakdown(records,dimension);assert.equal(b.reduce((n,g)=>n+g.rows,0),records.length);
   assert.equal(b.reduce((n,g)=>n+g.travel,0),t.travel);assert.equal(b.reduce((n,g)=>n+g.hospitality,0),t.hospitality);
 }
});
test('topic, provider, party and event navigation are distinct',()=>{
 const n=records.find(r=>r.id==='dcmsJuly-1');
 assert.ok(sameProvider(n).some(r=>r.id==='businessJuly-10'));
 assert.ok(!relatedRecords(n).some(r=>r.id==='businessJuly-10')); // provider/date alone is not proof of event
 assert.ok(filterRecords({party:'Labour',provider:'Motorsport UK'}).some(r=>r.personId==='4505'));
 assert.equal(filterRecords({event:'nato-ankara'}).length,2);
 assert.equal(filterRecords({status:'review'}).length,8);
 assert.ok(filterRecords({topic:'events'}).every(r=>topicOf(r)==='events'));
 assert.ok(filterRecords({kind:'travel',sort:'amount'})[0].total>=filterRecords({kind:'travel',sort:'amount'})[1].total);
});
