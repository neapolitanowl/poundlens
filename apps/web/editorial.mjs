// Reviewed records only. Do not populate these arrays from news searches or social feeds.
// Each record must have an original source, date, documented outcome and separately verified identities.
export const sharedCases=Object.freeze([{
 title:'House-provided stationery and correspondence with judges',
 date:'2021-07-21',status:'Committee on Standards findings and recommendations',
 source:'https://committees.parliament.uk/committee/290/committee-on-standards/news/156736/committee-on-standards-publishes-report-on-the-conduct-of-mrs-natalie-elphicke-sir-roger-gale-adam-holloway-bob-ste',
 summary:'The Committee found that five MPs used House-provided stationery for correspondence seeking improperly to influence a judicial process, breaching the parliamentary Code of Conduct. The Committee stated that there was no suggestion that the letters actually changed the hearing outcome. This concerns parliamentary resources and conduct, not an IPSA expense-payment finding.',
 people:[
  {id:'4795',name:'Natalie Elphicke',year:'2021-22',role:'Committee recommended a one-sitting-day suspension and written apology.'},
  {id:'87',name:'Roger Gale',year:'2021-22',role:'Committee recommended a one-sitting-day suspension and written apology.'},
  {id:'1522',name:'Adam Holloway',year:'2021-22',role:'Committee recommended an apology by personal statement.'},
  {id:'3919',name:'Bob Stewart',year:'2021-22',role:'Committee recommended an apology by personal statement.'},
  {id:'1500',name:'Theresa Villiers',year:'2021-22',role:'Committee recommended a one-sitting-day suspension and written apology.'}
 ]
}]);
export const statements=Object.freeze([{
 id:'1423',title:'COVID-19 guidance: statement to the Commons and later Privileges Committee finding',
 quote:'all guidance was followed completely in No. 10.',
 statementDate:'2021-12-01',statementSource:'https://hansard.parliament.uk/pdf/Commons/2021-12-01#page=8',
 recordDate:'2023-06-15',recordSource:'https://publications.parliament.uk/pa/cm5803/cmselect/cmprivi/564/report.html',
 record:'The House of Commons Committee of Privileges concluded that Boris Johnson had misled the House in this and other statements about compliance with COVID rules and guidance. This is an official parliamentary conduct finding, not an expense investigation or criminal judgment.',
 context:'The original answer responded to a question about a December 2020 gathering. Johnson said he believed his comments were true and had relied on assurances; he later acknowledged a fixed penalty notice for a separate June 2020 event and apologised. The full report records his account and the Committee’s reasoning.'
}]);
export function reviewedCases(id,records=sharedCases){return records.filter(c=>c.people.some(p=>p.id===id))}
export function reviewedStatements(id,records=statements){return records.filter(s=>s.id===id)}
export function newsLinks(name){
 const q='"'+String(name).replaceAll('"','')+'"';
 return [['Latest news',q+' UK Parliament'],['Spending and expenses',q+' IPSA expenses'],['Policy and public statements',q+' MP policy']].map(([label,query])=>({label,url:'https://news.google.com/search?q='+encodeURIComponent(query)+'&hl=en-GB&gl=GB&ceid=GB%3Aen'}));
}
