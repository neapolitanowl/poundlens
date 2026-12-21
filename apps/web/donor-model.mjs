// The official register's funding types are not equivalent to MP expenses.
export const types=Object.freeze({
 'Cash':'Private cash',
 'Non Cash':'Non-cash support',
 'Public Funds':'Public funding',
 'Exempt Trust':'Exempt trust'
});
export const partyAliases=Object.freeze({
 'Alliance':'Alliance - Alliance Party of Northern Ireland',
 'Conservative':'Conservative and Unionist Party',
 'Democratic Unionist Party':'Democratic Unionist Party - D.U.P.',
 'Labour':'Labour Party',
 'Liberal Democrat':'Liberal Democrats',
 'Plaid Cymru':'Plaid Cymru - The Party of Wales',
 'Scottish National Party':'Scottish National Party (SNP)',
 'Social Democratic & Labour Party':'SDLP (Social Democratic & Labour Party)',
 'Traditional Unionist Voice':'Traditional Unionist Voice - TUV'
});
export const officialPartyName=name=>Object.hasOwn(partyAliases,name)?partyAliases[name]:String(name||'');
export function donorPage({party='',q='',type=''}={}){
 const p=new URLSearchParams({v:'2.1.1',view:'donors'});
 if(party)p.set('party',officialPartyName(party));
 if(q)p.set('q',q);
 if(type&&(Object.hasOwn(types,type)||type==='same-name'))p.set('type',type);
 return 'records.html?'+p;
}
export function donorSource(reference){
 if(!/^(?:C|NC|PF|ET|T|E)\d{7}$/.test(reference))return null;
 return 'https://search.electoralcommission.org.uk/English/Donations/'+reference;
}
export function filterDonors(rows,{query='',party='',type=''}={}){
 const terms=query.trim().toLowerCase().split(/\s+/).filter(Boolean);
 return rows.filter(r=>(!party||r.party===officialPartyName(party))&&(!type||r.type===type)&&terms.every(t=>[r.reference,r.party,r.donor,r.donorStatus,r.type,r.unit].join(' ').toLowerCase().includes(t)));
}
export function donorTotals(rows){
 const t=Object.fromEntries(Object.keys(types).map(k=>[k,{count:0,pence:0}]));
 for(const r of rows){
  if(!Object.hasOwn(t,r.type)||!Number.isSafeInteger(r.amount))throw Error('Unrecognised funding type or amount');
  t[r.type].count++;t[r.type].pence+=r.amount;if(!Number.isSafeInteger(t[r.type].pence))throw Error('Unsafe total');
 }
 return t;
}
export const cryptoContext=Object.freeze({
 party:'Reform UK',members:[{id:'5091',name:'Nigel Farage'},{id:'5161',name:'Richard Tice'}],
 references:['C0844196','C0844195'],meeting:'2025-09-25',disclosed:'2026-12-18',
 minutes:'https://www.bankofengland.co.uk/freedom-of-information/2026/governors-meeting-with-reform-mps',
 reporting:'https://apnews.com/article/b0fc280daea945583a5389b4da75f4e6'
});

// Aggregate the same named source across the captured register, not just active
// filters. Cash, value in kind and public funding remain separate measures.
export function donorBreakdown(rows,name){
 const key=s=>String(s).trim().toLocaleLowerCase('en-GB');
 const matched=rows.filter(r=>key(r.donor)===key(name));
 const totals=donorTotals(matched),groups=new Map();
 for(const r of matched){if(!groups.has(r.party))groups.set(r.party,[]);groups.get(r.party).push(r)}
 const summarise=byType=>Object.values(byType).reduce((n,x)=>n+x.pence,0);
 const parties=[...groups].map(([party,lines])=>{const byType=donorTotals(lines);return {party,count:lines.length,byType,total:summarise(byType)}}).sort((a,b)=>b.total-a.total||a.party.localeCompare(b.party));
 return {count:matched.length,totals,total:summarise(totals),parties};
}
