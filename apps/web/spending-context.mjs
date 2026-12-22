import {humanDate,plainField} from './reading-format.mjs';
import {reviewContext,purposeBrief} from './event-context.mjs';
// Evidence-first display helpers. Pure functions; never adjust original amounts or source rows.
import {expenseHelp,yearRules} from './expense-help.mjs?v=2.2.5&ui=11';
import {groups,links,rulesForItem} from './report-model.mjs?v=2.2.5&ui=11';
export const expenseDateGuide='https://www.theipsa.org.uk/a-guide-to-mps-business-costs';
export const aggregateNotice='https://theipsa.org.uk/news/supporting-democracy-understanding-our-2025-26-data';
export const scheme25='https://assets.ctfassets.net/s90k6prbkeee/41fjIrc58oEjBrSYXPVa6i/3cc70395eb8dd47fe86f05c2232f33f1/IPSA_Scheme_2025-26.pdf';
export const travelGuide='https://www.gov.uk/government/publications/ministers-overseas-travel-and-meetings-publication-guidance/ministers-overseas-travel-and-meetings-publication-guidance';
const budget25='https://assets.ctfassets.net/s90k6prbkeee/2VbFAgSZzdBAk9hDFvuUgw/99412b82ae84454ea2e98f98b5322bf0/IPSA_budgets_2025-26_final.pdf';
const budget26='https://assets.ctfassets.net/s90k6prbkeee/2dkpH7tUD5WAtoctvYGsnR/b190c09d43eb6322148cf5d70e1241d4/IPSA_budgets_2026-27.pdf';
const money=n=>Number.isSafeInteger(n)?new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'}).format(n/100):'Not published';
const fmt=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&!Number.isNaN(Date.parse(d))?new Intl.DateTimeFormat('en-GB',{day:'2-digit',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(d+'T00:00:00Z')):'Not separately published';
const validYear=y=>typeof y==='string'&&/^\d{4}-\d{2}$/.test(y);
const yearEnd=y=>validYear(y)?(Number(y.slice(0,4))+1)+'-03-31':'';
export function claimDateContext(c,year,code){
 const day=c[3],item=code?.[1],label=(c[4]||'')+' '+(c[5]||'');
 const annualMarker=day===yearEnd(year)&&!c[11];
 const isRent=['residential_rent','office_rent','rent_other'].includes(item)||/\brent\b/i.test(label)&&!/income|ground rent|car hire/i.test(label);
 const rollup=annualMarker&&((year>='2025-26'&&isRent)||/aggregat|annual total|pooled services|staff payroll|small.value/i.test(label)||item==='aggregate_travel');
 if(rollup)return {kind:'annual',label:'Financial-year total',date:fmt(day),period:fmt(year.slice(0,4)+'-04-01')+' – '+fmt(day),note:'This is a year-end aggregate marker, not a single transaction date. Individual purchase, invoice and travel/stay dates are not separately available in this row.'+(year>='2025-26'&&isRent?' IPSA publishes rent as an annual aggregate beginning with its 2025–26 publication.':'')};
 if(annualMarker)return {kind:'ambiguous-year-end',label:'Source date (financial year end)',date:fmt(day),note:'This date may represent an annual aggregate or an individual transaction. The source row does not establish which; do not treat it as the purchase date without checking.'};
 if(String(c[2]??'').startsWith('9'))return {kind:'processing',label:'IPSA processing date',date:fmt(day),note:'IPSA says supplier-payment claim numbers beginning with 9 use internal processing dates. The original invoice or incurred date is not separately identified.'};
 return {kind:'recorded',label:'Recorded transaction date',date:fmt(day),note:'For most reimbursement claims, this is the date the expense was incurred. The source does not separately identify the individual publication date or prove that this was the actual purchase date.'};
}
export function claimFunding(c){
 const [claimed,paid,unpaid,repaid]=c.slice(7,11),status=c[6];
 if(Number.isSafeInteger(paid)&&paid>0)return {label:'Public money paid by IPSA',note:money(paid)+' recorded as paid. '+(Number.isSafeInteger(unpaid)?money(unpaid)+' not paid. ':'')+(Number.isSafeInteger(repaid)?money(repaid)+' repaid. ':'')+'The row does not establish whether IPSA reimbursed the MP or paid a supplier directly.'};
 if(Number.isSafeInteger(paid)&&paid<0)return {label:'Signed public payment adjustment',note:money(paid)+' is a negative recorded payment; it may be a correction or reversal rather than a new purchase.'};
 if(status==='Repaid'||Number.isSafeInteger(repaid)&&repaid!==0)return {label:'Public payment / repayment record',note:'Repayment recorded: '+money(repaid)+'. Read the signed original amounts; the source does not establish why the repayment was made.'};
 if(status==='Not Paid'||paid===0)return {label:'No public payment recorded on this row',note:'Submitted: '+money(claimed)+'; paid: '+money(paid)+'; not paid: '+money(unpaid)+'. This does not tell us whether someone paid privately.'};
 return {label:'Public payment not established',note:'Payment data is unavailable or unclear. Check the original IPSA record.'};
}
const budget={
 '2024-25':{london:2929000,local:1994000,owned:663000,dependant:668000,source:budget25},
 '2025-26':{london:3184000,local:2168000,owned:687000,dependant:727000,source:scheme25},
 '2026-27':{london:3384000,local:2278000,owned:711000,dependant:776000,source:budget26}
};
const diffText=(amount,limit)=>amount===limit?'Equal to benchmark':money(Math.abs(limit-amount))+(amount<limit?' below benchmark':' above benchmark');
// Scheme 2025–26, Schedule 1; includes specified commuter constituencies beyond Greater London.
const seatKey=s=>String(s??'').toLowerCase().replace(/\b(?:bc|cc)$/i,'').replace(/&/g,'and').replace(/[^a-z0-9]/g,'');
const london25=new Set(`Barking|Battersea|Beaconsfield|Beckenham and Penge|Bermondsey and Old Southwark|Bethnal Green and Stepney|Bexleyheath and Crayford|Brent East|Brent West|Brentford and Isleworth|Brentwood and Ongar|Bromley and Biggin Hill|Broxbourne|Carshalton and Wallington|Chelsea and Fulham|Chingford and Woodford Green|Chipping Barnet|Cities of London and Westminster|Clapham and Brixton Hill|Croydon East|Croydon South|Croydon West|Dagenham and Rainham|Dartford|Dorking and Horley|Dulwich and West Norwood|Ealing Central and Acton|Ealing North|Ealing Southall|East Ham|East Surrey|Edmonton and Winchmore Hill|Eltham and Chislehurst|Enfield North|Epping Forest|Epsom and Ewell|Erith and Thamesmead|Esher and Walton|Feltham and Heston|Finchley and Golders Green|Greenwich and Woolwich|Hackney North and Stoke Newington|Hackney South and Shoreditch|Hammersmith and Chiswick|Hampstead and Highgate|Harlow|Harrow East|Harrow West|Hayes and Harlington|Hendon|Hertford and Stortford|Hertsmere|Holborn and St Pancras|Hornchurch and Upminster|Hornsey and Friern Barnet|Ilford North|Ilford South|Islington North|Islington South and Finsbury|Kensington and Bayswater|Kingston and Surbiton|Lewisham East|Lewisham North|Lewisham West and East Dulwich|Leyton and Wanstead|Mitcham and Morden|Old Bexley and Sidcup|Orpington|Peckham|Poplar and Limehouse|Putney|Queen's Park and Maida Vale|Reigate|Richmond Park|Romford|Ruislip, Northwood and Pinner|Runnymede and Weybridge|Sevenoaks|Slough|South West Hertfordshire|Southgate and Wood Green|Spelthorne|St Albans|Stratford and Bow|Streatham and Croydon North|Sutton and Cheam|Thurrock|Tooting|Tottenham|Twickenham|Uxbridge and South Ruislip|Vauxhall and Camberwell Green|Walthamstow|Watford|Welwyn Hatfield|West Ham and Beckton|Wimbledon|Windsor`.split('|').map(seatKey));
export function accommodationContext(c,member,code,dates){
 if(code?.[0]!=='accommodation')return null;
 const b=budget[member.year],paid=c[8],rental=code[1]==='residential_rent';
 let note='The applicable scheme supports MPs who need to work at Westminster and in their constituency. London-area MPs and certain officeholders with official accommodation generally cannot claim this budget. A published accommodation payment is not proof of the location, ownership, registered dependants or individual entitlement.';
 if(member.year==='2025-26'&&['matched','reviewed_alias'].includes(member.identity)&&member.seat&&member.serviceDays>0){const seat=member.seat;note=seat+(london25.has(seatKey(seat))?' is listed in Schedule 1 as a London-area constituency, so the standard accommodation budget is generally not available. Check exceptions and any change of circumstances. ':' is outside the London-area constituencies listed in Schedule 1, so a serving member may qualify for work accommodation subject to the other rules. ')+note;}
 const rows=b?[
  ['London rental / hotel budget',b.london],['Constituency rental / hotel budget',b.local],['Own-home associated costs only',b.owned],['Eligible dependant uplift (per dependant; where applicable)',b.dependant]
 ].filter(([,n])=>n!==null).map(([label,limit],i)=>({label,limit:money(limit),comparison:rental&&dates.kind==='annual'&&Number.isSafeInteger(paid)&&paid>=0&&i<2?diffText(paid,limit):'Not a like-for-like comparison'})):[];
 // Only compare actual individual annual accommodation spending & budget when both are published.
 const actual=member.annual?.accommodation_spend,cap=member.annual?.accommodation_budget;
 return {note,rows,source:b?.source||links.scheme,year:member.year,
  monthly:rental&&dates.kind==='annual'&&Number.isSafeInteger(paid)&&paid>=0?money(Math.round(paid/12))+' per month if spread evenly over twelve months (not a monthly invoice).':'',
  actual:Number.isSafeInteger(actual)&&Number.isSafeInteger(cap)?'Published individual annual accommodation spending: '+money(actual)+'; published budget: '+money(cap)+' ('+diffText(actual,cap)+').':'Individual budget and total accommodation spend must be checked together on the annual IPSA record.',
  caveat:'Standard annual benchmarks are not personal limits or a compliance verdict. They include eligible associated costs, may be adjusted or prorated, and the rental line alone cannot establish which location applies or the remaining budget.',
  allowed:member.year==='2025-26'?'The 2025–26 scheme permits eligible rent, utilities, council tax, service charges, ground rent, routine security, landline and broadband. Owners may claim qualifying associated costs rather than mortgage payments. It excludes routine cleaning, gardening, furniture, contents insurance and TV services/licences.':'See the scheme for the selected year for eligible and excluded costs; rules and budgets change.'};
}
export function claimExplanation(c,member,code,source){
 const dates=claimDateContext(c,member.year,code),funding=claimFunding(c),a=accommodationContext(c,member,code,dates);
 const type=code?.[1],purpose=code?.[0],help=type?expenseHelp('item',type,member.year):null;
 return {dates,funding,purpose:groups.purpose[purpose]||c[4]||'Not established',what:help?.summary||'Read the published category and cost type; the specific purchase may not be itemised.',eligibility:rulesForItem(type,purpose,c[3]),rules:yearRules(member.year),publication:source?.published||null,retrieved:source?.retrieved_at_utc?.slice(0,10)||null,accommodation:a};
}
export function reconciliation({travel,associated,total,state,reportedTotal,rawTotal,rawTravel,associatedStatus,approxPounds}){
 if(state==='format-review')return {status:'Source formatting issue',note:'The original amount '+String(rawTotal||rawTravel||'')+' is not a standard numeric value. '+(Number.isSafeInteger(approxPounds)?'Approximately £'+approxPounds.toLocaleString('en-GB')+' is displayed as a guide only. ':'')+'Exact arithmetic is not established; excluded from exact totals.'};
 if(state==='pending')return {status:'Cost pending',note:'The department has not supplied a final cost. Do not interpret this as zero.'};
 const published=Number.isSafeInteger(reportedTotal)?reportedTotal:total;
 if(Number.isSafeInteger(travel)&&Number.isSafeInteger(associated)&&Number.isSafeInteger(published)){
  const sum=travel+associated,gap=published-sum;
  return {status:gap?'Reported total does not reconcile':'Reconciles to the penny',note:money(travel)+' + '+money(associated)+' = '+money(sum)+'. Published total: '+money(published)+'. '+(gap?money(Math.abs(gap))+' unexplained '+(gap>0?'excess':'shortfall')+' in the source. The reason is not established; no adjustment has been made.':'The published components and total agree; this does not determine whether the expenditure was necessary or compliant.')};
 }
 return {status:'Components incomplete',note:'Travel: '+money(travel)+'; associated costs: '+(Number.isSafeInteger(associated)?money(associated):associatedStatus||'not reported')+'; published total: '+money(published)+'. A missing, unreported or inapplicable component is not assumed to be a numeric zero; full reconciliation is not established.'};
}
export function ministerExplanation(r,s={},person={}){
 const empty=['nil','not-applicable'].includes(r.state);
 const date=(r.date?fmt(r.date)+(r.end&&r.end!==r.date?' – '+fmt(r.end):''):humanDate(r.rawDate||s.period||'Not separately published'));
 const base={date,published:fmt(s.published),purpose:r.title||r.what||'Not supplied',source:s.department||s.publicationTitle||s.title||'Official register',funding:'Not established',scope:'',reconciliation:null,review:r.kind==='travel'?reviewContext(r):null,role:person.house==='Lords'?'Member of the House of Lords; ministerial disclosure, not an elected MP’s IPSA claim.':person.house==='Commons'?'Government ministerial disclosure; separate from the member’s IPSA expenses.':''};
 if(empty)return {...base,funding:'No item declared',scope:'No amount provided in this return; no conclusion about other spending.'};
 if(r.kind==='travel'){
  const combined=/\b(?:raf|non.scheduled|charter|government aircraft|g-gbni)\b/i.test(r.mode||'');
  return {...base,funding:'Reported public money · departmental travel',scope:r.amountScope?'The original column defines the published amount as: '+r.amountScope+'. This is not necessarily the full delegation cost; historical disclosure definitions may differ.':combined?'The published travel cost may include accompanying officials on non-scheduled or government aircraft. The associated-cost column normally covers the minister, not the full delegation.':'Current Cabinet Office guidance normally excludes accompanying staff travel and accommodation from scheduled travel returns. Associated costs cover the minister’s visas, lodging, meals and other incidentals; this row is not necessarily the full delegation cost.',reconciliation:reconciliation({...r,total:r.total??r.amount}),officials:r.officials!=null&&!combined?'The officials column is intended for non-scheduled flights. '+plainField(r.officials,{officials:true})+' is recorded for '+(r.mode||'an unspecified mode')+'; it does not establish the number or costs of staff travelling.':''};
 }
 if(r.kind==='hospitality')return {...base,funding:'Declared benefit received · public payment not established',scope:'The recorded value is the benefit received from the named provider, not proof of a public purchase, reimbursement or the provider’s ultimate funding source.'};
 if(r.kind==='gift')return {...base,funding:r.status?.startsWith('Gift given')?'Gift given · funding / purchase not separately established':'Gift received · public payment not established',scope:'The declared value and recorded outcome describe the gift; they do not alone establish who paid, retained it or was reimbursed.'};
 if(r.kind==='meeting')return {...base,funding:'Meeting declaration · not an expense',scope:'The purpose and participants are recorded, but this does not establish a payment or cost.'};
 return base;
}
export const escapeHTML=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const p=(label,value)=>value?'<p><strong>'+escapeHTML(label)+':</strong> '+escapeHTML(value)+'</p>':'';
const anchor=(url,label)=>'<a href="'+escapeHTML(url)+'">'+escapeHTML(label)+' ↗</a>';
export function claimContextMarkup(x){
 const a=x.accommodation,d=x.dates;
 return '<div class="spending-explanation"><h5>What this expense means</h5>'+p('Public funding',x.funding.label+' — '+x.funding.note)+p(d.label,d.date)+p('Period covered',d.period)+p('Date interpretation',d.note)+p('Publication date',x.publication?fmt(x.publication):'Not separately published for this claim; see source edition.')+p('Source retrieval',x.retrieved?fmt(x.retrieved)+' (snapshot capture, not date incurred or published)':'')+p('Purpose',x.purpose)+p('What it paid for',x.what)+p('Eligibility context',x.eligibility)+'<p>'+anchor(expenseDateGuide,'IPSA date and payment guidance')+(d.kind==='annual'&&x.accommodation?.year==='2025-26'?' · '+anchor(aggregateNotice,'2025–26 publication changes'):'')+' · '+anchor(x.rules[1],x.rules[0])+'</p>'+
 (a?'<details class="expense-context-details" open><summary>Accommodation eligibility and '+escapeHTML(a.year)+' budget context</summary>'+p('Why eligible in principle',a.note)+(a.rows.length?'<div class="table-scroll"><table><thead><tr><th>Standard benchmark</th><th>Annual amount</th><th>Comparison with this entry</th></tr></thead><tbody>'+a.rows.map(r=>'<tr><td>'+escapeHTML(r.label)+'</td><td>'+escapeHTML(r.limit)+'</td><td>'+escapeHTML(r.comparison)+'</td></tr>').join('')+'</tbody></table></div>':'<p>Standard figures not verified for this year; consult the archived scheme.</p>')+p('Monthly equivalent',a.monthly)+p('Individual budget',a.actual)+p('How to compare',a.caveat)+p('Allowed and excluded costs',a.allowed)+'<p>'+anchor(a.source,'Official year-specific budget / scheme')+'</p></details>':'')+'</div>';
}
export function ministerContextMarkup(x,{guidance=true}={}){
 return '<div class="spending-explanation"><h4>What this record means</h4>'+p('Public funding',x.funding)+p('Event / travel date',x.date)+p('Source publication date',x.published)+p('Recorded purpose',x.purpose)+p('Reporting source',x.source)+p('Scope',x.scope)+p('Role',x.role)+(x.reconciliation?p(x.reconciliation.status,x.reconciliation.note):'')+p('Officials field',x.officials)+(x.review?'<div class="evidence-context"><h5>Official business, private use and checks</h5>'+p('Eligibility and purpose',x.review.eligibility)+p('Investigation status',x.review.finding)+(x.review.context?p('Documented context',x.review.context.detail)+'<p>'+x.review.context.links.map(([label,url])=>anchor(url,label)).join(' · ')+'</p>':'')+'<p>'+anchor('https://www.gov.uk/government/publications/ministerial-code/ministerial-code','Ministerial Code (current edition; historic rules may differ)')+'</p></div>':'')+(guidance&&x.reconciliation?'<p>'+anchor(travelGuide,'Cabinet Office publication guidance')+'</p>':'')+'</div>';
}

// A separately labelled reported FOI supplement. Never enters official expense totals.
export function supplementaryReporting(r){
 if(r.event!=='world-cup-atlanta'||r.kind!=='travel')return '';
 return '<section class="group-cost-report"><h4>Separate group-cost reporting (not an additional expense)</h4><p>BBC reporting on 19 December 2026, reproduced in secondary coverage, described a departmental FOI response for the full delegation. The underlying FOI document has not been independently obtained by PoundLens.</p><div class="table-scroll"><table><thead><tr><th>Reported cost</th><th>Amount</th></tr></thead><tbody><tr><td>Minister: return business-class flights</td><td>£9,000</td></tr><tr><td>Special adviser: return business-class flights</td><td>£9,600</td></tr><tr><td>Third official: outbound business, return economy</td><td>£4,800</td></tr><tr><td>Flights subtotal</td><td>£23,400</td></tr><tr><td>Difference to reported total (ground transport)</td><td>£2,100</td></tr><tr><th>Reported delegation total</th><th>£25,500</th></tr></tbody></table></div><p>Do not add this figure to the malformed official travel entry or the separate FIFA ticket declaration. They may overlap or describe different kinds of value. The £950 ticket is hospitality supplied by FIFA, not a confirmed government purchase.</p><p><a href="https://www.bbc.co.uk/news/articles/ck9872g0z686o">Original BBC reporting ↗</a> · <a href="https://www.newsfusion.com/news/85896532/nandy-s-business-class-flights-to-world-cup-cost-25-000-bbc-learns">Secondary reproduction of BBC reporting ↗</a></p></section>';
}

export function purposeBriefMarkup(r){
 const b=purposeBrief(r);
 return '<div class="record-why"><strong>'+escapeHTML(b.label)+'</strong><p>'+escapeHTML(b.text)+'</p>'+(b.links.length?'<p class="record-why-sources">'+b.links.map(([label,url])=>anchor(url,label)).join(' · ')+'</p>':'')+'</div>';
}
