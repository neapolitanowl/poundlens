// Reviewed, separately sourced context. Identity + date + purpose must all match.
// The source establishes the official activity, not individual authorisation or a private-use finding.
const entries=[
 {name:/\bkeir starmer\b/i,date:'2024-08-28',purpose:/paralympic/i,
  detail:'The Prime Minister attended the opening ceremony and held official talks with President Macron on 29 August covering UK–France cooperation and international affairs. The reported travel row lists an RAF flight and eight officials. The source does not say why RAF transport was chosen, or how the total was allocated. The ceremony hospitality is a separate declaration, not another public payment.',
  links:[['Official account of Macron talks','https://www.gov.uk/government/news/pm-meeting-with-president-macron-of-france-29-august-2024'],['Separate ceremony hospitality declaration','historical-data.html?kind=ministerial&year=2024&record=f22be6e165188ebdcfa3d14d'],['Compare Stephen Timms’s separate Paris visit','ministerial.html?year=2024-25&name=Stephen+Timms#25d2b5b75d94081c3c9709aa']]},
 {name:/\bstephen timms\b/i,date:'2024-09-05',purpose:/paralympic/i,
  detail:'The disability minister met ParalympicsGB athletes and discussed disability inclusion and access to sport, as confirmed by the government’s account. DWP published one combined total; there is no separate rail or accommodation amount. This is a different trip from the Prime Minister’s August ceremony visit. An NA officials field on a train journey does not establish whether staff travelled.',
  links:[['Official account of the visit','https://www.gov.uk/government/news/disability-minister-pays-tribute-to-paralympicsgb-athletes-for-inspiring-the-next-generation-in-paris'],['Compare the Prime Minister’s separate visit','ministerial.html?year=2024-25&name=Keir+Starmer#0384c4e612d52847511a9e85']]},
 {name:/\b(?:lucy )?neville[- ]rolfe\b/i,date:'2024-05-16',purpose:/cannes/i,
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
