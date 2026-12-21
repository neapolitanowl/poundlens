import test from 'node:test';
import assert from 'node:assert/strict';
import {value,filtered,money,csv,service} from '../../apps/web/model.mjs';
const members=[{year:'2025-26',id:'1',name:'Alice',seat:'Seat A',party:'A',paid:0,annualTotal:400,serviceDays:365,periodDays:365},{year:'2025-26',id:'2',name:'Bob',seat:'Seat B',party:'B',paid:-23,annualTotal:null,serviceDays:0,periodDays:365},{year:'2025-26',id:'3',name:'Charlie',seat:'Seat C',party:'A',paid:100,annualTotal:100,serviceDays:9,periodDays:365}];
test('signed amounts and unavailable values',()=>{assert.equal(money(-23),'-£0.23');assert.equal(money(null),'Unavailable');assert.equal(value(members[0],'paid'),0);assert.equal(value(members[0],'salary'),null)});
test('sorts available values ahead of missing even ascending',()=>{assert.deepEqual(filtered(members,{year:'2025-26',metric:'annualTotal',direction:1}).map(m=>m.id),['3','1','2']);assert.deepEqual(filtered(members,{year:'2025-26',metric:'paid'}).map(m=>m.id),['3','1','2'])});
test('filters year, party, search and service',()=>{assert.equal(filtered(members,{year:'2026-27'}).length,0);assert.equal(filtered(members,{year:'2025-26',query:'seat b',serviceFilter:'none'})[0].name,'Bob');assert.equal(filtered(members,{year:'2025-26',party:'A',serviceFilter:'partial'})[0].id,'3');assert.equal(service(members[1]),'Not sitting in selected period')});
test('protects CSV text cells and preserves signed numeric pence',()=>{assert.equal(csv([['a"b','=SUM(1)',-20,null]]),'"a""b","\'=SUM(1)","-20",""\r\n')});

test('search accepts multiple words and diacritics',()=>{const a=[{...members[0],name:'Sîan O’Reilly',seat:'North East'}];assert.equal(filtered(a,{year:'2025-26',query:'sian oreilly'}).length,1);assert.equal(filtered(a,{year:'2025-26',query:'Sian north'}).length,1)});
