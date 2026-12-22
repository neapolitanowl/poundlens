import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fundingCards,serviceGroups,reserveFlows} from '../../apps/web/council-reader.mjs';
import {spotlightCategory} from '../../apps/web/public-cost-review.mjs';
import {archiveMatches} from '../../apps/web/historical-ministerial.mjs';
const read=p=>JSON.parse(fs.readFileSync(new URL('../../apps/web/'+p,import.meta.url),'utf8'));
test('Camden funding labels retain known accounting signs and explicitly separate parking fines',()=>{
 const {tables:t}=read('transparency/council-sources/finance/2025-26.json');
 const cards=fundingCards(t.funding,t.parking,'E09000007');
 assert.equal(cards.find(x=>x.title==='Council tax').value,154792000);
 assert.equal(cards.find(x=>x.title==='Specific government grants').value,355004000);
 assert.equal(cards.find(x=>x.title==='Parking fines').value,t.parking.rows.E09000007[t.parking.labels.findIndex(x=>x.includes('Penalty Charge Notice income'))]);
 assert.equal(fundingCards(null,null,'E09000007')[0].value,null);
 const g=serviceGroups(t.services,'E09000007').find(x=>x.name==='Highways and transport services');
 assert.equal(g.gross-g.income,g.net);assert.equal(g.net,-23885000);
 assert.equal(reserveFlows(t.funding,'E09000007').find(x=>x.title==='Earmarked reserves').direction,'Taken from reserves');
});
test('spotlight only includes recorded public costs, not hospitality or unpriced lines',()=>{
 assert.equal(spotlightCategory({kind:'travel',what:'World Cup semi-final',amount:100}), 'Sport and events');
 assert.equal(spotlightCategory({kind:'travel',what:'World Cup semi-final',amount:null}),null);
 assert.equal(spotlightCategory({kind:'hospitality',what:'Dinner',amount:100}),null);
 assert.equal(spotlightCategory({kind:'travel',what:'Official bilateral summit',amount:100}),null);
 assert.equal(spotlightCategory({kind:'travel',state:'format-review',title:'World Cup',approxPounds:9919}),'Sport and events');
 assert.equal(archiveMatches({e:{title:'Travel'},r:{kind:'travel',what:'Dinner',amount:100,date:'2016-01-01',status:'Reported government cost'}},{kind:'spotlight'}),true);
});
test('independent name-match index only connects actual later received dates and authoritative source links',()=>{
 const d=read('transparency/review-links.json');assert.ok(d.scope.archiveRows>40000);assert.ok(d.scope.donations>77000);
 for(const e of d.events){assert.ok(e.provider&&e.person&&/^https:\/\//.test(e.source));assert.ok(d.donors[e.donorKey].some(x=>x.received>e.date));for(const r of d.donors[e.donorKey])assert.ok(r.source.startsWith('https://search.electoralcommission.org.uk/'));}
 const rows=read('transparency/spotlight.json').rows;
 assert.ok(rows.some(x=>x.person==='Lisa Nandy'&&x.amountLabel==='Approximate amount'));
 assert.ok(rows.every(x=>x.amount>0&&x.source.startsWith('https://')));
});
test('a complete independent Commons roster contains Burnham, without expense claims',()=>{
 const d=read('transparency/commons-directory.json');
 assert.equal(d.people.length,650);assert.equal(new Set(d.people.map(p=>p.id)).size,d.people.length);
 const burnham=d.people.find(p=>p.id==='1427');assert.equal(burnham.seat,'Makerfield');assert.match(burnham.start,/^2026-06-18/);
});
