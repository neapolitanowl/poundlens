import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {archiveMatches,financialYear,sourceKey,isPublicSpending} from '../../apps/web/historical-ministerial.mjs';
const row={e:{title:'Treasury ministerial travel'},r:{person:'Philip Hammond',date:'2019-01-23',kind:'travel',what:'World Economic Forum',amount:1777016,status:'Reported government cost'}};
test('typed former minister name searches past financial years',()=>{
 assert.equal(archiveMatches(row,{name:'philip hammond'}),true);
 assert.equal(archiveMatches(row,{name:'hammond',year:'2018-19'}),true);
 assert.equal(archiveMatches(row,{name:'hammond',year:'2026-27'}),false);
 assert.equal(financialYear('2013-04'),'2013-14');
 assert.equal(archiveMatches(row,{name:'not a person'}),false);
});
test('public funding filter does not treat received benefits, meetings or gifts as public spending',()=>{
 for(const kind of ['hospitality','meeting','gift'])assert.equal(isPublicSpending({kind}),false);
 assert.equal(isPublicSpending(row.r),true);
 assert.equal(archiveMatches(row,{party:'Labour'}),false);
});
test('curated preview and raw media links identify the same source',()=>{
 assert.equal(sourceKey('https://www.gov.uk/csv-preview/6ab50c02734e2435f202efe4/a.csv'),sourceKey('https://assets.publishing.service.gov.uk/media/6ab50c02734e2435f202efe4/a.csv'));
});
test('historical spending view has typed name search, broader expenditure and compact finance sources',()=>{
 const web=new URL('../../apps/web/',import.meta.url),read=f=>readFileSync(new URL(f,web),'utf8');
 assert.match(read('ministerial.html'),/<input type="search" id="minister-person"/);
 assert.match(read('historical-data.html'),/Public spending across datasets/);
 assert.match(read('historical-data.mjs'),/government-data.json/);
 assert.match(read('councils.html'),/<details class="council-original">/);
 assert.match(read('style.css'),/\.welcome:has\(>h1\)\{display:block/);
});
test('2025–26 Islington example reconciles gross expenditure and income, and identifies PCN income',()=>{
 const d=JSON.parse(readFileSync(new URL('../../apps/web/transparency/council-sources/finance/2025-26.json',import.meta.url)));
 const rows=k=>Object.fromEntries(d.tables[k].labels.map((label,i)=>[label,d.tables[k].rows.E09000019[i]]));
 const t=rows('services'),get=label=>Object.entries(t).find(([key])=>key.startsWith('Highways and transport services - '+label))[1];
 assert.equal(get('Total Expenditure'),42199890);
 assert.equal(get('Total Income'),64142720);
 assert.equal(get('Net Current Expenditure'),-21942830);
 assert.equal(get('Total Expenditure')-get('Total Income'),get('Net Current Expenditure'));
 assert.equal(Object.entries(rows('parking')).find(([key])=>key.includes('On-street parking: Penalty Charge Notice income'))[1],21947300);
});
