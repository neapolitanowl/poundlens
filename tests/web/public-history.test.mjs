import test from 'node:test';
import assert from 'node:assert/strict';
import {archivePath,validHistoryEntry,yearOfDate,historyEntries,readHistory} from '../../apps/web/public-history.mjs';
import {records,filterRecords,totals} from '../../apps/web/ministerial-records.mjs';
test('Financial years use April boundaries and do not invent missing dates',()=>{
 assert.equal(yearOfDate('2025-03-31'),'2024-25');
 assert.equal(yearOfDate('2025-04-01'),'2025-26');
 assert.equal(yearOfDate('2026-01-01'),'2025-26');
 assert.equal(yearOfDate(null),'');
 assert.equal(yearOfDate('2025-13-01'),'');
});
test('Archived paths are constrained to checked catalogue IDs',()=>{
 const e={dataset:'donors',sha256:'a'.repeat(64),label:'2025 Q1'};
 assert.equal(archivePath(e),'transparency/history/donors-'+e.sha256+'.json');
 for(const bad of [{...e,dataset:'../data'},{...e,sha256:'../index'},{...e,label:''}]){
  assert.equal(validHistoryEntry(bad),false);assert.throws(()=>archivePath(bad));
 }
});
test('History selector fetches the requested saved edition, never substitutes current data',async()=>{
 const e={dataset:'donors',sha256:'b'.repeat(64),label:'2025 Q1'},other={dataset:'contracts',sha256:'c'.repeat(64),label:'Earlier notices'};
 const original=globalThis.fetch,calls=[];
 try{
  globalThis.fetch=async path=>{calls.push(path);return {ok:true,json:async()=>path.endsWith('index.json')?{schema:1,entries:[e,other]}:{schema:1,quarter:'2025 Q1',rows:[]}}};
  assert.deepEqual(await historyEntries('donors'),[e]);
  assert.equal((await readHistory(e)).quarter,'2025 Q1');
  assert.deepEqual(calls,['transparency/history/index.json',archivePath(e)]);
 }finally{globalThis.fetch=original}
});
test('Ministerial financial years preserve amounts and explicitly exclude unavailable years',()=>{
 assert.deepEqual(totals(filterRecords({year:'2026-27'})),totals(records));
 assert.deepEqual(filterRecords({year:'2025-26'}),[]);
 assert.equal(filterRecords({year:'2026-27',kind:'hospitality',event:'world-cup-atlanta'}).length,1);
});
