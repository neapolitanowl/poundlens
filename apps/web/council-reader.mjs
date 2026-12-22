// Values are in pounds. Never sum funding columns that can overlap.
export function financeLines(table,code){
 const vals=table?.rows?.[code];
 return vals?table.labels.map((label,i)=>({label,value:vals[i]})):[];
}
const by=(rows,rx)=>rows.find(r=>rx.test(r.label));
const positiveCredit=v=>Number.isSafeInteger(v)?(v===0?0:-v):null;
export function fundingCards(funding,parking,code){
 const rows=financeLines(funding,code),park=financeLines(parking,code);
 const entry=(title,icon,rx,note,credit=false)=>{
  const item=by(rows,rx);return {title,icon,value:credit?positiveCredit(item?.value):item?.value??null,note,raw:item?.label};
 };
 const fine=by(park,/Penalty Charge Notice income/i);
 return [
 entry('Council tax','🏠',/COUNCIL TAX REQUIREMENT/i,'Amount the council needed to raise through council tax; not the actual cash collected.'),
 entry('Business rates','🏪',/Retained income from Rate Retention Scheme/i,'Share of business rates retained under the funding scheme.',true),
 entry('Government funding','🏛️',/Revenue Support Grant/i,'General Revenue Support Grant. Specific grants are shown separately.',true),
 entry('Specific government grants','🤝',/specific and special grants inside/i,'Grants within aggregate external finance, including service-specific funding.',true),
 entry('Other government grants','📑',/specific and special grants outside/i,'Grants outside aggregate external finance; not an additional service-income total.',true),
 {title:'Parking fines',icon:'🅿️',value:fine?.value??null,note:'On-street Penalty Charge Notice income identified in RO2. Included in parking income, not extra money or all fines.',raw:fine?.label},
 entry('Local services grant','🏘️',/Local Services Support Grant/i,'Published Local Services Support Grant.',true),
 entry('Police grant','🛡️',/Police grant/i,'Funding recorded for this authority, not all police funding in the area.',true),
 entry('Interest and investments','💷',/Interest and investment income/i,'External receipts and dividends as reported.',true)
 ];
}
export function serviceGroups(table,code){
 const grouped=new Map();
 const keys={'total expenditure':'gross','sales, fees and charges':'fees','other income':'other','total income':'income','net current expenditure':'net','employees':'staff','employee expenditure':'staff','total employee expenditure':'staff','running expenses':'running','total running expenses':'running'};
 for(const {label,value} of financeLines(table,code)){
  const match=label.match(/^(.*?) - (Total Expenditure|Sales, Fees and Charges|Other Income|Total Income|Net Current Expenditure|Total Employee Expenditure|Employee Expenditure|Employees|Total Running Expenses|Running Expenses)\b/i);
  if(!match)continue;const [,name,field]=match;
  const g=grouped.get(name)||{name};g[keys[field.toLowerCase()]]=value;grouped.set(name,g);
 }
 return [...grouped.values()];
}
export function serviceLabel(name){
 const entries=[
 [/education/i,'Education','🎒','Schools and education services.'],
 [/highways|transport/i,'Roads and transport','🚌','Road maintenance, transport and parking services.'],
 [/children/i,'Children and families','🧒','Children’s social care and safeguarding.'],
 [/adult social/i,'Adult social care','🤝','Support and care for adults.'],
 [/public health/i,'Public health','⚕️','Local public health services.'],
 [/housing/i,'Housing support','🏘️','General Fund housing services; excludes the separate Housing Revenue Account unless stated.'],
 [/cultural|recreation/i,'Libraries, culture and leisure','📚','Local libraries, recreation and cultural services.'],
 [/environment|regulatory/i,'Environment and local services','♻️','Waste, environmental and regulatory services.'],
 [/planning/i,'Planning and development','🏗️','Planning and local development services.'],
 [/police/i,'Police','🛡️','Police services recorded by this authority; another authority may provide them.'],
 [/fire/i,'Fire and rescue','🚒','Fire services recorded by this authority.'],
 [/central/i,'Council administration','🏢','Central services and administration, not a salary-only figure.'],
 [/other services/i,'Other services','📋','Other services in the published return.'],
 [/total/i,'Total service expenditure','£','Published total; do not add it to the categories.']
 ];
 const item=entries.find(([rx])=>rx.test(name));return item?{title:item[1],icon:item[2],note:item[3]}:{title:name,icon:'£',note:''};
}
export function reserveFlows(table,code){
 return financeLines(table,code).filter(x=>/appropriations to\(\+\)\/ from\(-\)/i.test(x.label)).map(x=>({...x,title:/unallocated/i.test(x.label)?'General reserves':'Earmarked reserves',direction:!Number.isSafeInteger(x.value)?'Not published':x.value<0?'Taken from reserves':x.value>0?'Added to reserves':'No net transfer',amount:Number.isSafeInteger(x.value)?Math.abs(x.value):null}));
}
