import test from 'node:test';
import assert from 'node:assert/strict';
import {interestKind,interestCard,interestRegisterMarkup} from '../../apps/web/member-records.mjs';

const record=(id,categoryNumber,category,fields={},extra={})=>({id,category,published:'2026-06-18',registered:'2026-06-18',rectified:false,money:[],details:{categoryNumber,parentId:null,fields,donors:[],locations:[]},...extra});
const amount=(pence,currency='GBP')=>({label:'Declared value',pence,currency});
const parent=record(1,'1','Employment and earnings',{JobTitle:'Brand ambassador',PayerName:'Example Bullion'});
const paid=record(2,'1.1','Employment and earnings - Ad hoc payments',{PaymentType:'Monetary',PaymentReceived:true,ReceivedDate:'2026-05-29',HoursWorked:'4.00',HoursDetails:'Estimated hours per month over three months'},{money:[amount(27000000)]});
paid.details.parentId=1;
test('outside work identifies actual source and purpose through exact parent ID',()=>{
 const html=interestCard(paid,new Map([[1,parent]]));
 for(const value of ['£270,000.00','Money received for outside work','Example Bullion','Brand ambassador','29 May 2026','4.00 hours','Estimated hours per month over three months','Interests/1','Interests/2'])assert.ok(html.includes(value),value);
 assert.doesNotMatch(html,/Government paid|taxpayer funded|hourly rate|total earnings/i);
 const missing=interestCard(paid,new Map([[3,parent]]));assert.doesNotMatch(missing,/Example Bullion/);
 assert.match(missing,/Full agreement context not included/);
 assert.equal(interestKind(parent),'agreement');
});
test('expected and donated payments are not labelled cash received',()=>{
 const r=record(3,'1.1','Employment and earnings - Ad hoc payments',{PaymentReceived:false,PaymentType:'Monetary',ReceivedDate:'2026-03-07',IsPaymentDonated:true,DonateeType:'Charity'},{money:[amount(2785688)]});
 const html=interestCard(r);
 assert.match(html,/Expected payment · not recorded as received/);assert.match(html,/Service date/);
 assert.match(html,/Recorded as donated or intended for donation/);assert.doesNotMatch(html,/Money received for outside work/);
});
test('gifts show what was provided, who provided it, and value, not cash income',()=>{
 const gift=record(4,'3','Gifts, benefits and hospitality from UK sources',{PaymentType:'In kind',DonorName:'Named sponsor',PaymentDescription:'Three boxing tickets, food and drinks',IsSoleBeneficiary:false,ReceivedDate:'2026-04-04'},{money:[amount(174900)]});
 const html=interestCard(gift);
 for(const v of ['Declared non-cash benefit','Named sponsor','Three boxing tickets','£1,749.00','Declaration includes someone other than the MP'])assert.ok(html.includes(v),v);
 assert.doesNotMatch(html,/Money received for outside work/);
});
test('overseas visit lists donor-specific funding breakdowns, no missing amount if nested values supplied',()=>{
 const r=record(5,'4','Visits outside the UK',{Purpose:'Speaking engagement',StartDate:'2026-03-06',EndDate:'2026-03-08'});
 r.details.locations=[{Country:'United States',Destination:'Palm Beach'}];
 r.details.donors=[{fields:{Name:'Sponsor A',PaymentType:'In kind',PaymentDescription:'Flights and two hotel nights'},money:[amount(946646)]},{fields:{Name:'Sponsor B',PaymentType:'Monetary'},money:[amount(10000,'USD')]}];
 const html=interestCard(r);
 for(const v of ['Palm Beach, United States','6 Mar 2026','8 Mar 2026','Sponsor A','Sponsor B','£9,466.46','US$100.00','Flights and two hotel nights'])assert.ok(html.includes(v),v);
 assert.doesNotMatch(html,/No usable monetary|No structured amount/);
});
test('miscellaneous and legacy do not invent values; filter preserves IDs and safe markup',()=>{
 const misc=record(6,'8','Miscellaneous',{Description:'Shares in Example PLC held by Example Holdings',MiscellaneousInterestType:'Financial interest'});
 const html=interestCard(misc);assert.match(html,/Shares in Example PLC/);assert.doesNotMatch(html,/£0.00|No structured amount/);
 const malicious=record(7,'3','Gifts and hospitality',{DonorName:'<img src=x onerror=alert(1)>',PaymentDescription:'<script>alert(1)</script>'});
 assert.doesNotMatch(interestCard(malicious),/<img|<script>/);
 const data={schema:2,date:'2026-12-21',members:{99:[parent,paid,misc]}};
 let view=interestRegisterMarkup(data,'99','earnings');
 assert.match(view,/Example Bullion/);assert.match(view,/Outside earnings \(1\)/);assert.doesNotMatch(view,/Shares in Example PLC/);
 view=interestRegisterMarkup({schema:1,date:data.date,members:{99:[{...paid,details:undefined}]}},'99');
 assert.match(view,/predates detailed interest records/);assert.doesNotMatch(view,/Money received for outside work/);
});
