import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {byParty,governmentRows,governmentTotal,billions} from '../../apps/web/public-spending.mjs';
import {reviewedCases,reviewedStatements,newsLinks,sharedCases,statements} from '../../apps/web/editorial.mjs';
import {donationLink,correctionLink} from '../../apps/web/site-config.mjs';
const data=JSON.parse(fs.readFileSync(new URL('../../apps/web/government-data.json',import.meta.url)));
test('party totals preserve signed amounts, zero, unavailable and multi-party groups',()=>{
 const rows=[{party:'A',paid:0,annualTotal:null},{party:'A',paid:-100,annualTotal:1000},{party:'B',paid:null,annualTotal:null},{party:'Multiple parties',paid:300,annualTotal:400}];
 assert.deepEqual(byParty(rows,'paid'),[{party:'A',records:2,available:2,total:-100,average:-50},{party:'B',records:1,available:0,total:null,average:null},{party:'Multiple parties',records:1,available:1,total:300,average:300}]);
});
test('party totals reconcile all 17 member-year snapshots',()=>{
 const base=new URL('../../apps/web/',import.meta.url);
 const modern=JSON.parse(fs.readFileSync(new URL('data/index.json',base))),archive=JSON.parse(fs.readFileSync(new URL('archive/catalog.json',base)));
 for(const year of [...modern.years,...archive.years]){
  const rows=archive.years.includes(year)?JSON.parse(fs.readFileSync(new URL('archive/'+year+'/index.json',base))).members:modern.members.filter(m=>m.year===year);
  for(const key of ['annualTotal','paid']){
   const groups=byParty(rows,key);assert.equal(groups.reduce((n,g)=>n+g.records,0),rows.length);
   const available=rows.filter(r=>Number.isSafeInteger(r[key]));
   assert.equal(groups.reduce((n,g)=>n+g.available,0),available.length);
   assert.equal(groups.reduce((n,g)=>n+(g.total??0),0),available.reduce((n,r)=>n+r[key],0));
  }
 }
});
test('government uses the same official series and subcategories do not double-count',()=>{
 assert.equal(data.years.length,23);assert.equal(governmentTotal(data,'2025-26','tme'),13601);
 assert.equal(governmentRows(data,'2025-26','NHS')[0].id,'health');assert.equal(governmentRows(data,'2025-26','transport').find(r=>r.id==='transport').parent,'economic');
 assert.equal(governmentRows(data,'2004-05','defence')[0].amount,298);assert.equal(billions(-2),'-£0.2bn');
 for(const y of data.years.filter(y=>!data.qaNotes?.[y])){
  const sum=governmentRows(data,y).filter(r=>!r.parent).reduce((n,r)=>n+r.amount,0);
  assert(Math.abs(sum-governmentTotal(data,y,'tes'))<=6);
 }
});
test('editorial relations are explicitly assigned by verified ID, not text similarity',()=>{
 assert.equal(reviewedCases('4795').length,1);assert.equal(reviewedCases('87').length,1);assert.equal(reviewedCases('1423').length,0);
 assert.equal(reviewedStatements('1423').length,1);assert.equal(reviewedStatements('87').length,0);
 const members=JSON.parse(fs.readFileSync(new URL('../../apps/web/archive/2021-22/index.json',import.meta.url))).members;
 for(const c of sharedCases){assert(c.people.length>1);for(const p of c.people){const m=members.find(m=>m.id===p.id);assert.equal(m.name,p.name);assert.equal(m.identity,'matched');}}
 for(const s of statements){assert(s.quote.length>0);assert.match(s.statementSource,/^https:\/\/hansard\.parliament\.uk\//);assert.match(s.recordSource,/^https:\/\/publications\.parliament\.uk\//)}
 assert(newsLinks('Test & Name').every(n=>new URL(n.url).hostname==='news.google.com'));
});
test('donation and contact settings accept only intended destinations',()=>{
 for(const url of ['','javascript:alert(1)','https://buymeacoffee.com.evil.example/dom','https://user@buymeacoffee.com/dom','https://buymeacoffee.com/dom?redirect=evil','http://buymeacoffee.com/dom'])assert.equal(donationLink(url),null);
 assert.equal(donationLink('https://buymeacoffee.com/dom'),'https://buymeacoffee.com/dom');assert.equal(correctionLink('test@example.com'),'mailto:test@example.com');assert.equal(correctionLink('test@example.com?bcc=x'),null);
});

test('party breakdown accepts claim categories without interpreting missing report as zero',()=>{
 const rows=[{party:'A',report:{item:{office_tv:[1,15000,15000,0,0]}}},{party:'A',report:{item:{}}},{party:'B',report:null}];
 const b=byParty(rows,'report:item:office_tv');
 assert.deepEqual(b,[{party:'A',records:2,available:2,total:15000,average:7500},{party:'B',records:1,available:0,total:null,average:null}]);
});
