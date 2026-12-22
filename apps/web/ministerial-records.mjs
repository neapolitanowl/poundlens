// Reviewed public transparency records, captured 2026-12-21 from official previews.
// Values are integer pence; nil, pending, malformed and missing are distinct.
// IDs link to independently verified UK Parliament member profiles, not names alone.
import {expandedPeople,expandedSources,expandedRecords} from './ministerial-additions.mjs?v=2.2.5&ui=11';
import {ministerialTravel,source} from './ministerial.mjs?v=2.2.5&ui=11';
export const reviewedOn='2026-12-21';
export const people=expandedPeople;
const dcms='Department for Culture, Media and Sport (DCMS)';
export const sources=Object.freeze({
 ...expandedSources,
 no10:{department:source.department,title:'No. 10 overseas travel, July–September 2026',period:'July–September 2026',published:source.published,url:source.preview,publication:source.publication,rows:5},
 dcmsQ1:{department:dcms,title:'DCMS overseas travel, April–June 2026',period:'April–June 2026',published:'2026-09-24',url:'https://www.gov.uk/csv-preview/6ab50c02734e2435f202efe4/DCMS_ministerial_overseas_travel__1_April_to_30_June_2026.csv',rows:4},
 dcmsQ2:{department:dcms,title:'DCMS overseas travel, July–September 2026',period:'July–September 2026',published:'2026-12-15',url:'https://www.gov.uk/csv-preview/6b214cfd151adcdc01d0c806/DCMS_ministerial_overseas_travel__1_July_to_30_September_2026.csv',publication:'https://www.gov.uk/government/publications/dcms-ministers-gifts-hospitality-travel-and-meetings-q2-2627',rows:8},
 dcmsJuly:{department:dcms,title:'DCMS ministerial hospitality, July 2026',period:'July 2026',published:'2026-08-27',url:'https://www.gov.uk/csv-preview/6a8f42823b22fb169dc18e77/2026-08-26_-_Hospitality_Split_by_Department_for_Culture__Media_and_Sport.csv',rows:23}
});
const item=(sourceId,row,kind,personId,name,fields={})=>({id:sourceId+'-'+row,sourceId,row,kind,personId,name,year:'2026-27',...fields});
const trip=(s,row,id,name,date,end,destination,title,travel,associated,total,extra={})=>item(s,row,'travel',id,name,{date,end,destination,title,travel,associated,total,state:total===null?'pending':'published',...extra});
const nil=(s,row,id,name,kind)=>item(s,row,kind,id,name,{title:'Nil return',state:'nil',date:null,total:null});
const hospitality=(row,id,name,date,provider,title,total,guest,event=null)=>item('dcmsJuly',row,'hospitality',id,name,{date,provider,title,total,guest,state:'published',event});
export const records=Object.freeze([
 ...expandedRecords,
 ...ministerialTravel.map((r,i)=>trip('no10',i+1,r.minister==='Andy Burnham'?'1427':'4514',r.minister,r.start,r.end,r.destination,r.purpose,r.travel,r.associated,r.total,{associatedStatus:r.associatedStatus,officials:r.officials,spouse:r.spouse,mode:i===2||i===3?'RAF':'G-GBNI',...(i===0?{event:'nato-ankara'}:{})})),
 trip('dcmsQ1',1,'4607','Stephanie Peacock','2026-06-22','2026-06-25','Boston, USA','World Cup and stakeholder engagements',787199,null,787199,{associatedStatus:'N/A',mode:'Scheduled flight',spouse:'No'}),
 nil('dcmsQ1',2,'3966','Ian Murray','travel'),
 trip('dcmsQ1',3,'4082','Lisa Nandy','2026-05-18','2026-05-21','Los Angeles, USA','Greater Together LA event',1172158,94395,1266553,{mode:'Scheduled flight and car',spouse:'Nil return'}),
 trip('dcmsQ1',4,'4966','Fiona Twycross','2026-05-14','2026-05-16','Nice, Antibes and Cannes, France','Cannes Film Festival',74585,79662,154247,{mode:'Scheduled flight and car',spouse:'No'}),
 trip('dcmsQ2',1,'4082','Lisa Nandy','2026-07-15','2026-07-15','Atlanta, USA','World Cup semi-final',null,null,null,{state:'format-review',rawTravel:'£9,919,24',rawTotal:'£9,919,24',approxPounds:9919,associatedStatus:'Nil return',mode:'Scheduled flight',spouse:'No',event:'world-cup-atlanta'}),
 nil('dcmsQ2',2,'4491','Vicky Foxcroft','travel'),
 nil('dcmsQ2',3,null,'Liz Lloyd','travel'),
 nil('dcmsQ2',4,null,'Ruth Mackenzie','travel'),
 trip('dcmsQ2',5,'3966','Ian Murray','2026-09-07','2026-09-07','Nice, France','Lumière Film Summit',19109,0,19109,{mode:'Scheduled flight',spouse:'No'}),
 trip('dcmsQ2',6,'3966','Ian Murray','2026-09-12','2026-09-14','Toronto, Canada','Canadian co-production treaty',1104889,0,1104889,{mode:'Scheduled flight',spouse:'No'}),
 nil('dcmsQ2',7,'4607','Stephanie Peacock','travel'),
 nil('dcmsQ2',8,'4966','Fiona Twycross','travel'),
 hospitality(1,'4082','Lisa Nandy','2026-07-05','Motorsport UK','British Grand Prix ticket and hospitality',120000,'No','british-grand-prix'),
 hospitality(2,'4082','Lisa Nandy','2026-07-13','UK Music','Summer party',5600,'No','uk-music-party'),
 hospitality(3,'4082','Lisa Nandy','2026-07-15','FIFA','England v Argentina World Cup ticket',95000,'No','world-cup-atlanta'),
 hospitality(4,'3966','Ian Murray','2026-07-02','BBC','Wimbledon ticket',13500,'No'),
 hospitality(5,'3966','Ian Murray','2026-07-08','British Fashion Council','Drinks reception',20000,'No'),
 hospitality(6,'3966','Ian Murray','2026-07-13','UK Music','Summer party',5600,'No','uk-music-party'),
 hospitality(7,'3966','Ian Murray','2026-07-31','Commonwealth Games','Commonwealth Games ticket',3100,'No'),
 hospitality(8,'4607','Stephanie Peacock','2026-07-05','Motorsport UK','British Grand Prix ticket and hospitality',240000,'Yes','british-grand-prix'),
 hospitality(9,'4607','Stephanie Peacock','2026-07-08','National Theatre','War Horse tickets',11000,'No'),
 hospitality(10,'4607','Stephanie Peacock','2026-07-10','Lawn Tennis Association','Wimbledon LTA box ticket',80000,'No'),
 hospitality(11,'4607','Stephanie Peacock','2026-07-11','Wimbledon','Royal Box ticket',136000,'Yes'),
 hospitality(12,'4607','Stephanie Peacock','2026-07-16','The Open','The Open ticket',39500,'No'),
 hospitality(13,'4607','Stephanie Peacock','2026-07-22','Commonwealth Games','Games family hospitality ticket, day 1',3100,'No'),
 hospitality(14,'4607','Stephanie Peacock','2026-07-23','Commonwealth Games','Games family hospitality ticket, day 2',3100,'No'),
 hospitality(15,'4607','Stephanie Peacock','2026-07-24','Commonwealth Games','Games family hospitality ticket, day 3',3100,'No'),
 hospitality(16,'4607','Stephanie Peacock','2026-07-24','Commonwealth Games','Women’s netball Royal Box ticket',6500,'No'),
 hospitality(17,'4966','Baroness Twycross','2026-07-05','England and Wales Cricket Board','Women’s T20 World Cup final',25000,'Yes'),
 hospitality(18,'4966','Baroness Twycross','2026-07-01','Live Nation','Harry Styles concert ticket',20925,'Yes'),
 hospitality(19,'4966','Baroness Twycross','2026-07-03','Lawn Tennis Association','Wimbledon ticket',17500,'Yes'),
 hospitality(20,'4966','Baroness Twycross','2026-07-17','Royal Albert Hall','First Night of the Proms tickets',16464,'Yes'),
 nil('dcmsJuly',21,'4491','Vicky Foxcroft','hospitality'),
 nil('dcmsJuly',22,null,'Ruth Mackenzie','hospitality'),
 nil('dcmsJuly',23,'5414','Baroness Lloyd of Effra','hospitality')
]);
// Separate contextual records. Never include their amounts in official expense totals.
export const contexts=Object.freeze([
 {id:'media-licence',kind:'policy',title:'Proposed National Media Licence',date:'2026-12-16',people:['4082','1427'],publisher:'GOV.UK / DCMS',url:'https://www.gov.uk/government/news/first-cut-to-licence-fee-in-history-brings-price-down-for-millions-of-households',summary:'The Government announced plans for a £150 annual licence for all households, with a proposed £100 basic tier subject to consultation and existing concessions retained. At the standard proposed rate, a household currently paying £180 would save £30; one currently paying nothing would face an additional £150. This is a policy announcement, not an expense or a finding of misconduct.',related:'The announcement names the Prime Minister and Culture Secretary. The travel and hospitality records are separately published disclosures; neither establishes a causal connection to the proposed charge.'},
 {id:'world-cup-news',kind:'reporting',title:'World Cup flights: reported group cost',date:'2026-12-19',people:['4082'],event:'world-cup-atlanta',publisher:'The Sun, reporting on BBC freedom-of-information reporting',url:'https://www.thesun.co.uk/news/41451302/lisa-nandy-world-cup-flights-cost-taxpayers/',relatedUrl:'https://www.bbc.co.uk/news/articles/ck9872g0z686o',summary:'Reporting puts the flights for Nandy and two accompanying officials at around £25,000. This is a reported group cost, not her individual ticket, and may overlap her official travel entry. The underlying FOI response has not been independently obtained by PoundLens.',response:'The department said attendance at major sporting events supports British teams and engagement with international stakeholders. The reporting also says the Government maintained that no rules were breached. This is the reported response, not an independent legal finding.',related:'The July travel entry and FIFA hospitality declaration identify the same World Cup semi-final on 15 July. The disclosures do not establish whether cheaper travel options were considered or what measurable benefits resulted.'}
]);
export function memberUrl(id,name='',year='2026-27'){
 const p=new URLSearchParams({mp:String(id),year});
 if(name)p.set('q',name);
 return 'mps.html?'+p.toString();
}
export function ministerialUrl(id,name=''){
 const p=new URLSearchParams();
 if(id)p.set('mp',String(id));if(name)p.set('name',name);
 return 'ministerial.html?'+p.toString();
}
export const relevantRecords=id=>records.filter(r=>r.personId===String(id));
export const relevantContexts=id=>contexts.filter(c=>c.people.includes(String(id)));
export const memberCount=id=>relevantRecords(id).filter(r=>!['nil','not-applicable'].includes(r.state)).length;
// Event topics describe the published activity, never a finding of private use.
export function topicOf(r){
 if(r.topic)return r.topic;
 if(r.state==='nil'||r.state==='not-applicable')return 'no-record';
 if(/world cup|grand prix|wimbledon|commonwealth games|film festival|theatre|war horse|the open|netball|cricket|concert|proms|royal box|sporting|film summit/i.test(r.title))return 'events';
 return 'other';
}
export const partyOf=r=>people[r.personId]?.party||'Not confirmed';
export const fundingLabels={travel:'Public spending · government travel',hospitality:'Hospitality received · benefit supplied by provider'};
// Only classify what the cited register actually establishes. A named provider
// is not proof of the ultimate funding source. Travel totals do not identify
// the settlement method. Never promote a declaration into a reimbursement.
export function fundingEvidence(r){
 const department=sources[r.sourceId]?.department||'Reporting department not specified';
 if(['nil','not-applicable'].includes(r.state))return {kind:'no-item',label:'No item declared',amountLabel:'No amount supplied',facts:[],note:'No amount supplied in this row; this does not establish zero spending elsewhere.'};
 if(r.kind==='hospitality')return {
  kind:'provider-benefit',label:fundingLabels.hospitality,amountLabel:'Declared value of benefit received',
  facts:[['What was received',r.title],...(r.provider?[['Provided by',r.provider]]:[])],
  note:'Declared value of hospitality received. This is not a confirmed public expense and is kept separate from public spending totals.',
  short:r.provider?'Provided by '+r.provider:'Hospitality received'
 };
 if(r.kind==='travel')return {
  kind:'public-travel',label:fundingLabels.travel,amountLabel:'Reported public travel cost',
  facts:[['What was provided','Travel for '+r.title],...(sources[r.sourceId]?.department?[['Public spending reported by',department]]:[])],
  note:'Reported government travel expenditure, which may cover more than the minister alone.',
  short:'Public spending · government travel'
 };
 return {kind:'unknown',label:'Funding not established',amountLabel:'Reported value',facts:[],note:'Check the original declaration.'};
}
const fundingEscape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function fundingMarkup(r){
 const e=fundingEvidence(r);
 if(!e.facts.length)return '';
 return '<div class="funding-evidence" data-funding-kind="'+e.kind+'"><dl class="funding-facts">'+e.facts.map(([label,value])=>'<div><dt>'+fundingEscape(label)+'</dt><dd>'+fundingEscape(value)+'</dd></div>').join('')+'</dl><p>'+fundingEscape(e.note)+'</p></div>';
}
// Presentation only: never modify the source record or treat an inferred
// reference point as an actual departure, direct flight or verified itinerary.
const statedPlace=value=>{
 const v=typeof value==='string'?value.trim():'';
 return v&&!/^(?:n\/?a|nil(?: return)?|none|unknown|no information|not (?:specified|stated|reported|available|disclosed|known)(?: in (?:the )?(?:reviewed )?(?:source|table|record))?|[-–—])$/i.test(v)?v:null;
};
export function travelDeparture(r){
 if(r.kind!=='travel'||['nil','not-applicable'].includes(r.state))return null;
 const actual=statedPlace(r.origin);
 if(actual)return {place:actual,assumed:false};
 const destination=statedPlace(r.destination);
 // Only allow the illustrative UK capital reference on reviewed ministerial
 // travel sources with a stated destination away from London.
 const travelSource=/(?:overseas|ministerial) travel/i.test(sources[r.sourceId]?.title||'');
 const londonArea=/\b(?:London|Westminster|Heathrow|Gatwick|Stansted|Luton|LCY|LHR)\b/i;
 if(travelSource&&destination&&!londonArea.test(destination))return {place:'London',assumed:true};
 return null;
}
export function trailCaveat(rows){
 if(rows.every(r=>r.kind==='travel'))return 'Separate government travel disclosures for the same event. Group costs may include officials; check scope and possible overlap before adding them.';
 if(rows.every(r=>r.kind==='hospitality'))return 'Separate benefits received at the same event. The figures are declared values of those benefits. The actual funding and any reimbursement need separate evidence.';
 return 'The public travel cost and the value of the benefit received are separate measures. A shared event does not establish that the government paid for the ticket, that anyone was reimbursed, or that either figure was private spending. Do not add the two amounts.';
}
export function filterRecords({id='',query='',kind='',department='',event='',party='',provider='',topic='',status='',sort='recent',year=''}={}){
 const terms=query.trim().toLocaleLowerCase('en-GB').split(/\s+/).filter(Boolean);
 let rows=records.filter(r=>(!id||r.personId===id)&&(!year||r.year===year)&&(!kind||(r.kind===kind&&!['nil','not-applicable'].includes(r.state)))&&(!department||sources[r.sourceId].department===department)&&(!event||r.event===event)&&(!party||partyOf(r)===party)&&(!provider||r.provider===provider)&&(!topic||topicOf(r)===topic)&&(!status||(status==='review'?['arithmetic-review','format-review','pending'].includes(r.state):r.state===status))&&terms.every(t=>[r.name,people[r.personId]?.name,people[r.personId]?.seat,partyOf(r),r.destination,r.provider,r.title,r.date,r.end,sources[r.sourceId].department].filter(Boolean).join(' ').toLowerCase().includes(t)));
 const fundingOrder=r=>['nil','not-applicable'].includes(r.state)?2:r.kind===(sort==='hospitality-first'?'hospitality':'travel')?0:1;
 return rows.sort((a,b)=>(sort==='amount'?(b.total??-1)-(a.total??-1):['public-first','hospitality-first'].includes(sort)?fundingOrder(a)-fundingOrder(b):0)||(b.date||'').localeCompare(a.date||'')||a.id.localeCompare(b.id));
}
export function totals(rows){
 const sum=(kind)=>rows.filter(r=>r.kind===kind&&r.state==='published'&&Number.isSafeInteger(r.total)).reduce((n,r)=>n+r.total,0);
 return {travel:sum('travel'),hospitality:sum('hospitality'),travelCount:rows.filter(r=>r.kind==='travel'&&r.state==='published').length,hospitalityCount:rows.filter(r=>r.kind==='hospitality'&&r.state==='published').length,pending:rows.filter(r=>r.state==='pending').length,formatReview:rows.filter(r=>r.state==='format-review').length,arithmeticReview:rows.filter(r=>r.state==='arithmetic-review').length,nil:rows.filter(r=>r.state==='nil').length,notApplicable:rows.filter(r=>r.state==='not-applicable').length};
}
export function breakdown(rows,key){
 const grouped=new Map();
 for(const r of rows){
  const k=key(r);
  if(!grouped.has(k))grouped.set(k,[]);
  grouped.get(k).push(r);
 }
 return [...grouped].map(([label,items])=>({label,rows:items.length,people:new Set(items.map(r=>r.personId).filter(Boolean)).size,...totals(items)})).sort((a,b)=>b.travel-a.travel||b.hospitality-a.hospitality||a.label.localeCompare(b.label));
}
export function relatedRecords(record){
 return record.event?records.filter(r=>r.event===record.event&&r.id!==record.id):[];
}
export function sameProvider(record){
 return record.provider?records.filter(r=>r.id!==record.id&&r.provider===record.provider):[];
}
export const govSearch=name=>'https://www.gov.uk/search/all?'+new URLSearchParams({keywords:name+' ministerial travel hospitality'});
