import {value,labels} from './model.mjs?v=2.2.4&ui=10';
export function byParty(members,metric){
 if(!Object.hasOwn(labels,metric))throw Error('Unsupported party measure');
 const grouped=new Map();
 for(const m of members){
  const party=m.party||'Party not confirmed';
  if(!grouped.has(party))grouped.set(party,{party,records:0,available:0,total:0});
  const g=grouped.get(party);g.records++;
  const amount=value(m,metric);if(Number.isSafeInteger(amount)){g.available++;g.total+=amount;if(!Number.isSafeInteger(g.total))throw Error('Unsafe total')}
 }
 return [...grouped.values()].map(g=>({...g,total:g.available?g.total:null,average:g.available?Math.round(g.total/g.available):null})).sort((a,b)=>a.party.localeCompare(b.party,'en-GB'));
}
export function governmentRows(data,year,query=''){
 const i=data.years.indexOf(year);if(i<0)throw Error('Unknown financial year');
 if(data.qaNotes?.[year])return [];
 const terms=query.toLowerCase().trim().split(/\s+/).filter(Boolean);
 const rows=data.series.filter(s=>s.parent!=='total').map(s=>({...s,amount:s.values[i]}));
 return rows.filter(s=>terms.every(t=>(s.label+' '+s.keywords).toLowerCase().includes(t))).sort((a,b)=>b.amount-a.amount||a.label.localeCompare(b.label));
}
export function governmentTotal(data,year,key){const i=data.years.indexOf(year);const s=data.series.find(r=>r.id===key);if(i<0||!s)throw Error('Unknown measure or year');return s.values[i]}
export const billions=n=>new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP',minimumFractionDigits:1,maximumFractionDigits:1}).format(n/10)+'bn';
