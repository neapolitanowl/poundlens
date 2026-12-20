import test from 'node:test';
import assert from 'node:assert/strict';
import {expenseSections,reportLine,expenseValue,expenseSubtitle} from '../../apps/web/expense-overview.mjs';
import {groups,scopeLabels,expenseScope,groupLabel,matchesReport} from '../../apps/web/report-model.mjs';

test('all priority expenses refer to valid classified source groups',()=>{
 const keys=expenseSections.flatMap(s=>s.rows.map(([d,k])=>d+':'+k));
 assert.equal(new Set(keys).size,keys.length);
 for(const section of expenseSections)for(const [d,k] of section.rows)assert.ok(d==='scope'?(scopeLabels[k.split('|')[0]]&&groups.item[k.split('|')[1]]):groups[d][k],d+':'+k);
 for(const k of ['office_rent','residential_rent','office_tv','residential_tv','rail','taxi','car_mileage','car_hire'])assert.ok(keys.includes('item:'+k));
 assert.equal(expenseSections[0].title,'Housing and rent');
 assert.equal(expenseSections[2].context,true);
});

test('paid amount, missing source, zero matching rows and personal-use counts stay distinct',()=>{
 const member={report:{item:{office_rent:[2,1200,900,300,0]},context:{mention:[2,1200,900,300,0]}}};
 assert.equal(expenseValue(member,'item','office_rent'),'£9.00');
 assert.equal(expenseValue(member,'item','residential_rent'),'£0.00');
 assert.equal(expenseSubtitle(member,'item','residential_rent'),'No matching published lines');
 assert.equal(expenseValue(member,'context','mention'),'2 lines');
 assert.equal(expenseValue({report:null},'item','office_rent'),'Unavailable');
 assert.equal(expenseSubtitle({report:null},'item','office_rent'),'No claim data');
 assert.equal(reportLine({report:null},'item','office_rent'),null);
});

test('cross-purpose scope filters preserve the same source line',()=>{
 assert.equal(expenseScope('staff_travel'),'staff');
 assert.equal(expenseScope('local_travel'),'mp');
 assert.equal(groupLabel('scope','staff|taxi'),'Staff · Taxi');
 const row=['123',1],report={codes:[['staff_travel','taxi','paid','none','','']],rowCodes:[0]};
 assert.equal(matchesReport(report,row,'scope:staff|taxi'),true);
 assert.equal(matchesReport(report,row,'scope:mp|taxi'),false);
});
