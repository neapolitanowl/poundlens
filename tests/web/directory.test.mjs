import test from 'node:test';
import assert from 'node:assert/strict';
import {historicalDirectory,mergeDirectory,currentMember,searchCurrentMembers,snapshotDirectory} from '../../apps/web/directory.mjs';
import {ministerialTravel,source} from '../../apps/web/ministerial.mjs';

const archive={'1427':[['2016-17',18634838,18641085,129,'Andy Burnham','Leigh CC'],['2017-18',8496430,8496430,36,'Andy Burnham','Leigh CC']], '2345':[['2024-25',10,10,1,'Jane Sample','Example']]};
const modern=[{id:'2345',name:'Jane Sample',seat:'Example',year:'2025-26',paid:100}];
const live={id:1427,nameDisplayAs:'Andy Burnham',latestParty:{name:'Labour'},latestHouseMembership:{house:1,membershipFrom:'Makerfield',membershipEndDate:null,membershipStartDate:'2026-06-18'}};
test('historical names can be found independently of the selected financial year',()=>{
 const found=historicalDirectory(archive,modern,'Andy Burnham');assert.equal(found.length,1);
 assert.equal(found[0].id,'1427');assert.deepEqual(found[0].years,['2017-18','2016-17']);
 const result=mergeDirectory(found,[currentMember(live)],'2026-27',new Set(['2345']));
 assert.equal(result[0].hasSelectedRecord,false);assert.equal(result[0].current.seat,'Makerfield');
 assert.equal(Object.hasOwn(result[0],'paid'),false);assert.equal(modern.length,1);
});
test('current constituencies preserve previously held years; a current member without claims remains discoverable',()=>{
 assert.equal(historicalDirectory(archive,modern,'Makerfield',['1427'])[0].years.length,2);
 const nowOnly={...currentMember(live),id:'9999'};
 const result=mergeDirectory([], [nowOnly], '2026-27',new Set());
 assert.equal(result.length,1);assert.equal(result[0].hasSelectedRecord,false);assert.deepEqual(result[0].years,[]);
 assert.equal(currentMember({...live,latestHouseMembership:{...live.latestHouseMembership,membershipEndDate:'2017-05-03'}}),null);
 assert.equal(currentMember({...live,latestHouseMembership:{...live.latestHouseMembership,house:2}}),null);
});
test('live directory searches name and constituency, deduplicates verified IDs and reports partial failure',async()=>{
 const requests=[];
 const result=await searchCurrentMembers('Andy Burnham',{fetcher:async url=>{
  requests.push(new URL(url));
  return {ok:true,json:async()=>({totalResults:1,items:[{value:live}]})};
 }});
 assert.equal(result.people.length,1);assert.equal(result.people[0].id,'1427');assert.equal(result.incomplete,false);
 for(const u of requests){assert.equal(u.hostname,'members-api.parliament.uk');assert.equal(u.searchParams.get('IsCurrentMember'),'true');assert.equal(u.searchParams.get('House'),'1')}
 assert(requests.some(u=>u.searchParams.has('Name')));assert(requests.some(u=>u.searchParams.has('Location')));
 const partial=await searchCurrentMembers('Makerfield',{fetcher:async url=>{if(String(url).includes('Name='))throw Error('offline');return {ok:true,json:async()=>({totalResults:1,items:[{value:live}]})}}});
 assert.equal(partial.incomplete,true);assert.equal(partial.people[0].id,'1427');
 await assert.rejects(searchCurrentMembers('Andy Burnham',{fetcher:async()=>{throw Error('offline')}}));
 const exact=await searchCurrentMembers('1427',{fetcher:async url=>{assert.match(url,/\/Members\/1427$/);return {ok:true,json:async()=>({value:live})}}});
 assert.equal(exact.people[0].id,'1427');
});
test('Cabinet Office travel return retains all five rows and pending / nil semantics',()=>{
 assert.equal(ministerialTravel.length,5);assert.equal(ministerialTravel.filter(x=>x.total===null).length,2);
 for(const r of ministerialTravel){assert.equal(Number.isSafeInteger(r.total)||r.total===null,true);if(r.associated!==null)assert.equal(r.total,r.travel+r.associated);}
 const burnham=ministerialTravel.filter(r=>r.minister==='Andy Burnham');
 assert.equal(burnham.length,2);assert.equal(burnham.find(r=>r.destination==='New York, USA').total,19391750);
 assert.equal(burnham.find(r=>r.destination==='Kyiv, Ukraine').total,null);
 assert.equal(ministerialTravel.find(r=>r.destination==='Paris, France').associatedStatus,'Nil return');
 assert.match(source.preview,/^https:\/\/www\.gov\.uk\/csv-preview\//);
});

test('dated parliamentary history identifies a returning MP even when the API is down',()=>{
 const profiles={'1427':{names:[{display_name:'Andy Burnham',start_date:'2010-05-27',end_date:null}],seats:[{constituency:'Leigh',start_date:'2015-05-07',end_date:'2017-05-03'},{constituency:'Makerfield',start_date:'2026-06-18',end_date:null}],parties:[{party_name:'Labour',start_date:'2026-06-18',end_date:null}]}};
 assert.equal(snapshotDirectory(profiles,'2026-05-01','Andy Burnham').length,0);
 const [person]=snapshotDirectory(profiles,'2026-12-19','Makerfield');
 assert.equal(person.id,'1427');assert.equal(person.source,'snapshot');assert.equal(person.asOf,'2026-12-19');
 const result=mergeDirectory(historicalDirectory(archive,modern,'Makerfield',[person.id]),[person],'2026-27',new Set());
 assert.equal(result[0].hasSelectedRecord,false);assert.equal(result[0].years.length,2);
});
