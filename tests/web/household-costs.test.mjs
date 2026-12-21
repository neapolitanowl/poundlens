import test from 'node:test';
import assert from 'node:assert/strict';
import {mpHouseholdRows,paymentContext} from '../../apps/web/household-costs.mjs';
test('household reference comparison only uses MP and accommodation scopes',()=>{
 const rows=mpHouseholdRows({scope:{'office|council_tax':[1,999,999,0,0],'accommodation|council_tax':[1,123,123,0,20],'staff|taxi':[1,5678,5678,0,0],'mp|taxi':[1,456,456,0,0]}},'2025-26');
 assert.equal(rows.find(r=>r.key==='accommodation|council_tax').paid,123);
 assert.equal(rows.find(r=>r.key==='accommodation|council_tax').repaid,20);
 assert.equal(rows.find(r=>r.key==='mp|taxi').paid,456);
 assert.ok(rows.every(r=>/^(accommodation|mp)\|/.test(r.key)));
 assert.equal(rows.find(r=>r.key==='mp|taxi').benchmark,null);
 assert.equal(mpHouseholdRows(null,'2025-26')[0].paid,null);
 assert.equal(rows.find(r=>r.key==='accommodation|residential_tv').benchmark,17450);
 assert.equal(mpHouseholdRows(null,'2026-27').find(r=>r.key==='accommodation|residential_tv').benchmark,18000);
});
test('payment attribution names IPSA, not the MP as public-funds payer',()=>{
 assert.match(paymentContext('Paid').description,/reimbursed or IPSA paid the supplier directly/);
 assert.match(paymentContext('Repaid').description,/repaid by the MP/);
 assert.match(paymentContext('Not Paid').description,/does not establish/);
});
