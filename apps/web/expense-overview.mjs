import {money,number} from './model.mjs?v=1.0.0';
const blankGroup=[0,0,0,0,0];
// These groups are intentionally different views of the same source lines.
// Never sum across item, purpose and context dimensions.
const scoped=(scope,item,label)=>['scope',scope+'|'+item,label];
export const expenseSections=[
 {title:'Housing and rent',note:'housing',rows:[['item','residential_rent','Residential rent · work accommodation (may be second location)'],['item','office_rent','Office / constituency rent'],['item','rent_other','Rent · location not specified'],scoped('accommodation','council_tax','Accommodation council tax'),scoped('accommodation','utilities','Accommodation utilities'),scoped('accommodation','property_charges','Accommodation service charges / ground rent'),scoped('accommodation','hotel','Accommodation hotels'),['item','hotel','All hotel claims (including travel)']]},
 {title:'TV licences',note:'tv',rows:[['item','office_tv','Office TV licence'],['item','residential_tv','Residential / accommodation TV licence'],['item','tv_other','TV licence · location not specified']]},
 {title:'Private-use evidence',context:true,note:'private',rows:[['context','private_explicit','Explicit private / non-work label'],['context','mention','Personal-use mentions'],['context','deduction','Personal-use deductions'],['context','family','Family / carer-related claims']]},
 {title:'Office, constituency and staffing',note:'office',rows:[['purpose','constituency_office','Constituency office (explicit)'],['purpose','office','Other office / constituency support'],['purpose','staff','Staffing & volunteers'],['purpose','staff_travel','Staff travel'],['item','staff_pay','Staff payroll'],scoped('office','council_tax','Office council tax'),scoped('office','utilities','Office utilities'),scoped('office','phone_internet','Office phone / internet'),scoped('accommodation','phone_internet','Accommodation phone / internet')]},
 {title:'Transport by mode',rows:[['item','rail','Train / rail'],['item','car_mileage','Car mileage'],['item','car_hire','Vehicle hire / hire fuel'],['item','taxi','Taxi'],['item','bus','Bus'],['item','underground','Underground / metro'],['item','air','Air travel'],['item','ferry','Ferry'],['item','parking_tolls','Parking, congestion & tolls'],['item','cycle_motorcycle','Bicycle / motorcycle'],['item','other_transport','Other transport'],['item','aggregate_travel','Aggregated travel · mode unknown']]}
];
export const splitItems=['rail','car_mileage','car_hire','taxi','bus','underground','air','ferry','parking_tolls','cycle_motorcycle','other_transport','aggregate_travel'];
export const splitScopes=['mp','staff','family','office','accommodation','private_explicit','other'];
export const reportLine=(m,d,k)=>m.report?(m.report[d]?.[k]??blankGroup):null;
export function expenseValue(m,d,k){const v=reportLine(m,d,k);return d==='context'?v===null?'Unavailable':`${number(v[0])} ${v[0]===1?'line':'lines'}`:v===null?'Unavailable':money(v[2])}
export function expenseSubtitle(m,d,k){const v=reportLine(m,d,k);if(v===null)return 'No claim data';if(d==='context')return v[0]?'View source context':'No matching published lines';return v[0]?`${number(v[0])} ${v[0]===1?'claim line':'claim lines'}`:'No matching published lines'}
