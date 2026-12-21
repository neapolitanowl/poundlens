import test from 'node:test';
import assert from 'node:assert/strict';
import {isPostcode,isPostcodePrefix,postcodeConstituencies} from '../../apps/web/reader-model.mjs';
import {filtered} from '../../apps/web/model.mjs';
import {snapshotDirectory} from '../../apps/web/directory.mjs';
import {donorBreakdown} from '../../apps/web/donor-model.mjs';
import {shareMarkup} from '../../apps/web/share.mjs';
const seat=parliamentary_constituency_2024=>({parliamentary_constituency_2024});
test('UK postcodes accept compact, mixed case and multiple whitespace formats',async()=>{
 for(const input of ['SW1A1AA','sw1a 1aa',' sW1A  1Aa ','EC1A 1BB','N19 5AA','GIR 0AA'])assert.ok(isPostcode(input),input);
 for(const input of ['n19','SW1a','sw1a 1','SW1A1A','GIR','GIR0'])assert.ok(isPostcodePrefix(input),input);
 for(const input of ['London','Labour','SW','Nandy','Jane Smith','1234'])assert.equal(isPostcodePrefix(input),false,input);
 assert.ok(isPostcodePrefix('SW',true));
 const res=await postcodeConstituencies(' sW1a 1Aa ',{fetcher:async(url,opts)=>{assert.match(url,/postcodes\/SW1A1AA$/);assert.equal(opts.credentials,'omit');assert.equal(opts.referrerPolicy,'no-referrer');return {ok:true,json:async()=>({result:seat('Cities of London and Westminster')})}}});
 assert.deepEqual(res,{seats:['Cities of London and Westminster'],exact:true,limited:false});
});
test('partial postcode lookup deduplicates 2024 constituencies and labels a capped sample',async()=>{
 const result=await postcodeConstituencies('n19',{fetcher:async(url)=>{if(url.includes('/outcodes/'))return {status:404};assert.equal(new URL(url).searchParams.get('q'),'N19');assert.equal(new URL(url).searchParams.get('limit'),'100');return {ok:true,json:async()=>({result:Array.from({length:100},(_,i)=>i%2?seat('Islington North'):seat('Holborn and St Pancras'))})}}});
 assert.deepEqual(result,{seats:['Holborn and St Pancras','Islington North'],exact:false,limited:true});
 await assert.rejects(postcodeConstituencies('N19',{fetcher:async(url)=>url.includes('/outcodes/')?{status:404}:{ok:true,json:async()=>({result:[{parliamentary_constituency:'Old seat'}]})}}),/No matching constituency/);
 await assert.rejects(postcodeConstituencies('N19 5AA',{fetcher:async()=>({ok:false,status:404})}),/not found/);
});
test('postcode seats match published constituency labels without false substring matches; party search is retained',()=>{
 const members=[{id:'1',name:'Jane Sample',seat:'Islington North BC',party:'Labour',year:'2025-26',annualTotal:1},{id:'2',name:'John Example',seat:'Islington South and Finsbury BC',party:'Conservative',year:'2025-26',annualTotal:2}];
 assert.deepEqual(filtered(members,{year:'2025-26',query:'n19',seats:['Islington North']}).map(m=>m.id),['1']);
 assert.deepEqual(filtered(members,{year:'2025-26',query:'N19',seats:[]}),[]);
 assert.equal(filtered(members,{year:'2025-26',query:'Labour'})[0].id,'1');
 assert.equal(filtered(members,{year:'2025-26',query:'Example Conservative'})[0].id,'2');
 const people={'123':{names:[{display_name:'Test Name',start_date:'2020-01-01',end_date:null}],seats:[{constituency:'Example',start_date:'2020-01-01',end_date:null}],parties:[{party_name:'Labour',start_date:'2020-01-01',end_date:null}]}};
 assert.equal(snapshotDirectory(people,'2026-12-21','Labour')[0].id,'123');
});
test('donor total across parties reconciles, and cash remains distinct from non-cash and public funding',()=>{
 const rows=[{donor:'A',party:'Party X',type:'Cash',amount:10},{donor:'a',party:'Party X',type:'Non Cash',amount:5},{donor:'A',party:'Party Y',type:'Cash',amount:20},{donor:'A',party:'Party Y',type:'Public Funds',amount:4},{donor:'Another',party:'Party X',type:'Cash',amount:500}];
 const x=donorBreakdown(rows,'A');assert.equal(x.total,39);assert.equal(x.count,4);assert.equal(x.totals.Cash.pence,30);assert.equal(x.totals['Non Cash'].pence,5);assert.equal(x.totals['Public Funds'].pence,4);assert.deepEqual(x.parties.map(p=>[p.party,p.total]),[['Party Y',24],['Party X',15]]);
});
test('sharing provides local icons and a Messenger action without loading third-party widgets',()=>{
 const markup=shareMarkup('mps.html?mp=4082','MP report');assert.match(markup,/share-whatsapp/);assert.match(markup,/share-facebook/);assert.match(markup,/share-x/);assert.match(markup,/share-messenger/);assert.match(markup,/data-messenger=/);assert.match(markup,/<svg/);assert.doesNotMatch(markup,/<script|<iframe|<img/);
 assert.equal(shareMarkup('https://other.example/x'),'');
});

