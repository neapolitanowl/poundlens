// Identity joins are exact after stripping only recognised titles and honours.
// Never assign a role from a partial name or infer historical incumbency.
export const officeName=value=>String(value??'').normalize('NFKC').toLocaleLowerCase('en-GB')
 .replace(/^(?:(?:the |rt hon |right honourable |sir |dame |mr |mrs |ms |dr |hon )+)/,'')
 .replace(/(?:\s+(?:mp|kc|qc|kcb|obe|mbe|cbe|gcb|ch|pc|frs))+$/,'').trim();
export function currentPrimeMinister(appointments,roster){
 const current=(appointments?.rows||[]).filter(x=>x.current===true);
 if(current.length!==1)return null;
 const matches=(roster?.people||[]).filter(m=>officeName(m.name)===officeName(current[0].name));
 return matches.length===1?{...current[0],id:String(matches[0].id)}:null;
}
export function representativeSeats(geography,roster,council){
 const people=new Map((roster?.people||[]).map(m=>[String(m.seat).normalize('NFKC').toLowerCase(),m]));
 return (geography?.councils?.[council]||[]).map(code=>{
  const seat=geography.seats[code];return {code,seat,member:people.get(String(seat).normalize('NFKC').toLowerCase())||null};
 }).sort((a,b)=>a.seat.localeCompare(b.seat,'en-GB'));
}
