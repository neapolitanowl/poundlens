import test from 'node:test';
import assert from 'node:assert/strict';
import {expenseSections,splitScopes,splitItems} from '../../apps/web/expense-overview.mjs';
import {groups} from '../../apps/web/report-model.mjs';
import {expenseHelp,yearRules} from '../../apps/web/expense-help.mjs';

test('every expense, purpose, payment decision and transport heading has explanatory text and official guidance',()=>{
 const requested=[...expenseSections.flatMap(section=>section.rows),...Object.entries(groups).flatMap(([d,entries])=>Object.keys(entries).map(k=>[d,k])),...splitItems.flatMap(item=>splitScopes.map(scope=>['scope',scope+'|'+item])),...splitScopes.map(k=>['scope_header',k]),...['private_home','private_council_tax','private_tv'].map(k=>['meta',k])];
 for(const [d,k] of requested){
  const help=expenseHelp(d,k,'2025-26');assert.ok(help.summary.length>20,d+':'+k);
  assert.notEqual(help.summary,'Review the original source classification and the applicable funding scheme.',d+':'+k);
  assert.ok(help.sources.length>=2,d+':'+k);
  for(const [label,url] of help.sources){assert.ok(label);assert.equal(new URL(url).protocol,'https:')}
 }
});
test('council tax separates residential work, office labels, unspecified and private unknowns',()=>{
 const home=expenseHelp('scope','accommodation|council_tax','2025-26');
 assert.match(home.summary,/Residential work accommodation — not an office/);
 assert.match(home.summary,/does not establish whether a particular property is a main home, second home or owned/);
 assert.match(expenseHelp('scope','office|council_tax','2025-26').summary,/does not identify the premises as a party office/);
 assert.match(expenseHelp('scope','other|council_tax','2025-26').summary,/cannot reliably be attributed/);
 assert.match(expenseHelp('meta','private_council_tax','2025-26').summary,/not separately identified/);
 assert.match(expenseHelp('scope','office|business_rates','2025-26').summary,/distinct from council tax/);
});
test('rule link matches the selected year and older years use the archive',()=>{
 assert.match(yearRules('2025-26')[1],/2025-26/);
 assert.match(yearRules('2026-27')[1],/2026-27/);
 assert.match(yearRules('2011-12')[1],/publications\/the-scheme/);
 assert.match(expenseHelp('item','residential_tv','2014-15').summary,/8 May 2015/);
});
