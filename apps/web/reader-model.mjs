// Reader-facing calculations: amounts remain in integer pennies unless specified.
export const household = Object.freeze({weeklyPence:67660,year:'2024-25',annualPence:67660*52,
 source:'https://www.ons.gov.uk/peoplepopulationandcommunity/personalandhouseholdfinances/expenditure/bulletins/familyspendingintheuk/april2024tomarch2025'});
export const populationSource='https://www.ons.gov.uk/peoplepopulationandcommunity/populationandmigration/populationestimates/timeseries/ukpop';
export const householdSource='https://www.ons.gov.uk/peoplepopulationandcommunity/birthsdeathsandmarriages/families/bulletins/familiesandhouseholds/2025';
// ONS UKPOP, released 26 November 2026. Explicit keys prevent shifted years.
const people=Object.freeze({2003:59636700,2004:59950400,2005:60413300,2006:60827000,2007:61319100,2008:61823800,2009:62260500,2010:62759500,2011:63285100,2012:63710500,2013:64138200,2014:64618700,2015:65087000,2016:65605800,2017:65964300,2018:66286700,2019:66627500,2020:66739900,2021:66978000,2022:67680000,2023:68588000,2024:69256300,2025:69483900});
export function denominator(year,mode){
 const y=Number(year.slice(0,4));
 return mode==='person'?people[y]??null:mode==='household'&&y===2025?29000000:null;
}
export function spendingUnit(million,year,mode){
 if(million===null||!Number.isFinite(million))return 'Not available';
 const gb=new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP',minimumFractionDigits:0,maximumFractionDigits:mode==='total'?2:0});
 if(mode==='total')return Math.abs(million)>=1000?gb.format(million/1000)+'bn':gb.format(million)+'m';
 if(mode==='exact')return gb.format(million*1000000);
 const d=denominator(year,mode);return d?gb.format(million*1000000/d):'Not available';
}
export function annualOffice(m){
 const a=m.annual;if(!a||!Number.isSafeInteger(a.office_spend)||!Number.isSafeInteger(a.staffing_spend))return null;
 return a.office_spend+a.staffing_spend;
}
// Compare complete service and annual total records only. This is national, not a judgement or constituency-adjusted rank.
export function peerContext(m,members){
 const eligible=x=>x.year===m.year&&x.serviceDays>0&&x.serviceDays===x.periodDays&&Number.isSafeInteger(x.annualTotal)&&x.annualTotal>=0&&['matched','reviewed_alias'].includes(x.identity)&&(!x.annualRecords||x.annualRecords.length===1)&&!(x.annualMissing||[]).some(k=>k!=='winding_up_spend');
 if(!eligible(m))return null;
 const vals=members.filter(eligible).map(x=>x.annualTotal).sort((a,b)=>a-b);
 if(vals.length<10)return null;
 const mid=Math.floor(vals.length/2),median=vals.length%2?vals[mid]:Math.round((vals[mid-1]+vals[mid])/2);
 return {median,count:vals.length,below:vals.filter(x=>x<m.annualTotal).length};
}
export function visibleExpense(row,report){
 const [d,k]=row,v=report?.[d]?.[k];return !!v&&(d==='context'?v[0]>0:v.slice(1,5).some(x=>Number.isFinite(x)&&x!==0));
}
export const normalisePostcode=s=>String(s??'').trim().toUpperCase().replace(/\s+/g,'');
export const isPostcode=s=>/^(?:GIR0AA|[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]{2})$/.test(normalisePostcode(s));
// Digits distinguish a postcode prefix from an ordinary name or place. A letter-only
// postal area can be requested explicitly, but never sends ordinary typing to Postcodes.io.
export const isPostcodePrefix=(s,allowArea=false)=>{
 const q=normalisePostcode(s);
 return (allowArea&&/^[A-Z]{1,2}$/.test(q))||/^(?:[A-Z]{1,2}\d[A-Z\d]?(?:\d[A-Z]{0,2})?|GIR(?:0[A-Z]{0,2})?)$/.test(q);
};
export async function postcodeConstituencies(value,{fetcher=globalThis.fetch,signal,allowArea=false}={}){
 const q=normalisePostcode(value),exact=isPostcode(q);
 if(!exact&&!isPostcodePrefix(q,allowArea))throw Error('Enter a UK postcode, or its first part (e.g. N19 or SW1A).');
 const url=exact?'https://api.postcodes.io/postcodes/'+encodeURIComponent(q):'https://api.postcodes.io/postcodes?'+new URLSearchParams({q,limit:'100'});
 const r=await fetcher(url,{signal,referrerPolicy:'no-referrer',credentials:'omit'});
 if(r.status===404)throw Error('Postcode not found. Check it or try a place name.');
 if(!r.ok)throw Error('Postcode lookup is temporarily unavailable. Try again or search by constituency.');
 const d=await r.json(),rows=exact?[d.result]:(Array.isArray(d.result)?d.result:[]);
 const seats=[...new Set(rows.map(x=>x?.parliamentary_constituency_2024).filter(x=>typeof x==='string'&&x.trim()))].sort((a,b)=>a.localeCompare(b,'en-GB'));
 if(!seats.length)throw Error(exact?'No current constituency was returned. Try the official Parliament finder.':'No matching constituency was returned. Enter more of the postcode or a place name.');
 return {seats,exact,limited:!exact&&rows.length>=100};
}
export async function constituencyForPostcode(value,fetcher=fetch){
 if(!isPostcode(value))throw Error('Enter a full UK postcode.');
 return (await postcodeConstituencies(value,{fetcher})).seats[0];
}
