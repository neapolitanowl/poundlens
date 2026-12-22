// Contextual benchmarks, not private spending estimates or true like-for-like comparisons.
// All values are pennies; the benchmark period and population are explicit.
const rent='https://www.ons.gov.uk/economy/inflationandpriceindices/bulletins/privaterentandhousepricesuk/april2025';
const council='https://www.gov.uk/government/statistics/council-tax-levels-set-by-local-authorities-in-england-2025-to-2026/council-tax-levels-set-by-local-authorities-in-england-2025-to-2026';
const energy='https://assets.publishing.service.gov.uk/media/69ca357a4a06660f085443c1/quarterly-energy-prices-march-2026.pdf';
const tv='https://www.legislation.gov.uk/uksi/2026/104/made';
export const householdCosts=Object.freeze([
 {key:'accommodation|residential_rent',label:'Residential rent',benchmark:133200*12,period:'March 2025 UK private rent × 12 (£1,332/month; provisional)',source:rent},
 {key:'accommodation|council_tax',label:'Council tax',benchmark:177000,period:'2025–26 average per dwelling in England',source:council},
 {key:'accommodation|utilities',label:'Residential utilities',benchmark:190400,period:'2025 UK standard-use electricity & gas: £1,069 electricity + £834 gas (combined rounded £1,904). MP utilities may also include water.',source:energy},
 {key:'accommodation|residential_tv',label:'Residential TV licence',benchmark:17450,period:'2025–26 standard annual colour licence (not a household average)',source:tv},
 {key:'accommodation|hotel',label:'Hotels for work accommodation'},
 {key:'accommodation|phone_internet',label:'Residential phone & internet'},
 ...[['rail','Train'],['taxi','Taxi'],['car_mileage','Car mileage'],['car_hire','Car hire'],['air','Flights'],['bus','Bus'],['underground','Underground'],['ferry','Ferry'],['hotel','Hotels for MP travel'],['food','MP travel meals / subsistence']].map(([id,label])=>({key:'mp|'+id,label}))
]);
export function mpHouseholdRows(report,year){
 return householdCosts.map(row=>{
  const group=report?.scope?.[row.key];
  return {...row,lines:report?group?.[0]??0:null,paid:report?group?.[2]??0:null,repaid:report?group?.[4]??0:null,benchmark:row.key==='accommodation|residential_tv'&&year==='2026-27'?18000:year==='2025-26'?row.benchmark??null:null,period:row.key==='accommodation|residential_tv'&&year==='2026-27'?'2026–27 standard annual colour licence (not a household average)':row.period};
 });
}
export function paymentContext(status){
 if(status==='Paid')return {icon:'✓',label:'Approved by IPSA',description:'Public funds paid for an approved claim. The record does not identify whether the MP was reimbursed or IPSA paid the supplier directly.'};
 if(status==='Repaid')return {icon:'↩',label:'Repaid to IPSA',description:'IPSA reports an amount originally paid and subsequently repaid by the MP. See the recorded repayment amount; a repayment alone does not establish why.'};
 if(status==='Not Paid')return {icon:'!',label:'Not approved by IPSA',description:'IPSA did not pay the refused amount. The record does not establish whether the MP eventually paid it personally.'};
 return {icon:'?',label:'Payment status unclear',description:'Check the original IPSA record; who paid cannot be inferred.'};
}
