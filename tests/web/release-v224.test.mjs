import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {representativeSeats,currentPrimeMinister} from '../../apps/web/public-office.mjs';
import {donationHeading,donorIdentity} from '../../apps/web/review-links.mjs';
const read=p=>JSON.parse(fs.readFileSync(new URL('../../apps/web/transparency/'+p+'.json',import.meta.url)));
test('All current constituency names resolve to official Parliament roster; each current council has own seat mapping',()=>{
 const geo=read('council-representatives'),roster=read('commons-directory');
 assert.equal(Object.keys(geo.seats).length,650);
 assert.ok(Object.keys(geo.councils).length>=380);
 const all=new Set();
 for(const code of Object.keys(geo.councils)){
   const reps=representativeSeats(geo,roster,code);
   for(const x of reps){assert.ok(x.member,code+' '+x.seat);all.add(x.code);}
 }
 assert.equal(all.size,650);
 assert.ok(representativeSeats(geo,roster,'E09000007').length>=2);
 assert.deepEqual(representativeSeats(geo,roster,'E99999999'),[]);
});
test('PM badge transfers only to the verified new current officeholder',()=>{
 const roster={people:[{id:'1',name:'Sir Jane Smith'},{id:'2',name:'Alex Jones'}]};
 const a={rows:[{name:'Jane Smith',current:true},{name:'Alex Jones',current:false}]};
 assert.equal(currentPrimeMinister(a,roster).id,'1');
 a.rows[0].current=false;a.rows[1].current=true;
 assert.equal(currentPrimeMinister(a,roster).id,'2');
 a.rows[0].current=true;assert.equal(currentPrimeMinister(a,roster),null);
 assert.equal(currentPrimeMinister({rows:[{name:'Unknown Jones',current:true}]},roster),null);
 const actual=currentPrimeMinister(read('prime-ministers'),read('commons-directory'));assert.ok(actual?.id);
});
test('Each combined authority link has dated mayoral context, and named mayor has actual official source links',()=>{
 const geo=read('council-representatives'),r=read('regional-mayors'),d=read('council-officeholders');
 for(const reg of Object.values(geo.regions))assert.ok(r.rows[reg.code],reg.name);
 for(const m of Object.values(r.rows)){assert.match(m.source,/^https:\/\//);if(m.name)assert.match(m.expenses,/^https:\/\//);}
 assert.ok(Object.keys(d.councils).length>=375);
});
test('Connection heading names the exact recipient; donor register type preserved',()=>{
 const rows=[{party:'Labour Party',donorStatus:'Trade Union'},{party:'Labour Party',donorStatus:'Trade Union'}];
 assert.equal(donationHeading(rows),'2 later donations from the same published name to Labour');
 assert.equal(donorIdentity(rows),'Trade Union');
 assert.match(donationHeading([...rows,{party:'Reform UK'}]),/2 recipients: Labour, Reform UK/);
 const d=read('review-links');assert.ok(d.donors.unison.every(x=>x.donorStatus==='Trade Union'));
 assert.ok(Object.values(d.donors).flat().every(x=>x.donorStatus));
});
test('Archive publisher uses explicitly named department, preserves unknown as unknown',async()=>{
 const {archivePublisher}=await import('../../apps/web/historical-ministerial.mjs');
 assert.equal(archivePublisher({title:'Cabinet Office: ministerial gifts, hospitality, travel and meetings, July to September 2024'}),'Cabinet Office');
 assert.equal(archivePublisher({title:'Department for Education - ministerial overseas travel'}),'Department for Education');
 assert.equal(archivePublisher({title:"HMT ministers' overseas travel"}),'HMT');
 assert.equal(archivePublisher({title:'Ministers quarterly return',publicationTitle:'Ministerial official collection'}),'');
 assert.equal(archivePublisher({department:'Department for Work and Pensions',title:'Travel'}),'Department for Work and Pensions');
});
