import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {realAmount,baseYear,cpiSums} from '../../apps/web/inflation.mjs';
import {voteLabel} from '../../apps/web/member-records.mjs';
import {siteConfig,donationLink,donationWidgetLink} from '../../apps/web/site-config.mjs';
const data=n=>JSON.parse(fs.readFileSync(new URL('../../apps/web/transparency/'+n+'.json',import.meta.url)));
test('CPI series matches published snapshot and retains unavailable years',()=>{
 assert.deepEqual(cpiSums,data('inflation').sums);assert.equal(realAmount(12345,baseYear),12345);
 assert(realAmount(10000,'2010-11')>10000);assert.equal(realAmount(null,'2010-11'),null);assert.equal(realAmount(10000,'2026-27'),null);assert(realAmount(-10000,'2010-11')<-10000);
});
test('vote labels do not turn unspecified records into abstentions',()=>{
 assert.equal(voteLabel({inAffirmativeLobby:true}), 'Aye');assert.equal(voteLabel({inNegativeLobby:true,actedAsTeller:true}),'No (teller)');assert.equal(voteLabel({}),'Not specified');
});
test('donation targets only the verified provider profile',()=>{
 assert.equal(donationLink(siteConfig.donationUrl),'https://buymeacoffee.com/poundlens');
 const widget=new URL(donationWidgetLink(siteConfig.donationUrl));
 assert.equal(widget.origin,'https://buymeacoffee.com');
 assert.equal(widget.pathname,'/widget/page/poundlens');
 assert.equal(widget.searchParams.get('description'),'Support PoundLens');
 assert.equal(widget.searchParams.get('color'),'#12664f');
 for(const bad of ['http://buymeacoffee.com/poundlens','https://example.com/poundlens','https://buymeacoffee.com.evil.test/poundlens','https://buymeacoffee.com/poundlens?redirect=evil','https://buymeacoffee.com/poundlens/other','https://user@buymeacoffee.com/poundlens','javascript:alert(1)'])assert.equal(donationWidgetLink(bad),null);

});
test('contract award identifiers unique within source and no invented value',()=>{
 const rows=data('contracts').rows;assert.equal(new Set(rows.map(r=>[r.source,r.ocid,r.awardId].join('|'))).size,rows.length);
 assert(rows.some(r=>r.amount===null));assert(rows.every(r=>r.suppliers.length>0&&r.url.startsWith('https://www.')));
});
