// Human-readable display only; never change raw source fields or identifiers.
export function humanDate(value){
 const s=String(value??'').trim();if(!s)return 'Not published';
 let m=s.match(/^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/),iso;
 if(m)iso=m[1]+'-'+m[2]+'-'+m[3];
 else if((m=s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)))iso=m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0');
 else return s;
 const d=new Date(iso+'T00:00:00Z');
 return !Number.isNaN(d.valueOf())&&d.toISOString().slice(0,10)===iso?new Intl.DateTimeFormat('en-GB',{day:'2-digit',month:'long',year:'numeric',timeZone:'UTC'}).format(d):s;
}
export function plainField(value,{officials=false}={}){
 const s=String(value??'').trim();
 if(!s)return 'Not reported';
 if(/^nil(?: return)?$/i.test(s))return 'Nothing reported';
 if(/^(?:n\/?a|not applicable)$/i.test(s))return officials?'Not applicable to this field':'Not applicable';
 if(/^(?:returns? pending|pending)$/i.test(s))return 'Awaiting figures';
 return s;
}
