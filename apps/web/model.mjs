import {groups,metricLabel,reportValue,scopeLabels,groupLabel} from './report-model.mjs?v=2.2.5&ui=11';
export const labels={annualTotal:'Total annual business costs',paid:'Published claim payments',salary:'Basic salary',office:'Annual office spend',staffing:'Annual staffing spend',accommodation:'Annual accommodation spend',travel:'Annual travel & subsistence'};
for(const [dim,entries] of Object.entries(groups))for(const k of Object.keys(entries))labels[`report:${dim}:${k}`]=metricLabel(dim,k);
for(const scope of Object.keys(scopeLabels))for(const item of Object.keys(groups.item)){const key=scope+'|'+item;labels['report:scope:'+key]=groupLabel('scope',key)+' · paid'}
export const money=v=>v===null||v===undefined?'Unavailable':new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'}).format(v/100);
export const number=v=>v===null||v===undefined?'Unavailable':new Intl.NumberFormat('en-GB').format(v);
export function value(m,metric){if(metric.startsWith('report:')){const [,d,k]=metric.split(':');return reportValue(m.report,d,k)}if(metric==='salary')return m.finance?.basic_salary??null;if(['office','staffing','accommodation'].includes(metric))return m.annual?.[metric+'_spend']??null;if(metric==='travel')return m.annual?.travel_subsistence_uncapped??null;return m[metric]??null}
export function service(m){if(m.serviceDays===null)return 'Unknown service';if(m.serviceDays===0)return 'Not sitting in selected period';if(m.serviceDays===m.periodDays)return m.periodDays>=365?'Full year':'Full period to date';return 'Partial period'}
export function filtered(members,{year,query='',seats=null,party='',serviceFilter='',metric='annualTotal',sort='value',direction=-1}){
 const normalise=s=>String(s??'').normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('en-GB').replace(/['’]/g,'');
 const terms=normalise(query).trim().split(/\s+/).filter(Boolean);
 const seatKey=s=>normalise(s).replace(/\s+(?:bc|cc)$/,'').replace(/&/g,'and').replace(/[^a-z0-9]/g,'');
 const seatSet=seats===null?null:new Set(seats.map(seatKey));
 return members.filter(m=>m.year===year&&(seatSet===null?terms.every(term=>[m.name,m.seat,m.id,m.party].some(s=>normalise(s).includes(term))):seatSet.has(seatKey(m.seat)))&&(!party||m.party===party)&&(!serviceFilter||({full:m.serviceDays!==null&&m.serviceDays===m.periodDays&&m.periodDays>0,partial:m.serviceDays>0&&m.serviceDays<m.periodDays,none:m.serviceDays===0}[serviceFilter])))
 .sort((a,b)=>{if(sort==='value'){const x=value(a,metric),y=value(b,metric);if(x===null&&y!==null)return 1;if(y===null&&x!==null)return -1;if(x!==null&&y!==null&&x!==y)return direction*(x-y)}else{const d=String(a[sort]).localeCompare(String(b[sort]),'en-GB');if(d)return direction*d}return a.name.localeCompare(b.name,'en-GB')||a.id.localeCompare(b.id)});
}
export function csvCell(value){let s=String(value??'');if(typeof value==='string'&&/^[\s]*[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}
export const csv=rows=>rows.map(r=>r.map(csvCell).join(',')).join('\r\n')+'\r\n';
