import test from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {records,sources,people,contexts,filterRecords,totals,relevantRecords,relevantContexts,relatedRecords,memberCount,ministerialUrl,memberUrl,partyOf,breakdown,sameProvider,topicOf,fundingEvidence,fundingMarkup,trailCaveat,travelDeparture} from '../../apps/web/ministerial-records.mjs';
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

test('every reviewed declaration distinguishes the benefit and the known public funding evidence',()=>{
 for(const r of records){
  const e=fundingEvidence(r);
  if(['nil','not-applicable'].includes(r.state)){
   assert.equal(e.kind,'no-item');assert.equal(fundingMarkup(r),'');continue;
  }
  const facts=Object.fromEntries(e.facts),html=fundingMarkup(r);
  if(r.kind==='hospitality'){
   assert.equal(e.kind,'provider-benefit');
   assert.equal(facts['What was received'],r.title);
   assert.equal(facts['Provided by'],r.provider);
   assert.deepEqual(Object.keys(facts),['What was received','Provided by']);
   assert.equal(e.short,'Provided by '+r.provider);
   assert.match(e.note,/not a confirmed public expense/);
   assert.equal(e.amountLabel,'Declared value of benefit received');
  }else{
   assert.equal(e.kind,'public-travel');
   assert.equal(facts['Public spending reported by'],sources[r.sourceId].department);
   assert.deepEqual(Object.keys(facts),['What was provided','Public spending reported by']);
   assert.equal(e.label,'Public spending · government travel');
  }
  assert.doesNotMatch(html,/not cash paid|£0\.00|government did not pay|Government paid for this item\?|Government paid directly\?|Minister paid and was reimbursed\?|Not established by this declaration|Payment method not specified/i);
 }
 const fifa=records.find(r=>r.id==='dcmsJuly-3'),trip=records.find(r=>r.id==='dcmsQ2-1');
 assert.deepEqual(fundingEvidence({...fifa,provider:null}).facts,[['What was received',fifa.title]]);
 assert.equal(fifa.total,95000);assert.equal(fifa.provider,'FIFA');
 assert.match(fundingMarkup(fifa),/Provided by.*FIFA/);
 assert.equal(trip.total,null);assert.equal(trip.approxPounds,9919);
 assert.match(trailCaveat([fifa,trip]),/Do not add/);
 assert.match(trailCaveat([fifa]),/Separate benefits received/);
 assert.match(trailCaveat([trip]),/Separate government travel/);
 assert.doesNotMatch(fundingMarkup({...fifa,provider:'<script>alert(1)</script>'}),/<script>/);
});

test('each connected declaration matches the exact underlying source, row and amount',()=>{
 const snapshot=JSON.parse(readFileSync(new URL('../../apps/web/transparency/cross_references.json',import.meta.url),'utf8'));
 for(const trail of snapshot.trails)for(const r of trail.records){
  const match=records.find(m=>m.id===r.id);
  assert.ok(match,r.id);
  assert.equal(match.kind,r.kind);assert.equal(match.row,r.sourceRow);
  assert.equal(sources[match.sourceId].url,r.source);
  assert.equal(match.total,r.total);
  assert.equal(match.approxPounds??null,r.approxPounds??null);
  assert.ok(fundingMarkup(match).includes('funding-evidence'));
 }
});

test('London is an explicitly assumed reference, never a source-record change',()=>{
 const trip=records.find(r=>r.id==='dcmsQ2-1'),before=JSON.stringify(records);
 assert.deepEqual(travelDeparture(trip),{place:'London',assumed:true});
 assert.deepEqual(travelDeparture({...trip,origin:'Los Angeles'}),{place:'Los Angeles',assumed:false});
 assert.deepEqual(travelDeparture({...trip,origin:'Not specified in reviewed table'}),{place:'London',assumed:true});
 for(const destination of [null,'','Unknown','Not disclosed','N/A','London, UK','Westminster','London Heathrow','Gatwick airport']){
  assert.equal(travelDeparture({...trip,destination}),null);
 }
 assert.equal(travelDeparture({...trip,sourceId:'unreviewed'}),null);
 assert.equal(travelDeparture({...trip,state:'nil'}),null);
 assert.equal(travelDeparture({...trip,state:'not-applicable'}),null);
 assert.equal(travelDeparture(records.find(r=>r.id==='dcmsJuly-3')),null);
 for(const record of records){
  const origin=travelDeparture(record);
  if(origin?.assumed){
   assert.equal(record.kind,'travel');assert.equal(origin.place,'London');
   assert.ok(record.destination);assert.ok(!record.origin);
  }
 }
 assert.equal(JSON.stringify(records),before);
 assert.equal(trip.total,null);assert.equal(trip.rawTotal,'£9,919,24');
});

test('spending type filters show only actual disclosures without changing amounts or other filters',()=>{
 const all=filterRecords(),travel=filterRecords({kind:'travel'}),hospitality=filterRecords({kind:'hospitality'});
 assert.equal(travel.length,40);assert.equal(hospitality.length,54);
 assert.ok(travel.every(r=>r.kind==='travel'&&!['nil','not-applicable'].includes(r.state)));
 assert.ok(hospitality.every(r=>r.kind==='hospitality'&&!['nil','not-applicable'].includes(r.state)));
 assert.equal(totals(travel).travel,totals(all).travel);
 assert.equal(totals(hospitality).hospitality,totals(all).hospitality);
 assert.equal(totals(travel).hospitality,0);assert.equal(totals(hospitality).travel,0);
 assert.equal(filterRecords({status:'nil'}).length,39);
 assert.equal(filterRecords({status:'not-applicable'}).length,5);
 assert.equal(filterRecords({kind:'travel',status:'review'}).length,8);
 assert.deepEqual(filterRecords({id:'4082',event:'world-cup-atlanta',kind:'travel'}).map(r=>r.id),['dcmsQ2-1']);
 assert.deepEqual(filterRecords({id:'4082',event:'world-cup-atlanta',kind:'hospitality'}).map(r=>r.id),['dcmsJuly-3']);
 assert.equal(filterRecords({query:'FIFA',kind:'travel'}).length,0);
 assert.equal(filterRecords({query:'FIFA',kind:'hospitality'}).length,1);
});

test('spending-type ordering keeps every record and orders each type by most recent first',()=>{
 for(const [sort,kind] of [['public-first','travel'],['hospitality-first','hospitality']]){
  const ordered=filterRecords({sort}),first=filterRecords({kind}),second=filterRecords({kind:kind==='travel'?'hospitality':'travel'});
  assert.deepEqual(ordered.slice(0,first.length),first);
  assert.deepEqual(ordered.slice(first.length,first.length+second.length),second);
  assert.ok(ordered.slice(first.length+second.length).every(r=>['nil','not-applicable'].includes(r.state)));
  assert.deepEqual(ordered.map(r=>r.id).sort(),records.map(r=>r.id).sort());
  assert.deepEqual(totals(ordered),totals(records));
 }
});
