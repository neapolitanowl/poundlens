import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {types,donorTotals,donorPage,donorSource,filterDonors,cryptoContext,officialPartyName} from '../../apps/web/donor-model.mjs';
const data=JSON.parse(readFileSync(new URL('../../apps/web/transparency/donors.json',import.meta.url)));
test('Q3 register snapshot retains all 600 distinct records and balances by funding type',()=>{
 assert.equal(data.rows.length,600);
 assert.equal(new Set(data.rows.map(r=>r.reference)).size,600);
 assert.equal(new Set(data.rows.map(r=>r.party)).size,22);
 assert.deepEqual(donorTotals(data.rows),data.summary);
 assert.deepEqual(data.summary,{Cash:{count:486,pence:8146949635},'Public Funds':{count:77,pence:547584800},'Non Cash':{count:36,pence:39663992},'Exempt Trust':{count:1,pence:100000}});
 assert.equal(data.rows.filter(r=>r.accepted<'2026-07-01'||r.accepted>'2026-09-30').length,23);
 for(const r of data.rows){
  assert.ok(donorSource(r.reference));
  assert.ok(r.donor&&r.party&&Object.hasOwn(types,r.type)&&Number.isSafeInteger(r.amount)&&r.amount>=0);
  assert.deepEqual(Object.keys(r).sort(),['accepted','amount','donor','donorStatus','party','received','reference','type','unit'].sort());
 }
});
test('donor/party/type filters and shareable links retain the exact recipient scope',()=>{
 assert.equal(filterDonors(data.rows,{query:'Ben Delo',party:'Reform UK',type:'Cash'}).length,1);
 assert.equal(filterDonors(data.rows,{query:'Ben Delo',party:'Labour'}).length,0);
 assert.equal(filterDonors(data.rows,{party:'Unmatched party'}).length,0);
 assert.equal(filterDonors(data.rows,{type:'Public Funds'}).length,77);
 assert.equal(officialPartyName('Labour'),'Labour Party');
 const page=new URL(donorPage({party:'Conservative',q:'A & B',type:'Non Cash'}),'https://example.com/');
 assert.equal(page.searchParams.get('party'),'Conservative and Unionist Party');
 assert.equal(page.searchParams.get('q'),'A & B');
 assert.equal(page.searchParams.get('type'),'Non Cash');
 assert.equal(donorSource('javascript:alert(1)'),null);
});
test('documented policy timeline distinguishes two cash donations from personal income and preserves chronology',()=>{
 const matching=data.rows.filter(r=>cryptoContext.references.includes(r.reference));
 assert.equal(matching.length,2);
 assert.deepEqual(matching.map(r=>r.donor).sort(),['Ben Delo','Christopher Harborne']);
 assert.equal(donorTotals(matching).Cash.pence,7200000000);
 assert.ok(matching.every(r=>r.type==='Cash'&&r.party===cryptoContext.party&&r.amount===3600000000&&r.accepted==='2026-07-03'&&r.received==='2026-07-02'&&cryptoContext.meeting<r.received&&r.unit==='Central Party'));
 assert.equal(cryptoContext.disclosed,'2026-12-18');
});