test('complete outward code uses official all-constituency list, and partial inward code keeps its boundary',async()=>{
 const a=await postcodeConstituencies(' wN1 ',{fetcher:async url=>{assert.match(url,/outcodes\/WN1$/);return {ok:true,json:async()=>({result:{parliamentary_constituency:['Wigan','Makerfield','Wigan']}})}}});
 assert.deepEqual(a,{seats:['Makerfield','Wigan'],exact:false,limited:false});
 for(const input of ['sw1a1','SW1A 1','sw1 1'])await postcodeConstituencies(input,{fetcher:async url=>{assert.equal(new URL(url).searchParams.get('q'),input.toUpperCase().replace('SW1A1','SW1A 1'));return {ok:true,json:async()=>({result:[seat('Example')]})}}});
});

test('compact profile share keeps all six accessible, branded actions and preserves the selected year',()=>{
 const markup=shareMarkup('mps.html?v=2.1.1&year=2025-26&mp=4082','Lisa Nandy – published MP expenses 2025-26',{compact:true});
 assert.match(markup,/share-bar-compact/);
 for(const name of ['Copy link','Share on WhatsApp','Share on Facebook','Share on X','Share on Messenger','Copy citation HTML'])
  assert.ok(markup.includes('aria-label="'+name+'"'),name);
 assert.equal((markup.match(/class="[^"]*share-control[^"]*"/g)||[]).length,6);
 assert.match(markup,/data-copy-share="https:\/\/neapolitanowl\.github\.io\/poundlens\/mps\.html\?v=2\.1\.1&amp;year=2025-26&amp;mp=4082"/);
 assert.doesNotMatch(shareMarkup('mps.html?mp=4082','MP report',{compact:false}),/share-bar-compact/);
 assert.equal(shareMarkup('https://other.example/x','unsafe',{compact:true}),'');
});


test('all record pages use compact sharing by default with six accessible actions',()=>{
 for(const path of ['ministerial.html?mp=4082#dcmsJuly-3','connections.html#world-cup-atlanta','records.html?view=donors#donor-context','mps.html?mp=4082']){
  const markup=shareMarkup(path,'Official record');
  assert.match(markup,/share-bar-compact/);
  assert.equal((markup.match(/class="[^"]*share-control[^"]*"/g)||[]).length,6);
  assert.match(markup,/aria-label="Copy link"/);
  assert.match(markup,/aria-label="Copy citation HTML"/);
  assert.match(markup,/aria-label="Share on Messenger"/);
 }
});
