// Reviewed, separately sourced context. Identity + date + purpose must all match.
// The source establishes the official activity, not individual authorisation or a private-use finding.
const entries=[
 {name:/\bandy burnham\b/i,date:'2026-09-21',purpose:/united nations general assembly|unga/i,
  brief:'The Prime Minister travelled to the United Nations General Assembly in the United States and delivered the UK address on 22 September, including international cooperation and AI policy. The official speech confirms the government activity, not the breakdown of travel costs.',
  detail:'The Prime Minister subsequently reported to the Commons on the UN General Assembly and related international events. The published total is a government travel cost, not necessarily the minister’s own fare.',
  links:[['UN General Assembly speech','https://www.gov.uk/government/speeches/pm-speech-at-unga-22-september-2026'],['Commons statement on the UN visit','https://www.gov.uk/government/speeches/pm-statement-to-the-house-of-commons-12-october-2026']]},
 {name:/\bpaul waugh\b/i,date:'2026-09-07',purpose:/unesco/i,
  brief:'The DfE returned the purpose as an education summit. UNESCO’s Digital Learning Week in Paris during these dates addressed AI in education and a ministerial statement on education as a common good. The precise itinerary and additional £216 in the DfE row are not established.',
  detail:'UNESCO confirms the event and its subject, not the particular costs or exact attendance schedule of the UK minister.',
  links:[['UNESCO event programme','https://www.unesco.org/en/articles/digital-learning-week-2026-award-ceremony-2026-unesco-ict-education-prize'],['DfE travel return','https://www.gov.uk/csv-preview/6b215d2b79d576f302ed26a3/Jul_to_September_2026_ministers_overseas_travel_.csv']]},
 {name:/\blisa nandy\b/i,date:'2026-07-15',purpose:/world cup.*semi.final/i,
  brief:'DCMS reported travel to attend the football World Cup semi-final in Atlanta while Nandy held the culture and sport portfolio. The ticket was separately declared as FIFA hospitality. The trip’s authorisation and wider delegation costs are distinct from those two disclosures.',
  detail:'The official role history confirms that sport fell within her department at the time. The malformed travel amount is not treated as an exact figure. The FIFA ticket was a benefit, not a confirmed public purchase.',
  links:[['Official role history','https://www.gov.uk/government/people/lisa-nandy'],['DCMS travel return','https://www.gov.uk/csv-preview/6b214cfd151adcdc01d0c806/DCMS_ministerial_overseas_travel__1_July_to_30_September_2026.csv']]},
 {name:/\b(?:lord )?coaker\b/i,date:'2026-08-11',purpose:/polish warship|float.off/i,
  brief:'The MOD records attendance at a Polish warship float-off in Gdynia, consistent with the minister’s defence-diplomacy remit. No separate account of the specific meetings or decisions has been verified.',
  detail:'The MOD return reports the scheduled flight and minister-only associated costs; it does not establish the full British delegation’s expenditure.',
  links:[['Ministerial remit','https://www.gov.uk/government/people/lord-coaker'],['MOD travel return','https://www.gov.uk/csv-preview/6b16b1e4682df405dfebdde1/MOD_s_ministerial_overseas_travel__July_to_September_2026.csv']]},

 {name:/\b(?:lord )?coaker\b/i,date:'2026-09-27',purpose:/adex|defence diplomacy/i,
  brief:'The MOD recorded defence diplomacy in Tajikistan, Kyrgyzstan and Azerbaijan, including the Azerbaijan Defence Exhibition (ADEX). Coaker’s ministerial portfolio includes defence diplomacy. The return does not identify the individual meeting costs or establish why RAF transport was selected.',
  detail:'The published MOD return lists those three destinations, RAF transport and five accompanying officials. ADEX is listed on the government’s defence exhibition calendar. The purpose is consistent with the minister’s international-relations remit; authorisation and value for money are not established.',
  links:[['MOD travel return','https://www.gov.uk/csv-preview/6b16b1e4682df405dfebdde1/MOD_s_ministerial_overseas_travel__July_to_September_2026.csv'],['Official ministerial role','https://www.gov.uk/government/people/lord-coaker'],['Defence exhibition calendar','https://www.gov.uk/government/publications/defence-event-and-exhibition-support']]},

 {name:/\bkeir starmer\b/i,date:'2024-08-28',purpose:/paralympic/i,
  brief:'The Prime Minister’s Paris visit included the Paralympics opening ceremony and bilateral talks with President Macron on UK–France cooperation and international affairs. The public source does not explain the transport choice.',
  detail:'The Prime Minister attended the opening ceremony and held official talks with President Macron on 29 August covering UK–France cooperation and international affairs. The reported travel row lists an RAF flight and eight officials. The source does not say why RAF transport was chosen, or how the total was allocated. The ceremony hospitality is a separate declaration, not another public payment.',
  links:[['Official account of Macron talks','https://www.gov.uk/government/news/pm-meeting-with-president-macron-of-france-29-august-2024'],['Separate ceremony hospitality declaration','historical-data.html?kind=ministerial&year=2024&record=f22be6e165188ebdcfa3d14d'],['Compare Stephen Timms’s separate Paris visit','ministerial.html?year=2024-25&name=Stephen+Timms#25d2b5b75d94081c3c9709aa']]},
 {name:/\bstephen timms\b/i,date:'2024-09-05',purpose:/paralympic/i,
  brief:'The disability minister visited the Paralympics to meet GB athletes and discuss inclusion and access to sport, as described in the government’s account.',
  detail:'The disability minister met ParalympicsGB athletes and discussed disability inclusion and access to sport, as confirmed by the government’s account. DWP published one combined total; there is no separate rail or accommodation amount. This is a different trip from the Prime Minister’s August ceremony visit. An NA officials field on a train journey does not establish whether staff travelled.',
  links:[['Official account of the visit','https://www.gov.uk/government/news/disability-minister-pays-tribute-to-paralympicsgb-athletes-for-inspiring-the-next-generation-in-paris'],['Compare the Prime Minister’s separate visit','ministerial.html?year=2024-25&name=Keir+Starmer#0384c4e612d52847511a9e85']]},
 {name:/\b(?:lucy )?neville[- ]rolfe\b/i,date:'2024-05-16',purpose:/cannes/i,
  brief:'The minister addressed a trade showcase for British cinema under the GREAT campaign at Cannes, as confirmed by the official speech.',
  detail:'The official speech confirms a trade and film-industry showcase at the UK Pavilion on 16 May to promote British cinema overseas under the GREAT campaign. This was not simply attendance at an entertainment event. The published trip ends on 17 May. The two-pence arithmetic difference is real; the published evidence does not establish whether rounding or another cause explains it. One official is entered despite scheduled travel, so the field does not establish the staff costs.',
  links:[['Minister’s official GREAT8 remarks','https://www.gov.uk/government/speeches/great8-showcase-cannes-film-festival']]},
];
export function eventContext(r){
 const name=r.name||r.person||'',purpose=r.title||r.what||'';
 return entries.find(e=>e.name.test(name)&&e.date===r.date&&e.purpose.test(purpose))||null;
}
export function reviewContext(r){
 const context=eventContext(r);
 return {context,eligibility:context?'Official duties supported by a separate published source. Individual authorisation and value for money are not established by this record.':'Government-reported purpose; no individual authorisation check has been established. Official business can be funded publicly; private or party business is normally separate. A keyword match alone cannot establish which applies.',finding:'No specific investigation finding has been linked to this record in PoundLens. This does not establish that none exists.'};
}

// A short verified synopsis where available; otherwise identify the purpose
// recorded in the disclosure and explicitly state what is not explained.
export function purposeBrief(r){
 const c=eventContext(r);
 if(c)return {label:'Why this was reported',text:c.brief||c.detail,links:c.links};
 const purpose=String(r.title||r.what||'').trim(),provider=r.provider;
 if(['nil','not-applicable'].includes(r.state))return {label:'What was reported',text:'No item was declared in this return.',links:[]};
 if(r.kind==='travel')return {label:'Why this expense was reported',text:(purpose?'The department records the trip as “'+purpose+'”. ':'No purpose is stated. ')+'No further verified explanation of the itinerary or spending decision is linked to this record.',links:[]};
 if(r.kind==='meeting')return {label:'Why this meeting is recorded',text:(purpose?'The stated purpose is “'+purpose+'”. ':'No purpose is stated. ')+'A meeting entry is not a payment.',links:[]};
 return {label:'Why this benefit is recorded',text:(provider?'The register names '+provider+' as provider. ':'')+(purpose?'The declared item is “'+purpose+'”. ':'')+'This does not establish a public payment or the reason for acceptance unless the source states it.',links:[]};
}
