// Activity classification, not a judgement about the legitimacy or necessity of spending.
const topics=[
 ['Sport and events',/\b(?:world cup|olympic(?:s| games)?|paralympic(?:s| games)?|football|rugby|cricket|tennis|wimbledon|grand prix|sporting event|sport(?:s)? (?:match|event)|match tickets?)\b/i],
 ['Entertainment and tickets',/\b(?:concert|theatre|theater|cinema|festival|premiere|opera|gala|entertainment|event tickets?|admission tickets?)\b/i],
 ['Meals and hospitality',/\b(?:dinner|luncheon|lunch|breakfast|restaurant|meal[s]?|banquet|reception|catering|refreshments)\b/i],
 ['Parking and taxis',/\b(?:parking|car park|taxi|cab fare)\b/i],
 ['Accommodation and rent',/\b(?:accommodation|hotel|residential rent|rental payment|rent|overnight stay|second home)\b/i],
 ['TV and household costs',/\b(?:tv licen[cs]e|television licen[cs]e|council tax|utilities|electricity|gas bill|water bill|broadband|home insurance)\b/i],
 ['Personal activities mentioned',/\b(?:holiday|vacation|private visit|personal trip|pilot licen[cs]e|flight training|leisure)\b/i]
];
export const spotlightTopics=text=>topics.filter(([,rx])=>rx.test(String(text??''))).map(([topic])=>topic);
export function spotlightCategory(r){
 if(!r||['nil','not-applicable','pending'].includes(r.state)||!(r.kind==='travel'||r.funding==='public'&&r.kind!=='meeting'))return null;
 // Mere government disclosure, provider-funded hospitality, meetings and unknown prices are not payments.
 const amount=r.total??r.amount??r.reportedTotal??(Number.isFinite(r.approxPounds)?Math.round(r.approxPounds*100):null);
 if(!Number.isSafeInteger(amount)||amount<=0)return null;
 return spotlightTopics([r.title,r.what].filter(Boolean).join(' '))[0]??null;
}
export const spotlightCaveat='Selected by the published activity, not by party, and not a finding of private use, wrongdoing or waste. Check the purpose, payment scope and original disclosure.';
