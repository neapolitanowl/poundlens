import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {household,annualOffice,peerContext,visibleExpense,denominator,spendingUnit,constituencyForPostcode} from '../../apps/web/reader-model.mjs';
import {journeyFor,journeyText} from '../../apps/web/journey-model.mjs';
import {shareMarkup} from '../../apps/web/share.mjs';
import {buildConnections} from '../../scripts/build-connections.mjs';
import {build,collectMembers,slug} from '../../scripts/build-seo.mjs';
test('household benchmark and denominator calculations use source units',()=>{
 assert.equal(household.annualPence,3518320);assert.equal(denominator('2012-13','person'),63710500);assert.equal(denominator('2025-26','person'),69483900);assert.equal(denominator('2003-04','person'),59636700);assert.equal(denominator('2025-26','household'),29000000);
 assert.equal(spendingUnit(29000,'2025-26','household'),'£1,000');
 assert.equal(spendingUnit(0,'2025-26','total'),'£0m');
 assert.equal(spendingUnit(100,'2024-25','household'),'Not available');
 assert.equal(annualOffice({annual:{office_spend:100,staffing_spend:200}}),300);
 assert.equal(annualOffice({annual:{office_spend:100,staffing_spend:null}}),null);
});
test('peer comparison excludes partial years and ambiguous annual records',()=>{
 const members=Array.from({length:10},(_,i)=>({year:'2025-26',annualTotal:i*100,serviceDays:365,periodDays:365,identity:'matched'}));
 members.push({...members[0],annualTotal:999999,serviceDays:1});
 assert.deepEqual(peerContext(members[0],members),{median:450,count:10,below:0});
 assert.equal(peerContext(members.at(-1),members),null);
 assert.equal(visibleExpense(['item','taxi'],{item:{taxi:[1,0,0,0,150]}}),true);
 assert.equal(visibleExpense(['item','taxi'],{item:{taxi:[1,0,0,0,0]}}),false);
});
test('postcode returns only a parliamentary constituency, not the postcode or user identifier',async()=>{
 let req;const result=await constituencyForPostcode('SW1A 1AA',async(url,options)=>{req={url,options};return {ok:true,json:async()=>({result:{parliamentary_constituency_2024:'Cities of London and Westminster',postcode:'SW1A 1AA'}})}});
 assert.equal(result,'Cities of London and Westminster');assert.equal(req.options.credentials,'omit');assert.equal(req.options.referrerPolicy,'no-referrer');
 await assert.rejects(()=>constituencyForPostcode('invalid',()=>{throw Error('Network should not be reached')}));
});
test('only reviewed journey sidecars matching exact year/hash/row/member may be joined',()=>{
 const source={sha256:'hash'},c=['123',6],doc={schema:1,stage:'reviewed',year:'2025-26',sourceSha256:'hash',rows:{6:{member:'123',from:'London',to:'Constituency'}}};
 assert.equal(journeyText(journeyFor(doc,c,source,'2025-26')),'London → Constituency');
 assert.equal(journeyFor(doc,['999',6],source,'2025-26'),null);
 assert.equal(journeyFor(doc,c,{sha256:'different'},'2025-26'),null);
 assert.equal(journeyFor({...doc,stage:'review_candidate'},c,source,'2025-26'),null);
});
test('connection graph is deterministic, preserves exact and approximate amounts separately',()=>{
 const graph=buildConnections();
 const world=graph.trails.find(x=>x.id==='world-cup-atlanta');assert.equal(world.records.length,2);
 assert.equal(world.records.find(x=>x.kind==='travel').total,null);assert.equal(world.records.find(x=>x.kind==='hospitality').total,95000);
 assert.equal(graph.timeline.donations.reduce((n,r)=>n+r.amount,0),7200000000);
 assert.ok(!graph.trails.some(x=>x.id==='bayeux-tapestry'));
 assert.deepEqual(graph,JSON.parse(readFileSync(new URL('../../apps/web/transparency/cross_references.json',import.meta.url))));
});
test('SEO generation includes actual content, year links and canonical IDs; unverified identities excluded',()=>{
 const folder=mkdtempSync(join(tmpdir(),'poundlens-seo-')),site=join(folder,'site'),out=join(folder,'out');
 try{
  mkdirSync(join(site,'data'),{recursive:true});mkdirSync(join(site,'archive'));
  const m={id:'123',name:'A & B',year:'2025-26',identity:'matched',annualTotal:10000,finance:{basic_salary:90000},paid:5000};
  const d={members:[m,{...m,id:'456',identity:'missing_member'}]};
  writeFileSync(join(site,'release.json'),'{"version":"2.1.0"}');writeFileSync(join(site,'archive/catalog.json'),'{"years":[]}');
  writeFileSync(join(site,'data/index.json'),JSON.stringify(d));writeFileSync(join(site,'index.html'),'<meta charset="utf-8">');
  assert.equal(collectMembers([d]).size,1);assert.equal(slug(m.name,m.id),'a-b-123');
  const paths=build({site,output:out});
  assert.ok(paths.includes('mp/a-b-123/'));assert.ok(!paths.some(x=>x.includes('456/')));
  const content=readFileSync(join(out,'mp/a-b-123/index.html'),'utf8');assert.match(content,/A &amp; B/);assert.match(content,/£100\.00/);assert.match(content,/rel="canonical"/);assert.doesNotMatch(content,/http-equiv="refresh"/);
  assert.match(shareMarkup('mps.html?mp=123','<script>'),/Copy citation \+ link/);assert.equal(shareMarkup('https://evil.example/'), '');
 }finally{rmSync(folder,{recursive:true,force:true})}
});
