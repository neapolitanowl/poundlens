import test from 'node:test';
import assert from 'node:assert/strict';
import {claimExplanation,claimDateContext,claimContextMarkup,claimFunding,reconciliation,ministerExplanation,supplementaryReporting} from '../../apps/web/spending-context.mjs';
import {records,sources,people} from '../../apps/web/ministerial-records.mjs';
const rent=['accommodation','residential_rent','paid','residential','',''];
const member={year:'2025-26',seat:'Sheffield Central BC',identity:'matched',serviceDays:365,annual:{}};
const row=['123',1,'900123','2026-03-31','Accommodation','Rent','Paid',2823430,2823430,0,0,false];
test('annual rental dates, recorded payment and benchmarks match the published scheme',()=>{
 const x=claimExplanation(row,member,rent,{});
 assert.equal(x.dates.kind,'annual');assert.match(x.dates.period,/01 April 2025 – 31 March 2026/);
 assert.match(x.accommodation.note,/outside the London-area/);assert.match(x.accommodation.rows[0].comparison,/£3,605.70 below/);
 assert.match(x.accommodation.rows[1].comparison,/£6,554.30 above/);
 assert.match(x.accommodation.monthly,/£2,352.86/);
 assert.match(x.funding.note,/£28,234.30 recorded as paid.*£0.00 not paid.*£0.00 repaid/);
 assert.match(claimContextMarkup(x),/Standard annual benchmarks are not personal limits/);
 assert.match(claimExplanation(row,{...member,seat:'Islington North BC'},rent,{}).accommodation.note,/is listed/);
 assert.match(claimExplanation(row,{...member,seat:'St Albans CC'},rent,{}).accommodation.note,/is listed/);
});
test('date interpretation handles supplier, normal and ambiguous end of year without fictional dates',()=>{
 assert.equal(claimDateContext([...row.slice(0,3),'2025-08-20',...row.slice(4)],'2025-26',rent).kind,'processing');
 const other=[...row];other[2]='123';other[3]='2025-07-03';other[5]='Taxi';
 assert.equal(claimDateContext(other,'2025-26',['mp_travel','taxi']).kind,'recorded');
 other[3]='2026-03-31';assert.equal(claimDateContext(other,'2025-26',['mp_travel','taxi']).kind,'ambiguous-year-end');
 assert.equal(claimDateContext(row,'2024-25',rent).kind,'processing');
});
test('explicit funding distinguishes refusals, repayments, signed adjustments and missing information',()=>{
 const r=[...row];r[6]='Not Paid';r[8]=0;assert.match(claimFunding(r).label,/No public payment/);
 r[8]=-100;assert.match(claimFunding(r).label,/adjustment/);
 r[8]=null;r[6]='Unknown';assert.match(claimFunding(r).label,/not established/);
 r[6]='Repaid';r[10]=123;assert.match(claimFunding(r).label,/repayment/);
});
test('ministerial arithmetic uses exact pence and does not treat nil components as zero',()=>{
 const w=records.find(r=>r.id==='dfeQ2-6'),c=records.find(r=>r.id==='defenceQ2-9'),n=records.find(r=>r.id==='dcmsQ2-1');
 assert.match(reconciliation(w).note,/£1,266.00.*£1,482.00.*£216.00 unexplained/);
 assert.match(reconciliation(c).note,/£864.51 \+ £138.20 = £1,002.71/);
 assert.match(reconciliation(n).note,/£9,919,24.*Approximately £9,919/);
 assert.equal(reconciliation({travel:120,associated:null,total:120}).status,'Components incomplete');
 assert.match(ministerExplanation(w,sources[w.sourceId],people[w.personId]).officials,/non-scheduled flights.*Eurostar/);
 assert.match(ministerExplanation(c,sources[c.sourceId],people[c.personId]).role,/House of Lords/);
 assert.match(supplementaryReporting(n),/£25,500/);
 assert.equal(supplementaryReporting(w),'');
 assert.equal(n.total,null);
});
test('historical declarations, missing values and source strings remain distinct and escaped',()=>{
 for(const r of records){const x=ministerExplanation(r,sources[r.sourceId],people[r.personId]);assert.ok(x.funding&&x.date&&x.scope,r.id);}
 assert.match(ministerExplanation({kind:'meeting',what:'Discussion'},{}).funding,/not an expense/);
 assert.match(ministerExplanation({kind:'gift',status:'Gift received'},{}).funding,/public payment not established/);
 assert.doesNotMatch(claimContextMarkup(claimExplanation(row,{...member,seat:'<script>'},rent,{})),/<script>/);
});
