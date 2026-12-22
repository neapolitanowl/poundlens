import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {humanDate,plainField} from '../../apps/web/reading-format.mjs';
import {dedupeArchiveRows,sourcePerson} from '../../apps/web/historical-ministerial.mjs';
import {eventContext,reviewContext} from '../../apps/web/event-context.mjs';
import {fundingCards} from '../../apps/web/council-reader.mjs';
import {mpHouseholdRows} from '../../apps/web/household-costs.mjs';
const read=p=>JSON.parse(fs.readFileSync(new URL('../../apps/web/'+p,import.meta.url),'utf8'));
test('human dates preserve valid source dates; fields do not imply zero',()=>{
 assert.equal(humanDate('03/11/2021'),'03 November 2021');assert.equal(humanDate('2022-02-15'),'15 February 2022');assert.equal(humanDate('2022-02-31'),'2022-02-31');assert.equal(plainField('Nil Return'),'Nothing reported');assert.equal(plainField('NA',{officials:true}),'Not applicable to this field');
});
test('identical government republications collapse and keep the second source; changed cost does not collapse',()=>{
 const row={person:'Nigel Adams',date:'2022-08-22',kind:'travel',what:'Confirming the UK’s high ambition for GREAT at World Cup 2022',amount:434496,row:19,id:'a',status:'Reported government cost'};
 const e={dataset:'ministerial',url:'https://assets.publishing.service.gov.uk/media/a/travel.csv'},e2={...e,url:'https://assets.publishing.service.gov.uk/media/b/travel.csv'};
 const result=dedupeArchiveRows([{e,r:row},{e:e2,r:{...row,id:'b'}},{e:e2,r:{...row,amount:434497,id:'c'}}]);
 assert.equal(result.length,2);assert.equal(result[0].editions[0].url,e2.url);
});
test('context attaches only to the correct activity and dates',()=>{
 const r={person:'Keir Starmer',date:'2024-08-28',what:'Paralympics Opening Ceremony'};
 assert.ok(eventContext(r).links.length>1);assert.equal(eventContext({...r,date:'2025-08-28'}),null);assert.match(reviewContext(r).finding,/does not establish/);
});
test('zero credit never has a negative sign; historical household benchmark not silently reused',()=>{
 const rows=fundingCards({labels:['Local Services Support Grant'],rows:{x:[0]}},null,'x');assert.equal(Object.is(rows.find(x=>x.title==='Local services grant').value,-0),false);
 assert.equal(mpHouseholdRows(null,'2015-16')[0].benchmark,null);
});
test('current PM independent of IPSA and social data separated by funding type',()=>{
 const rows=read('transparency/prime-ministers.json').rows;assert.equal(rows.filter(x=>x.current).length,1);assert.ok(rows.find(x=>x.current).name);assert.ok(rows.some(x=>x.name==='Andy Burnham'&&x.start==='2026-07-20'));
 const social=read('transparency/social-records.json').rows;assert.ok(social.some(x=>x.person.includes('Burnham')&&x.kind==='ministerial'&&x.date.startsWith('2026')));
 assert.ok(social.some(x=>x.kind==='gift'&&x.amountLabel==='Declared benefit value'));assert.ok(social.every(x=>x.amount>0&&x.kind!=='meeting'));
});

test('role-only historic rows use explicit officeholder attribution, never a present-day role guess',()=>{
 assert.equal(sourcePerson({title:'David Cameron MP, Prime Minister, overseas travel'},{person:'Prime Minister'}),'David Cameron');
 assert.equal(sourcePerson({title:'Ministerial overseas travel'},{person:'Prime Minister'}),'Prime Minister');
});
