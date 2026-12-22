// Reviewed public-authority remuneration sources, separate from MP business claims.
const gmcaArchive='https://www.greatermanchester-ca.gov.uk/who-we-are/accounts-transparency-and-governance/gmca-accounts-archive/';
const gmcaCurrent='https://www.greatermanchester-ca.gov.uk/who-we-are/accounts-transparency-and-governance/annual-statement-of-accounts/';
const a='https://www.greatermanchester-ca.gov.uk/media/2481/gmca-statement-of-accounts-2018-19-with-audit-opinion.pdf#page=76';
const b='https://www.greatermanchester-ca.gov.uk/media/4204/2019-20-audited-annual-statement-of-accounts.pdf';
const c='https://greatermanchester-ca.gov.uk/media/5510/gmca-statement-of-accounts-20-21_audited-accessible-version.pdf';
const d='https://democracy.greatermanchester-ca.gov.uk/documents/s33241/a%202022-23%20GMCA%20Group%20Statement%20of%20Accounts.pdf';
const e='https://www.greatermanchester-ca.gov.uk/media/au3jpbs3/2024-25-gmca-final-statement-of-accounts.pdf#page=115';
const f='https://www.civico.net/gmca/documents/74239666/download#page=76';
// Official accounts state thousands of pounds. Preserve dash and draft status.
export const otherRoles=Object.freeze({
 '1427':{title:'Mayor of Greater Manchester (2017–2026)',authority:'Greater Manchester Combined Authority',archive:gmcaArchive,current:gmcaCurrent,career:'https://www.gov.uk/government/people/andy-burnham',rows:[
  ['2017–18',99,null,'Audited',a],
  ['2018–19',110,0,'Audited',b],
  ['2019–20',110,1,'Audited',b],
  ['2020–21',110,0,'Audited',c],
  ['2021–22',112,0,'As in 2022–23 unaudited comparison',d],
  ['2022–23',114,0,'Unaudited source reviewed',d],
  ['2023–24',118,0,'As in 2024–25 final comparison',e],
  ['2024–25',121,0,'Final',e],
  ['2025–26',125,0,'Draft / unaudited',f]
 ]}
});
const esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const pounds=n=>'£'+(n*1000).toLocaleString('en-GB');
export function otherRoleMarkup(id){
 const r=otherRoles[id];if(!r)return '';
 return '<details open class="other-role-records" id="other-roles-'+esc(id)+'"><summary>Other public office · '+esc(r.title)+'</summary><p>Why the gap in MP expenses? Andy Burnham left the Commons in May 2017, became Mayor of Greater Manchester, returned as the MP for Makerfield on 18 June 2026, and became Prime Minister on 20 July 2026. The IPSA register covers his previous parliamentary service through 2017–18; no new IPSA claim entry was in the loaded 2026–27 dataset. His latest ministerial costs are disclosed separately. Separate public remuneration and expenses from '+esc(r.authority)+', not IPSA claims. The source reports amounts in thousands of pounds; a displayed £0 can be rounded, and a dash is not an exact amount. This is not a complete mayoral spending total.</p><div class="table-scroll"><table><thead><tr><th>Year</th><th>Salary incl. fees &amp; allowances (rounded)</th><th>Expenses (rounded)</th><th>Source status</th></tr></thead><tbody>'+r.rows.map(([y,s,x,status,url])=>'<tr><th>'+esc(y)+'</th><td>'+pounds(s)+'</td><td>'+(x===null?'Dash in source':pounds(x))+'</td><td><a href="'+esc(url)+'">'+esc(status)+' ↗</a></td></tr>').join('')+'</tbody></table></div><p><a href="'+esc(r.archive)+'">Original annual accounts archive ↗</a> · <a href="'+esc(r.current)+'">Latest accounts ↗</a> · <a href="'+esc(r.career)+'">Official career ↗</a> · <a href="https://www.theipsa.org.uk/mp-staffing-business-costs/your-mp/andy-burnham/1427">Official IPSA profile ↗</a> · <a href="ministerial.html?name=Andy+Burnham&year=2026-27">Current ministerial records →</a></p></details>';
}
