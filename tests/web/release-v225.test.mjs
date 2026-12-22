import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {organisationKey,supplierLinks} from '../../scripts/supplier-links-model.mjs';
import {purposeBrief} from '../../apps/web/event-context.mjs';
import {supplementaryReporting} from '../../apps/web/spending-context.mjs';
const read=n=>JSON.parse(fs.readFileSync(new URL('../../apps/web/transparency/'+n+'.json',import.meta.url),'utf8'));
test('All verified named regional mayors have their own record page and official source links',()=>{
 const mayors=read('regional-mayors'),d=read('role-records');for(const [code,r] of Object.entries(mayors.rows)){if(!r.name){assert.equal(d.roles[code],undefined);continue}assert.equal(d.roles[code].name,r.name);assert.ok(d.roles[code].sources.some(s=>s[1]===r.expenses))}
 const rows=Object.values(d.roles).flatMap(r=>r.rows);assert.ok(rows.length>=300);
 assert.ok(rows.every(r=>/^\d{4}-\d{2}-\d{2}$/.test(r.date)&&r.source.startsWith('https://')&&r.value&&r.kind&&r.status));
 assert.ok(d.roles.burnham.rows.some(r=>r.status.includes('Declined')));
 assert.ok(d.roles.boris.rows.some(r=>r.kind==='Approved GLA expense'));
 assert.ok(d.roles.London.rows.some(r=>r.value.includes('per ticket')));
});
test('Historic interests include expired entries without combining current and historical register',()=>{
 const d=read('commons-interests-history');assert.match(d.source,/ExcludeExpired=False/);assert.ok(d.count>=10000);assert.ok(Object.keys(d.members).length>=900);
 assert.ok(d.members['1427'].length>0);assert.ok(d.scope.includes('Not a lifetime total'));assert.equal(new Set(Object.values(d.members).flat().map(r=>r.id)).size,Object.values(d.members).flat().length);
});
test('Supplier names use legal suffix normalization, not fuzzy identity or undisclosed employees',()=>{
 assert.equal(organisationKey('LNT Solutions Ltd'),'lnt solutions limited');assert.notEqual(organisationKey('KPMG UK Ltd'),organisationKey('KPMG LLP'));
 const d=read('supplier-links');assert.ok(d.scope.awardCount>0);assert.ok(d.groups.length>=3);
 const lnt=d.groups.find(g=>g.key==='lnt solutions limited');assert.ok(lnt.donations.length);assert.ok(lnt.affiliations[0].donations.every(x=>x.received>=lnt.affiliations[0].start&&x.received<=lnt.affiliations[0].end));assert.ok(lnt.affiliations[0].source.includes('company-information.service.gov.uk'));
 assert.ok(d.groups.every(g=>g.donations.length||g.affiliations.length||g.interests.length||g.events.length));
 const fake=supplierLinks({awards:[{status:'active',url:'https://example.gov.uk/award',source:'A',ocid:'x',awardId:'y',noticeDate:'2026-01-01',suppliers:['Example Ltd'],amount:100}],donations:[{name:'Example Ltd Trading',received:'2026-01-02',source:'https://example.gov.uk/donation',amount:100,donorStatus:'Company'}],interests:{},people:{}});assert.equal(fake.groups.length,0);
});
test('Every purpose has a cautious explanation, reviewed details only when person, date and purpose match',()=>{
 const matched=purposeBrief({name:'Lord Coaker',kind:'travel',date:'2026-09-27',title:'Defence diplomacy and ADEX'});assert.match(matched.text,/Tajikistan/);assert.ok(matched.links.length);
 const other=purposeBrief({name:'Someone else',kind:'travel',date:'2026-09-27',title:'Defence diplomacy and ADEX'});assert.match(other.text,/No further verified explanation/);assert.equal(other.links.length,0);
 assert.match(purposeBrief({kind:'meeting',what:'Policy'}).text,/not a payment/);
 assert.match(supplementaryReporting({event:'world-cup-atlanta',kind:'travel'}),/group-cost-report/);assert.equal(supplementaryReporting({event:'world-cup-atlanta',kind:'hospitality'}),'');
});
