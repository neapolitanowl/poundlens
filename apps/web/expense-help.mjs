// Descriptions explain published classifications, not individual eligibility findings.
import {groups,scopeLabels,groupLabel,contextExplanation,decisionExplanation,links} from './report-model.mjs?v=2.2.4&ui=10';

export const official={
 housing:'https://www.theipsa.org.uk/news/why-do-mps-need-an-accommodation-budget',
 office:'https://information.ipsaonline.org.uk/guidance/office-costs',
 handbook25:'https://assets.ctfassets.net/s90k6prbkeee/5VqCju4IL6Z0It63lZM4So/063f508db310bb84a04780e22ad9f6dc/IPSA_funding_handbook_2025-26.pdf#page=15',
 handbook26:'https://assets.ctfassets.net/s90k6prbkeee/6WJd1KdBUnirAP03xVFGTV/2258faf0aa880a411fd6d4e11815d44d/IPSA_Funding_Handbook_2026-27.pdf#page=10'
};
export function yearRules(year){
 return year==='2025-26'?['2025–26 IPSA funding handbook',official.handbook25]:
 year==='2026-27'?['2026–27 IPSA funding handbook',official.handbook26]:
 ['Find the funding scheme for this financial year',links.scheme];
}
const items={
 office_rent:'Rent recorded for an office used for parliamentary or constituency duties. The source does not identify a political party office, its ownership or any private share.',
 residential_rent:'Rent recorded for residential work accommodation. MPs eligible under the scheme may need a place to stay near Westminster or in their constituency. This is a residential expense, not office rent; the records do not establish main-home status, property ownership or any private-use portion.',
 rent_other:'Rent where the published classification does not establish the type of premises. Do not assume this is a home or an office.',
 property_charges:'Published service charges, ground rent or similar property charges. The scope and the applicable scheme determine whether these relate to work accommodation or an office.',
 rent_income:'Published rental income or related adjustments. These may be signed amounts and do not necessarily represent expenditure.',
 office_tv:'TV licence recorded as an office cost. Current IPSA guidance permits office licences for parliamentary work only; this is not a personal-home licence.',
 residential_tv:'TV licence recorded against accommodation. Eligibility for accommodation TV licences ended on 8 May 2015. Earlier schemes differed; later payment or repayment records may reflect earlier periods, adjustments or other context. A claim alone does not prove a breach.',
 tv_other:'TV licence without a confirmed location in the source. It is not possible to determine whether this relates to an office or a residence.',
 council_tax:'Council tax is a residential local-authority charge. Published records are separated by source purpose; an office-labelled or unspecified row is not proof of the type of property or of eligibility.',
 utilities:'Published energy, water or similar utility costs. Work accommodation and office costs are distinguished where the source permits; the data does not quantify a private share.',
 phone_internet:'Telephone, broadband or related service charges. The source purpose identifies residential accommodation or office support where possible; personal use cannot be inferred from the paid amount.',
 hotel:'Hotel stays as published, including accommodation and travel-related stays where matched. A hotel total can overlap with other categories on this page.',
 staff_pay:'Published pay-related claims for staff. This is not the MP’s own salary or necessarily the full annual staffing budget.',
 rail:'Train or rail fares recorded in the source. The transport breakdown separates MP, staff, family/carer and other recorded purposes where available.',
 car_mileage:'Mileage reimbursement for use of a privately owned vehicle on a recorded journey. This does not mean the journey itself was private, and is not the same as purchasing a car.',
 car_hire:'Vehicle hire and associated hire fuel recorded in the source, not the purchase or general running cost of a privately owned vehicle.',
 taxi:'Taxi or private-hire fares recorded in the source. Eligibility varies with purpose, circumstances and the scheme in force.',
 bus:'Bus or coach fares recorded in the source.',
 underground:'Underground or metro fares recorded in the source.',
 air:'Air fares recorded in the source. The total may include eligible journeys by MPs, staff or dependants/carers; it is not automatically a personal travel total.',
 ferry:'Ferry or other matching water-transport fares recorded in the source.',
 parking_tolls:'Parking, congestion charges and road tolls recorded for journeys. The category alone does not establish whether a cost was eligible.',
 cycle_motorcycle:'Published bicycle or motorcycle travel, including matching mileage reimbursements.',
 other_transport:'Transport costs not matched to one of the individually named modes.',
 aggregate_travel:'Travel amounts published without a reliable breakdown by transport mode. These cannot be allocated to train, taxi, car or another mode.',
 food:'Published food, hospitality or subsistence costs. The purpose and year-specific rules matter; these are not automatically the MP’s personal food bills.',
 stationery:'Stationery, printing and related supplies.',
 equipment:'Equipment, furniture and IT hardware for the recorded purpose.',
 software:'Software, website services and related digital subscriptions.',
 postage:'Postal charges and courier services.',
 cleaning:'Cleaning and waste-related services.',
 maintenance:'Maintenance and repair costs associated with the recorded purpose.',
 professional:'Professional services and bought-in support such as contracted services.',
 venues:'Venue hire and facilities for parliamentary activities, including constituency surgeries where recorded.',
 publications:'News, journals and other published subscription costs.',
 advertising:'Advertising or contact materials recorded in the source. A category does not establish that spending was for a political campaign.',
 training:'Training and recruitment costs.',
 security:'Security-related costs, as published; specific protected details may be withheld.',
 business_rates:'Non-domestic property rates recorded for premises. These are distinct from residential council tax. Office claims should relate to eligible parliamentary work, not party-political activity.',
 insurance:'Published insurance premiums or insurance-related costs.',
 volunteer:'Expenses associated with volunteer arrangements.',
 other:'A published cost type outside the more specific PoundLens groups; use the individual records to examine the original category.'
};
const purposes={
 constituency_office:'The published label explicitly identifies constituency office work; it does not establish that premises belong to a political party.',
 office:'Office and constituency support without a more specific constituency office label. IPSA funds parliamentary work, not party-political campaigning.',
 staff:'Staffing, volunteers and related support for parliamentary duties, not the MP’s personal income.',
 staff_travel:'Journeys recorded as staff travel, rather than journeys attributed to the MP personally.',
 local_travel:'MP travel explicitly recorded within the constituency.',
 mp_travel:'MP travel recorded for parliamentary duties, rather than an explicitly private journey.',
 travel_unspecified:'Travel whose beneficiary or more specific purpose is not established by the source.',
 accommodation:'Residential accommodation or hotel costs recorded for the MP. The funding scheme can support eligible work at a second location; a residential cost is not an office cost or evidence of private misuse.',
 family:'Claims recorded for dependants or carers. Some such journeys may be eligible under the applicable rules.',
 transition:'Office set-up or winding-up costs as provided for under the applicable funding scheme.',
 private_explicit:'The source explicitly identifies a private or non-work purpose; check payment, refusal and repayment details. The label is not a finding of wrongdoing.',
 other:'Published purpose is unclear or outside the more specific PoundLens groups.'
};
const meta={
 private_home:'Private main-home rent, mortgage costs and property ownership are not separately identified by these published expense classifications. Eligible residential accommodation can be rented or, for some associated costs, owned. The source cannot establish a particular MP’s ownership or private expenditure.',
 private_council_tax:'Private main-home council tax and council tax relating to party-political premises are not separately identified in the data. Residential work accommodation is shown separately from office-labelled and unspecified costs. Do not interpret “not identified” as a zero bill.',
 private_tv:'Private-home TV licence costs are not separately identified. Current guidance allows licences for parliamentary offices only; the historic accommodation rule changed in May 2015.'
};
const scoped={
 'accommodation|council_tax':'Residential work accommodation — not an office. For 2025–26 and 2026–27, IPSA’s handbook permits council tax on an eligible registered, active residential property from the accommodation budget; other council tax is excluded. It can relate to eligible rented accommodation or an eligible property the MP owns. The source does not establish whether a particular property is a main home, second home or owned by the MP. Historic rules must be checked separately.',
 'office|council_tax':'The published category or journey classification places this council-tax claim under office/constituency support. That does not identify the premises as a party office or prove the bill was eligible. Office business rates are separate. For 2025–26 and 2026–27, the handbook specifies residential accommodation council tax and excludes other council tax; investigate original records and applicable-year rules before drawing a conclusion.',
 'other|council_tax':'Council tax recorded without an identified residential accommodation or office purpose in this classification. It cannot reliably be attributed to a private home, work residence or political party office. See original claims and the scheme for the year.',
 'office|business_rates':'Business rates on premises associated with office or constituency support. Non-domestic rates are distinct from council tax. Neither the premises’ ownership nor a party-political purpose is established by this classification.'
};
const scopeHelp={
 accommodation:purposes.accommodation,office:purposes.office,staff:'Expenses attributed to staff through their published purpose, including staff travel.',mp:'Travel attributed to the MP, including constituency travel and other parliamentary journeys.',family:purposes.family,private_explicit:purposes.private_explicit,other:purposes.other
};
export function expenseHelp(d,k,year){
 let summary,label=groupLabel(d,k),item=d==='item'?k:undefined;
 if(d==='scope'){const [scope,type]=k.split('|');item=type;summary=scoped[k]||`${items[type]||'Published expense.'} ${scopeHelp[scope]||''}`;}
 else if(d==='scope_header'){label=scopeLabels[k];summary=scopeHelp[k];}
 else if(d==='meta'){label=k;summary=meta[k];}
 else if(d==='context')summary=contextExplanation(k)+' These counts identify source lines, not an amount of private benefit.';
 else if(d==='decision')summary=decisionExplanation(k);
 else if(d==='purpose')summary=purposes[k];
 else summary=items[k];
 const sources=[yearRules(year)];
 if(['residential_rent','council_tax','property_charges','hotel'].includes(item)||d==='meta'&&k!=='private_tv'||d==='scope'&&k.startsWith('accommodation|')||d==='purpose'&&k==='accommodation')sources.push(['Why MPs need accommodation funding',official.housing]);
 if(['office_rent','business_rates','council_tax','office_tv'].includes(item)||d==='scope'&&k.startsWith('office|')||d==='purpose'&&['office','constituency_office'].includes(k))sources.push(['IPSA office-cost guidance (current)',official.office]);
 if(['office_tv','residential_tv','tv_other'].includes(item)||k==='private_tv')sources.push(['Current TV-licence guidance',links.tv],['2015–16 scheme (historic rule change)',links.historicTV]);
 else sources.push(['IPSA guide to business costs',links.guide]);
 return {label,summary:summary||'Review the original source classification and the applicable funding scheme.',sources};
}
